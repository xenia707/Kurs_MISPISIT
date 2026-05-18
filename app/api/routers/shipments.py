"""
Исходящие отгрузки.

- ``PATCH`` — получатель и план в ``draft`` / ``confirmed``; отмена из ``draft`` или ``confirmed``.
  ``shipped`` только через ``POST …/ship``.
- ``POST …/{id}/ship`` — списание ``stock``, ``shipped`` и ``shipped_at`` (можно сразу из ``draft``).

См. модульный докстринг сервиса для точного порядка статусов.
"""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import (
    CurrentUser,
    WriteUser,
    get_shipment_service,
    http_exc_from_value_error,
    rate_limit_dependencies,
    require_reader,
)
from app.core.exceptions import NotFoundException
from app.api.dto.shipment import (
    ShipmentCreate,
    ShipmentDetailResponse,
    ShipmentItemResponse,
    ShipmentResponse,
    ShipmentUpdate,
)
from app.api.services.shipment_service import ShipmentService


router = APIRouter(
    dependencies=[Depends(require_reader), *rate_limit_dependencies()],
)


def _detail(ship, lines) -> ShipmentDetailResponse:
    """Аналогично закупкам: шапка + позиции в одном теле ответа."""
    base = ShipmentResponse.model_validate(ship)
    return ShipmentDetailResponse(
        **base.model_dump(),
        items=[ShipmentItemResponse.model_validate(x) for x in lines],
    )


@router.get("/", response_model=list[ShipmentResponse])
async def list_shipments(
    _: CurrentUser,
    service: Annotated[ShipmentService, Depends(get_shipment_service)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[ShipmentResponse]:
    rows, _ = await service.list_page(skip=skip, limit=limit)
    return [ShipmentResponse.model_validate(x) for x in rows]


@router.get("/{shipment_id}", response_model=ShipmentDetailResponse)
async def get_shipment(
    shipment_id: int,
    _: CurrentUser,
    service: Annotated[ShipmentService, Depends(get_shipment_service)],
) -> ShipmentDetailResponse:
    try:
        ship = await service.get_by_id(shipment_id)
        lines = await service.lines(shipment_id)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shipment not found")
    return _detail(ship, lines)


@router.post("/", response_model=ShipmentDetailResponse, status_code=status.HTTP_201_CREATED)
async def create_shipment(
    body: ShipmentCreate,
    user: WriteUser,
    service: Annotated[ShipmentService, Depends(get_shipment_service)],
) -> ShipmentDetailResponse:
    try:
        ship = await service.create(user_id=user.id, payload=body)
        lines = await service.lines(ship.id)
    except ValueError as e:
        raise http_exc_from_value_error(e) from e
    return _detail(ship, lines)


@router.patch("/{shipment_id}", response_model=ShipmentResponse)
async def update_shipment(
    shipment_id: int,
    body: ShipmentUpdate,
    _: WriteUser,
    service: Annotated[ShipmentService, Depends(get_shipment_service)],
) -> ShipmentResponse:
    try:
        ship = await service.update(shipment_id, body)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shipment not found")
    except ValueError as e:
        raise http_exc_from_value_error(e) from e
    return ShipmentResponse.model_validate(ship)


@router.post("/{shipment_id}/ship", response_model=ShipmentDetailResponse)
async def ship_shipment(
    shipment_id: int,
    _: WriteUser,
    service: Annotated[ShipmentService, Depends(get_shipment_service)],
) -> ShipmentDetailResponse:
    try:
        ship = await service.mark_shipped(shipment_id)
        lines = await service.lines(shipment_id)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shipment not found")
    except ValueError as e:
        raise http_exc_from_value_error(e) from e
    return _detail(ship, lines)
