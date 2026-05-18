"""
Справочник складов + вложенный просмотр остатков ``GET …/{warehouse_id}/stock``.

Сегмент ``…/stock`` объявлен **перед** ``GET …/{warehouse_id}`` без конфликта со статическими именами —
но если добавить склад с именем вроде «stock» только по id всё безопасно: идёт числовой PK.
"""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import (
    CurrentUser,
    WriteUser,
    get_stock_service,
    get_warehouse_service,
    rate_limit_dependencies,
    require_reader,
)
from app.core.exceptions import NotFoundException
from app.api.dto.stock import StockResponse
from app.api.dto.warehouse import WarehouseCreate, WarehouseResponse, WarehouseUpdate
from app.api.services.stock_service import StockService
from app.api.services.warehouse_service import WarehouseService


router = APIRouter(
    dependencies=[Depends(require_reader), *rate_limit_dependencies()],
)


@router.get("/", response_model=list[WarehouseResponse])
async def list_warehouses(
    _: CurrentUser,
    service: Annotated[WarehouseService, Depends(get_warehouse_service)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[WarehouseResponse]:
    items, _ = await service.list_page(skip=skip, limit=limit)
    return [WarehouseResponse.model_validate(x) for x in items]


@router.get("/{warehouse_id}/stock", response_model=list[StockResponse])
async def warehouse_stock(
    warehouse_id: int,
    _: CurrentUser,
    stock: Annotated[StockService, Depends(get_stock_service)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[StockResponse]:
    try:
        rows, _ = await stock.list_for_warehouse(warehouse_id=warehouse_id, skip=skip, limit=limit)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warehouse not found")
    return [StockResponse.model_validate(x) for x in rows]


@router.get("/{warehouse_id}", response_model=WarehouseResponse)
async def get_warehouse(
    warehouse_id: int,
    _: CurrentUser,
    service: Annotated[WarehouseService, Depends(get_warehouse_service)],
) -> WarehouseResponse:
    try:
        obj = await service.get_by_id(warehouse_id)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warehouse not found")
    return WarehouseResponse.model_validate(obj)


@router.post("/", response_model=WarehouseResponse, status_code=status.HTTP_201_CREATED)
async def create_warehouse(
    body: WarehouseCreate,
    _: WriteUser,
    service: Annotated[WarehouseService, Depends(get_warehouse_service)],
) -> WarehouseResponse:
    obj = await service.create(body)
    return WarehouseResponse.model_validate(obj)


@router.patch("/{warehouse_id}", response_model=WarehouseResponse)
async def update_warehouse(
    warehouse_id: int,
    body: WarehouseUpdate,
    _: WriteUser,
    service: Annotated[WarehouseService, Depends(get_warehouse_service)],
) -> WarehouseResponse:
    try:
        obj = await service.update(warehouse_id, body)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Warehouse not found")
    return WarehouseResponse.model_validate(obj)
