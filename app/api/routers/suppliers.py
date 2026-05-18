"""
CRUD контрагента-поставщика типичным REST-образом.

Удаление — физическое; при наличии ссылочных ограничений из ``purchase_orders`` PostgreSQL может
отклонить транзакцию ошибкой FK (сейчас не транслируется в отдельный дружественный текст).
"""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import (
    CurrentUser,
    WriteUser,
    get_supplier_service,
    http_exc_from_value_error,
    rate_limit_dependencies,
    require_reader,
)
from app.core.exceptions import NotFoundException
from app.api.dto.supplier import SupplierCreate, SupplierResponse, SupplierUpdate
from app.api.services.supplier_service import SupplierService


router = APIRouter(
    dependencies=[Depends(require_reader), *rate_limit_dependencies()],
)


@router.get("/", response_model=list[SupplierResponse])
async def list_suppliers(
    _: CurrentUser,
    service: Annotated[SupplierService, Depends(get_supplier_service)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[SupplierResponse]:
    items, _ = await service.list_page(skip=skip, limit=limit)
    return items


@router.get("/{supplier_id}", response_model=SupplierResponse)
async def get_supplier(
    supplier_id: int,
    _: CurrentUser,
    service: Annotated[SupplierService, Depends(get_supplier_service)],
) -> SupplierResponse:
    try:
        return await service.get_response(supplier_id)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")


@router.post("/", response_model=SupplierResponse, status_code=status.HTTP_201_CREATED)
async def create_supplier(
    body: SupplierCreate,
    _: WriteUser,
    service: Annotated[SupplierService, Depends(get_supplier_service)],
) -> SupplierResponse:
    try:
        return await service.create(body)
    except ValueError as e:
        raise http_exc_from_value_error(e) from e


@router.patch("/{supplier_id}", response_model=SupplierResponse)
async def update_supplier(
    supplier_id: int,
    body: SupplierUpdate,
    _: WriteUser,
    service: Annotated[SupplierService, Depends(get_supplier_service)],
) -> SupplierResponse:
    try:
        return await service.update(supplier_id, body)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")
    except ValueError as e:
        raise http_exc_from_value_error(e) from e


@router.delete("/{supplier_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_supplier(
    supplier_id: int,
    _: WriteUser,
    service: Annotated[SupplierService, Depends(get_supplier_service)],
) -> None:
    try:
        await service.delete(supplier_id)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Supplier not found")
