"""
Номенклатура SKU (товарная карточка в таблице ``products``).

Правило уникальности: поле ``sku`` глобально уникально; при конфликте при создании бросается ``ValueError("SKU already exists")`` —
роутер трактует как 409 Conflict.

Ответ клиенту строится в роутере из ORM через DTO ``ProductResponse`` (``model_config = from_attributes``).
Сервис не импортирует FastAPI и не содержит кода статус-кодов.
"""
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException
from app.models.product import Product
from app.repositories.product_repository import ProductRepository
from app.api.dto.product import ProductCreate, ProductUpdate


class ProductService:
    """CRUD вокруг ``ProductRepository`` с доменными проверками на уровне SKU."""

    def __init__(
        self,
        *,
        session: AsyncSession,
        product_repo: ProductRepository,
    ) -> None:
        self._session = session
        self._product_repo = product_repo

    async def list_page(self, *, skip: int, limit: int) -> tuple[list[Product], int]:
        """Список с пагинацией; сортировка по ``id`` для стабильного порядка."""
        items, total = await self._product_repo.get_paginated(
            self._session,
            skip=skip,
            limit=limit,
            order_by="id",
            order_desc=False,
        )
        return items, total

    async def get_by_id(self, product_id: int) -> Product:
        obj = await self._product_repo.get_by_id(
            self._session, product_id, raise_if_not_found=False
        )
        if obj is None:
            raise NotFoundException()
        return obj

    async def create(self, payload: ProductCreate) -> Product:
        """
        Создание новой активной записи SKU.

        Сначала ищется существующий ``sku``: если есть — ошибка конфликта (см. модульную доку).
        """
        existing = await self._product_repo.find_by_field(
            self._session, "sku", payload.sku, raise_if_not_found=False
        )
        if existing is not None:
            raise ValueError("SKU already exists")
        return await self._product_repo.create(
            self._session,
            sku=payload.sku,
            name=payload.name,
            category_id=payload.category_id,
            unit=payload.unit,
            min_stock=payload.min_stock,
            price=payload.price,
            is_active=payload.is_active,
        )

    async def update(self, product_id: int, payload: ProductUpdate) -> Product:
        """PATCH: только ключи явно отправленные клиентом; отсутствующие ключи репозиторий не затрагивает."""
        data = payload.model_dump(exclude_unset=True)
        obj = await self._product_repo.update(self._session, product_id, **data)
        if obj is None:
            raise NotFoundException()
        return obj

    async def delete(self, product_id: int) -> None:
        ok = await self._product_repo.delete(self._session, product_id)
        if not ok:
            raise NotFoundException()
