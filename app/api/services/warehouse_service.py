"""Склады (таблица ``warehouses``): простой CRUD; остатки по складу см. ``StockService``."""

from app.core.exceptions import NotFoundException
from app.models.warehouse import Warehouse
from app.repositories.warehouse_repository import WarehouseRepository
from app.api.dto.warehouse import WarehouseCreate, WarehouseUpdate
from sqlalchemy.ext.asyncio import AsyncSession


class WarehouseService:
    def __init__(self, *, session: AsyncSession, repo: WarehouseRepository) -> None:
        self._session = session
        self._repo = repo

    async def list_page(self, *, skip: int, limit: int) -> tuple[list[Warehouse], int]:
        return await self._repo.get_paginated(
            self._session, skip=skip, limit=limit, order_by="id", order_desc=False
        )

    async def get_by_id(self, pk: int) -> Warehouse:
        obj = await self._repo.get_by_id(self._session, pk, raise_if_not_found=False)
        if obj is None:
            raise NotFoundException()
        return obj

    async def create(self, payload: WarehouseCreate) -> Warehouse:
        data = payload.model_dump()
        return await self._repo.create(self._session, **data)

    async def update(self, pk: int, payload: WarehouseUpdate) -> Warehouse:
        data = payload.model_dump(exclude_unset=True)
        obj = await self._repo.update(self._session, pk, **data)
        if obj is None:
            raise NotFoundException()
        return obj
