"""Поставщики: CRUD; города и категории (id) хранятся в JSON-колонках шапки ``suppliers``."""

from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.dto.supplier import SupplierCreate, SupplierResponse, SupplierUpdate
from app.core.exceptions import NotFoundException
from app.domain.city_norm import norm_city_label
from app.models.product_category import ProductCategory
from app.models.supplier import Supplier
from app.repositories.supplier_repository import SupplierRepository


class SupplierService:
    def __init__(self, *, session: AsyncSession, repo: SupplierRepository) -> None:
        self._session = session
        self._repo = repo

    @staticmethod
    def _normalize_cities(raw: list[str]) -> list[str]:
        seen: set[str] = set()
        out: list[str] = []
        for s in raw:
            label = norm_city_label(str(s))
            if not label:
                continue
            key = label.casefold()
            if key in seen:
                continue
            seen.add(key)
            out.append(label)
        return sorted(out, key=str.casefold)

    @staticmethod
    def _parse_category_ids(stored: object) -> list[int]:
        if not stored:
            return []
        out: set[int] = set()
        for x in stored:
            out.add(int(x))
        return sorted(out)

    async def _ensure_categories_exist(self, category_ids: list[int]) -> None:
        if not category_ids:
            return
        uniq = list({int(x) for x in category_ids})
        result = await self._session.execute(
            select(ProductCategory.id).where(ProductCategory.id.in_(uniq))
        )
        found = {row[0] for row in result.all()}
        if len(found) != len(uniq):
            raise ValueError("invalid_category")

    def _to_response(self, supplier: Supplier) -> SupplierResponse:
        cids = self._parse_category_ids(supplier.supplied_category_ids or [])
        cities_raw = supplier.service_cities or []
        cities = [str(c) for c in cities_raw]
        return SupplierResponse(
            id=supplier.id,
            name=supplier.name,
            contact_name=supplier.contact_name,
            email=supplier.email,
            phone=supplier.phone,
            address=supplier.address,
            is_active=supplier.is_active,
            category_ids=cids,
            service_cities=sorted(set(cities), key=str.casefold),
        )

    async def list_page(self, *, skip: int, limit: int) -> tuple[list[SupplierResponse], int]:
        items, total = await self._repo.get_paginated(
            self._session, skip=skip, limit=limit, order_by="id", order_desc=False
        )
        return [self._to_response(s) for s in items], total

    async def get_by_id(self, pk: int) -> Supplier:
        obj = await self._repo.get_by_id(self._session, pk, raise_if_not_found=False)
        if obj is None:
            raise NotFoundException()
        return obj

    async def get_response(self, pk: int) -> SupplierResponse:
        obj = await self.get_by_id(pk)
        return self._to_response(obj)

    async def create(self, payload: SupplierCreate) -> SupplierResponse:
        await self._ensure_categories_exist(payload.category_ids)
        core = payload.model_dump(exclude={"category_ids", "service_cities"})
        supplier = await self._repo.create(
            self._session,
            **core,
            supplied_category_ids=sorted({int(x) for x in payload.category_ids}),
            service_cities=self._normalize_cities(list(payload.service_cities)),
        )
        await self._session.refresh(supplier)
        return self._to_response(supplier)

    async def update(self, pk: int, payload: SupplierUpdate) -> SupplierResponse:
        data_any: dict[str, Any] = payload.model_dump(exclude_unset=True, exclude={"category_ids", "service_cities"})
        if payload.category_ids is not None:
            await self._ensure_categories_exist(payload.category_ids)
            data_any["supplied_category_ids"] = sorted({int(x) for x in payload.category_ids})
        if payload.service_cities is not None:
            data_any["service_cities"] = self._normalize_cities(list(payload.service_cities))

        if data_any:
            obj = await self._repo.update(self._session, pk, **data_any)
            if obj is None:
                raise NotFoundException()
        else:
            obj = await self._repo.get_by_id(self._session, pk, raise_if_not_found=False)
            if obj is None:
                raise NotFoundException()
        await self._session.refresh(obj)
        return self._to_response(obj)

    async def delete(self, pk: int) -> None:
        if not await self._repo.delete(self._session, pk):
            raise NotFoundException()
