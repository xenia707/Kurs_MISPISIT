"""
Исходящая отгрузка со склада (``shipments`` + ``shipment_items``).

HTTP-слой:
  - ``PATCH`` — правка текста получателя и **плана** пока документ не отгрузили и не отменили
    (статусы ``draft`` или ``confirmed``). Статус: из ``draft`` → ``confirmed`` или ``cancelled``;
    отменить можно и из ``confirmed``. ``shipped`` через PATCH недопустим (``use_ship_endpoint``).
  - ``POST …/ship`` — списание ``stock``, ``shipped`` и ``shipped_at`` (**одна финальная кнопка** в UI).
    Допустимо сразу из ``draft`` без промежуточного ``confirmed``.

Порядок списания: строки последовательно; при нехватке на любой строке транзакция откатывается целиком.
"""

from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException
from app.models.enums import ShipmentStatus
from app.models.shipment import Shipment
from app.api.dto.shipment import ShipmentCreate, ShipmentUpdate
from app.repositories.product_repository import ProductRepository
from app.repositories.shipment_item_repository import ShipmentItemRepository
from app.repositories.shipment_repository import ShipmentRepository
from app.repositories.warehouse_repository import WarehouseRepository

from .stock_service import StockService


class ShipmentService:

    def __init__(
        self,
        *,
        session: AsyncSession,
        shipments: ShipmentRepository,
        items: ShipmentItemRepository,
        warehouses: WarehouseRepository,
        products: ProductRepository,
        stock: StockService,
    ) -> None:
        self._session = session
        self._shipments = shipments
        self._items = items
        self._warehouses = warehouses
        self._products = products
        self._stock = stock

    async def list_page(self, *, skip: int, limit: int) -> tuple[list[Shipment], int]:
        return await self._shipments.get_paginated(
            self._session,
            skip=skip,
            limit=limit,
            order_by="id",
            order_desc=False,
        )

    async def get_by_id(self, pk: int) -> Shipment:
        obj = await self._shipments.get_by_id(self._session, pk, raise_if_not_found=False)
        if obj is None:
            raise NotFoundException()
        return obj

    async def lines(self, shipment_id: int):
        rows = await self._items.find_many_by_field(self._session, "shipment_id", shipment_id)
        return sorted(rows, key=lambda x: x.id)

    async def create(self, *, user_id: int, payload: ShipmentCreate) -> Shipment:
        """Создание черновика со строками; склад и товары должны существовать."""
        if await self._warehouses.get_by_id(self._session, payload.warehouse_id, raise_if_not_found=False) is None:
            raise ValueError("invalid_warehouse")
        for line in payload.items:
            if await self._products.get_by_id(self._session, line.product_id, raise_if_not_found=False) is None:
                raise ValueError("invalid_product")
        shipment = await self._shipments.create(
            self._session,
            warehouse_id=payload.warehouse_id,
            recipient=payload.recipient,
            planned_shipment_at=payload.planned_shipment_at,
            created_by=user_id,
            status=ShipmentStatus.draft,
            shipped_at=None,
        )
        for line in payload.items:
            await self._items.create(
                self._session,
                shipment_id=shipment.id,
                product_id=line.product_id,
                quantity=line.quantity,
            )
        return shipment

    async def update(self, pk: int, payload: ShipmentUpdate) -> Shipment:
        """
        Частичный PATCH полей клиента или статуса.

        Статус ``shipped`` — только через ``POST …/ship`` (списание остатков).
        """
        ship = await self.get_by_id(pk)
        patch = payload.model_dump(exclude_unset=True)
        status_in = patch.pop("status", None)

        if "recipient" in patch:
            if ship.status not in (ShipmentStatus.draft, ShipmentStatus.confirmed):
                raise ValueError("recipient_only_when_editable")

        if "planned_shipment_at" in patch:
            if ship.status not in (ShipmentStatus.draft, ShipmentStatus.confirmed):
                raise ValueError("planned_only_when_editable")

        if status_in is not None:
            if status_in == ShipmentStatus.shipped:
                raise ValueError("use_ship_endpoint")
            if status_in == ShipmentStatus.cancelled:
                if ship.status not in (ShipmentStatus.draft, ShipmentStatus.confirmed):
                    raise ValueError("cannot_cancel_shipment_status")
                patch["status"] = ShipmentStatus.cancelled
            elif status_in == ShipmentStatus.confirmed:
                if ship.status != ShipmentStatus.draft:
                    raise ValueError("status_only_when_draft")
                patch["status"] = ShipmentStatus.confirmed
            else:
                raise ValueError("invalid_status_transition")

        if not patch:
            return ship

        obj = await self._shipments.update(self._session, pk, **patch)
        if obj is None:
            raise NotFoundException()
        return obj

    async def mark_shipped(self, pk: int) -> Shipment:
        """
        Финализация отгрузки: допустимые исходные статусы ``draft`` или ``confirmed``.

        1. Для каждой строки: ``subtract_from_stock(warehouse из шапки, product_id, quantity)``.
        2. Установить ``status=shipped``, ``shipped_at=utcnow()`` на шапке.
        Отменённые и уже отгрузившиеся документы не обрабатываются.
        """
        ship = await self.get_by_id(pk)
        if ship.status == ShipmentStatus.cancelled:
            raise ValueError("cancelled_shipment")
        if ship.status == ShipmentStatus.shipped:
            raise ValueError("already_shipped")
        if ship.status not in (ShipmentStatus.draft, ShipmentStatus.confirmed):
            raise ValueError("cannot_ship_in_current_status")

        rows = await self.lines(pk)
        for line in rows:
            await self._stock.subtract_from_stock(
                warehouse_id=ship.warehouse_id,
                product_id=line.product_id,
                qty=line.quantity,
            )

        updated = await self._shipments.update(
            self._session,
            pk,
            status=ShipmentStatus.shipped,
            shipped_at=datetime.now(tz=UTC),
        )
        if updated is None:
            raise NotFoundException()
        return updated
