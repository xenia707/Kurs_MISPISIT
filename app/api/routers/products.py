"""
REST по товарам (номенклатура).

Цепочка:
  входной JSON → Pydantic DTO → ``ProductService`` на той же ``AsyncSession``, что проброшена в репозиторий.

Права:
  - любой авторизованный пользователь может **читать**;
  - ``WriteUser`` (admin/manager) — создание / PATCH / удаление.

Порядок маршрутов **важен**: ``GET .../low-stock`` объявлен **выше** ``GET .../{product_id}``,
иначе интерпретация ``low-stock`` как ``product_id`` даст ошибку типов.

При ``REDIS_URL`` включён общий Redis rate-limit на уровень зависимостей роутера.
"""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import (
    CurrentUser,
    WriteUser,
    get_product_service,
    get_report_service,
    rate_limit_dependencies,
    require_reader,
)
from app.core.exceptions import NotFoundException
from app.api.dto.product import ProductCreate, ProductResponse, ProductUpdate
from app.api.dto.reports import LowStockAlert
from app.api.services.product_service import ProductService
from app.api.services.report_service import ReportService


router = APIRouter(
    dependencies=[Depends(require_reader), *rate_limit_dependencies()],
)


@router.get("/low-stock", response_model=list[LowStockAlert])
async def list_low_stock(
    _: CurrentUser,
    reports: Annotated[ReportService, Depends(get_report_service)],
) -> list[LowStockAlert]:
    return await reports.low_stock_alerts()


@router.get("/", response_model=list[ProductResponse])
async def list_products(
    _: CurrentUser,
    service: Annotated[ProductService, Depends(get_product_service)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[ProductResponse]:
    items, _total = await service.list_page(skip=skip, limit=limit)
    return [ProductResponse.model_validate(x) for x in items]


@router.get("/{product_id}", response_model=ProductResponse)
async def get_product(
    product_id: int,
    _: CurrentUser,
    service: Annotated[ProductService, Depends(get_product_service)],
) -> ProductResponse:
    try:
        obj = await service.get_by_id(product_id)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return ProductResponse.model_validate(obj)


@router.post("/", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
async def create_product(
    body: ProductCreate,
    _: WriteUser,
    service: Annotated[ProductService, Depends(get_product_service)],
) -> ProductResponse:
    try:
        obj = await service.create(body)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(e))
    return ProductResponse.model_validate(obj)


@router.patch("/{product_id}", response_model=ProductResponse)
async def update_product(
    product_id: int,
    body: ProductUpdate,
    _: WriteUser,
    service: Annotated[ProductService, Depends(get_product_service)],
) -> ProductResponse:
    try:
        obj = await service.update(product_id, body)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
    return ProductResponse.model_validate(obj)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_product(
    product_id: int,
    _: WriteUser,
    service: Annotated[ProductService, Depends(get_product_service)],
) -> None:
    try:
        await service.delete(product_id)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found")
