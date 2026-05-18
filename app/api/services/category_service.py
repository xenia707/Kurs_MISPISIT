"""Справочник категорий товаров (``product_categories``); уникальность имени на уровне сервиса."""

from app.core.exceptions import NotFoundException
from app.models.product_category import ProductCategory
from app.repositories.product_category_repository import ProductCategoryRepository
from app.api.dto.category import ProductCategoryCreate, ProductCategoryUpdate
from sqlalchemy.ext.asyncio import AsyncSession


class CategoryService:
    def __init__(self, *, session: AsyncSession, repo: ProductCategoryRepository) -> None:
        self._session = session
        self._repo = repo

    async def list_page(self, *, skip: int, limit: int) -> tuple[list[ProductCategory], int]:
        return await self._repo.get_paginated(
            self._session, skip=skip, limit=limit, order_by="name", order_desc=False
        )

    async def get_by_id(self, pk: int) -> ProductCategory:
        obj = await self._repo.get_by_id(self._session, pk, raise_if_not_found=False)
        if obj is None:
            raise NotFoundException()
        return obj

    async def create(self, payload: ProductCategoryCreate) -> ProductCategory:
        exists = await self._repo.find_by_field(self._session, "name", payload.name)
        if exists:
            raise ValueError("category_name_exists")
        return await self._repo.create(self._session, **payload.model_dump())

    async def update(self, pk: int, payload: ProductCategoryUpdate) -> ProductCategory:
        data = payload.model_dump(exclude_unset=True)
        if "name" in data:
            clash = await self._repo.find_by_field(self._session, "name", data["name"])
            if clash and clash.id != pk:
                raise ValueError("category_name_exists")
        obj = await self._repo.update(self._session, pk, **data)
        if obj is None:
            raise NotFoundException()
        return obj

    async def delete(self, pk: int) -> None:
        if not await self._repo.delete(self._session, pk):
            raise NotFoundException()
