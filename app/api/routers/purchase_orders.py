"""
Закупки у поставщика.

``POST …/{order_id}/receive`` и ``PATCH`` с ``status=received`` вызывают
``PurchaseOrderService.receive``: обновляются ``purchase_items.received_quantity``, ``stock`` и
``stock_log`` целевого склада. Для ``PATCH`` со статусом ``received`` выполняется **полная**
приёмка всех строк (как если для каждой позиции передали ``received_quantity == quantity``).
После статуса ``received`` заказ не меняют (ошибка ``order_immutable_after_receive``).

Ответ-деталь собирается вспомогательной ``_detail``: ORM шапки мало, клиенту нужны ещё строки как DTO.

Мутации создания / PATCH / приёмки требуют ``WriteUser`` там, где это указано на конкретных методах.
"""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import (
    CurrentUser,
    WriteUser,
    get_purchase_order_service,
    http_exc_from_value_error,
    rate_limit_dependencies,
    require_reader,
)
from app.core.exceptions import NotFoundException
from app.api.dto.purchase_order import (
    PurchaseOrderCreate,
    PurchaseOrderDetailResponse,
    PurchaseOrderResponse,
    PurchaseOrderUpdate,
    PurchaseItemResponse,
    ReceivePurchaseRequest,
)
from app.api.services.purchase_order_service import PurchaseOrderService


router = APIRouter(
    dependencies=[Depends(require_reader), *rate_limit_dependencies()],
)


def _detail(po, items) -> PurchaseOrderDetailResponse:
    """Склеивает шапку, суммы по строкам и позиции в один ответ API."""
    ordered_units = sum(int(x.quantity) for x in items)
    received_units = sum(int(x.received_quantity) for x in items)
    base = PurchaseOrderResponse.model_validate(po).model_copy(
        update={"ordered_units": ordered_units, "received_units": received_units},
    )
    return PurchaseOrderDetailResponse(
        **base.model_dump(),
        items=[PurchaseItemResponse.model_validate(x) for x in items],
    )


@router.get("/", response_model=list[PurchaseOrderResponse])
async def list_orders(
    _: CurrentUser,
    service: Annotated[PurchaseOrderService, Depends(get_purchase_order_service)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[PurchaseOrderResponse]:
    rows, _ = await service.list_page(skip=skip, limit=limit)
    totals = await service.sum_qty_by_order_ids([po.id for po in rows])
    return [
        PurchaseOrderResponse.model_validate(po).model_copy(
            update={
                "ordered_units": totals.get(po.id, (0, 0))[0],
                "received_units": totals.get(po.id, (0, 0))[1],
            },
        )
        for po in rows
    ]


@router.get("/{order_id}", response_model=PurchaseOrderDetailResponse)
async def get_order(
    order_id: int,
    _: CurrentUser,
    service: Annotated[PurchaseOrderService, Depends(get_purchase_order_service)],
) -> PurchaseOrderDetailResponse:
    try:
        po = await service.get_by_id(order_id)
        items = await service.items_for_order(order_id)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase order not found")
    return _detail(po, items)


@router.post("/", response_model=PurchaseOrderDetailResponse, status_code=status.HTTP_201_CREATED)
async def create_order(
    body: PurchaseOrderCreate,
    user: WriteUser,
    service: Annotated[PurchaseOrderService, Depends(get_purchase_order_service)],
) -> PurchaseOrderDetailResponse:
    try:
        po = await service.create(user_id=user.id, payload=body)
        items = await service.items_for_order(po.id)
    except ValueError as e:
        raise http_exc_from_value_error(e) from e
    return _detail(po, items)


@router.patch("/{order_id}", response_model=PurchaseOrderResponse)
async def update_order(
    order_id: int,
    body: PurchaseOrderUpdate,
    _: WriteUser,
    service: Annotated[PurchaseOrderService, Depends(get_purchase_order_service)],
) -> PurchaseOrderResponse:
    try:
        po = await service.update(order_id, body)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase order not found")
    except ValueError as e:
        raise http_exc_from_value_error(e) from e
    tu = await service.sum_qty_by_order_ids([po.id])
    ou, ru = tu.get(po.id, (0, 0))
    return PurchaseOrderResponse.model_validate(po).model_copy(
        update={"ordered_units": ou, "received_units": ru},
    )


@router.post("/{order_id}/receive", response_model=PurchaseOrderDetailResponse)
async def receive_order(
    order_id: int,
    body: ReceivePurchaseRequest,
    _: WriteUser,
    service: Annotated[PurchaseOrderService, Depends(get_purchase_order_service)],
) -> PurchaseOrderDetailResponse:
    try:
        po = await service.receive(order_id, body)
        items = await service.items_for_order(order_id)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Purchase order not found")
    except ValueError as e:
        raise http_exc_from_value_error(e) from e
    return _detail(po, items)
