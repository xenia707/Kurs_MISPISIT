"""
Только чтение материализованной таблицы остатков ``stock``.

Параметры query ``warehouse_id`` / ``product_id`` на ``GET …/`` задают необязательные фильтры;
маршруты ``by-product`` и ``by-warehouse`` — удобные алиасы с предсказуемым именем параметра в пути.
"""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import CurrentUser, get_stock_service, rate_limit_dependencies, require_reader
from app.core.exceptions import NotFoundException
from app.api.dto.stock import StockResponse
from app.api.services.stock_service import StockService


router = APIRouter(
    dependencies=[Depends(require_reader), *rate_limit_dependencies()],
)


@router.get("/", response_model=list[StockResponse])
async def list_stock(
    _: CurrentUser,
    service: Annotated[StockService, Depends(get_stock_service)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
    warehouse_id: Annotated[int | None, Query()] = None,
    product_id: Annotated[int | None, Query()] = None,
) -> list[StockResponse]:
    rows, _ = await service.list_all(
        skip=skip,
        limit=limit,
        warehouse_id=warehouse_id,
        product_id=product_id,
    )
    return [StockResponse.model_validate(x) for x in rows]


@router.get("/by-product/{product_id}", response_model=list[StockResponse])
async def stock_by_product(
    product_id: int,
    _: CurrentUser,
    service: Annotated[StockService, Depends(get_stock_service)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[StockResponse]:
    rows, _ = await service.list_for_product(product_id=product_id, skip=skip, limit=limit)
    return [StockResponse.model_validate(x) for x in rows]


@router.get("/by-warehouse/{warehouse_id}", response_model=list[StockResponse])
async def stock_by_warehouse(
    warehouse_id: int,
    _: CurrentUser,
    service: Annotated[StockService, Depends(get_stock_service)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[StockResponse]:
    try:
        rows, _ = await service.list_for_warehouse(warehouse_id=warehouse_id, skip=skip, limit=limit)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warehouse not found")
    return [StockResponse.model_validate(x) for x in rows]
