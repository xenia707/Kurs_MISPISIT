"""
Каталог категорий товаров.

Конфликт имени при create/update переводится в HTTP через ``category_name_exists`` → 409
(маппер в ``app.api.deps.value_error_http_status``).
"""
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import (
    CurrentUser,
    WriteUser,
    get_category_service,
    http_exc_from_value_error,
    rate_limit_dependencies,
    require_reader,
)
from app.core.exceptions import NotFoundException
from app.api.dto.category import ProductCategoryCreate, ProductCategoryResponse, ProductCategoryUpdate
from app.api.services.category_service import CategoryService


router = APIRouter(
    dependencies=[Depends(require_reader), *rate_limit_dependencies()],
)


@router.get("/", response_model=list[ProductCategoryResponse])
async def list_categories(
    _: CurrentUser,
    service: Annotated[CategoryService, Depends(get_category_service)],
    skip: Annotated[int, Query(ge=0)] = 0,
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> list[ProductCategoryResponse]:
    items, _ = await service.list_page(skip=skip, limit=limit)
    return [ProductCategoryResponse.model_validate(x) for x in items]


@router.get("/{category_id}", response_model=ProductCategoryResponse)
async def get_category(
    category_id: int,
    _: CurrentUser,
    service: Annotated[CategoryService, Depends(get_category_service)],
) -> ProductCategoryResponse:
    try:
        obj = await service.get_by_id(category_id)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")
    return ProductCategoryResponse.model_validate(obj)


@router.post("/", response_model=ProductCategoryResponse, status_code=status.HTTP_201_CREATED)
async def create_category(
    body: ProductCategoryCreate,
    _: WriteUser,
    service: Annotated[CategoryService, Depends(get_category_service)],
) -> ProductCategoryResponse:
    try:
        obj = await service.create(body)
    except ValueError as e:
        raise http_exc_from_value_error(e) from e
    return ProductCategoryResponse.model_validate(obj)


@router.patch("/{category_id}", response_model=ProductCategoryResponse)
async def update_category(
    category_id: int,
    body: ProductCategoryUpdate,
    _: WriteUser,
    service: Annotated[CategoryService, Depends(get_category_service)],
) -> ProductCategoryResponse:
    try:
        obj = await service.update(category_id, body)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")
    except ValueError as e:
        raise http_exc_from_value_error(e) from e
    return ProductCategoryResponse.model_validate(obj)


@router.delete("/{category_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_category(
    category_id: int,
    _: WriteUser,
    service: Annotated[CategoryService, Depends(get_category_service)],
) -> None:
    try:
        await service.delete(category_id)
    except NotFoundException:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found")
