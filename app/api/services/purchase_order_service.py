"""
Заказ поставщику (шапка ``purchase_orders`` + строки ``purchase_items``).

Жизненный цикл упрощённо:
  ``draft`` → при первой успешной приёмке хотя бы по одной строке может стать ``sent`` →
  когда по **всем** строкам ``received_quantity >= quantity`` — ``received`` + ``received_at``.

Сценарий **receive** принимает *накопительное* принятое количество по строке (не «плюс партия»
отдельным числом): клиент отправляет новое абсолютное значение ``received_quantity`` на позицию.
Дельта к складу считается как ``новое − старое``; только положительная дельта двигает ``stock``.
Отката приёмки (уменьшение уже принятого) запрещён — сторно в реальной системе делают отдельным документом.
Отмена заказа (``cancelled``) после любой приёмки на склад запрещена — товар уже учтён в ``stock``.

Конкурирующие запросы: без блокировок строк возможны редкие гонки; при росте нагрузки имеет смысл
перейти на ``SELECT … FOR UPDATE`` по заказу/строкам внутри одной транзакции.
"""

from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException
from app.domain.city_norm import norm_city_key
from app.models.enums import PurchaseOrderStatus
from app.models.purchase_item import PurchaseItem
from app.models.product import Product
from app.models.purchase_order import PurchaseOrder
from app.api.dto.purchase_order import (
    PurchaseOrderCreate,
    PurchaseOrderUpdate,
    ReceiveItemPayload,
    ReceivePurchaseRequest,
)
from app.repositories.product_repository import ProductRepository
from app.repositories.purchase_item_repository import PurchaseItemRepository
from app.repositories.purchase_order_repository import PurchaseOrderRepository
from app.repositories.supplier_repository import SupplierRepository
from app.repositories.warehouse_repository import WarehouseRepository

from .stock_service import StockService


class PurchaseOrderService:
    """
    Оркестрация создания заказа, изменения статуса шапки и приёмки с обновлением ``stock``.
    """

    def __init__(
        self,
        *,
        session: AsyncSession,
        orders: PurchaseOrderRepository,
        items: PurchaseItemRepository,
        suppliers: SupplierRepository,
        warehouses: WarehouseRepository,
        products: ProductRepository,
        stock: StockService,
    ) -> None:
        self._session = session
        self._orders = orders
        self._items = items
        self._suppliers = suppliers
        self._warehouses = warehouses
        self._products = products
        self._stock = stock

    async def list_page(self, *, skip: int, limit: int) -> tuple[list[PurchaseOrder], int]:
        return await self._orders.get_paginated(
            self._session,
            skip=skip,
            limit=limit,
            order_by="id",
            order_desc=False,
        )

    async def get_by_id(self, pk: int) -> PurchaseOrder:
        obj = await self._orders.get_by_id(self._session, pk, raise_if_not_found=False)
        if obj is None:
            raise NotFoundException()
        return obj

    async def items_for_order(self, order_id: int):
        """Строки заказа отсортированы по PK для предсказуемого порядка в ответе API."""
        rows = await self._items.find_many_by_field(self._session, "purchase_order_id", order_id)
        return sorted(rows, key=lambda x: x.id)

    async def sum_qty_by_order_ids(self, order_ids: list[int]) -> dict[int, tuple[int, int]]:
        """
        По списку заказов: для каждого id — кортеж ``(сумма_quantity, сумма_received_quantity)``.
        Заказов без строк в выборке не будет в словаре → трактуется как ``(0, 0)``.
        """
        if not order_ids:
            return {}
        stmt = (
            select(
                PurchaseItem.purchase_order_id,
                func.coalesce(func.sum(PurchaseItem.quantity), 0),
                func.coalesce(func.sum(PurchaseItem.received_quantity), 0),
            )
            .where(PurchaseItem.purchase_order_id.in_(order_ids))
            .group_by(PurchaseItem.purchase_order_id)
        )
        result = await self._session.execute(stmt)
        return {int(r[0]): (int(r[1]), int(r[2])) for r in result.all()}

    async def create(self, *, user_id: int, payload: PurchaseOrderCreate) -> PurchaseOrder:
        """
        Создание черновика: валидация ссылочной целостности (поставщик, склад, все product_id).

        Затем вставляется шапка и каждая строка с ``received_quantity=0``.
        """
        supplier_row = await self._suppliers.get_by_id(
            self._session, payload.supplier_id, raise_if_not_found=False
        )
        if supplier_row is None:
            raise ValueError("invalid_supplier")
        warehouse = await self._warehouses.get_by_id(
            self._session, payload.warehouse_id, raise_if_not_found=False
        )
        if warehouse is None:
            raise ValueError("invalid_warehouse")
        line_products: list[tuple[int, Product]] = []
        for line in payload.items:
            product = await self._products.get_by_id(
                self._session, line.product_id, raise_if_not_found=False
            )
            if product is None:
                raise ValueError("invalid_product")
            line_products.append((line.product_id, product))

        # Ограничения из JSON на шапке поставщика (см. модель ``Supplier``).
        raw_cats = supplier_row.supplied_category_ids or []
        supplier_categories = {int(x) for x in raw_cats}
        if supplier_categories:
            for _, product in line_products:
                if product.category_id not in supplier_categories:
                    raise ValueError("supplier_category_mismatch")

        raw_cities = supplier_row.service_cities or []
        supplier_city_keys = {norm_city_key(str(c)) for c in raw_cities if str(c).strip()}
        if supplier_city_keys:
            wh_key = norm_city_key(warehouse.city or "")
            if not wh_key:
                raise ValueError("warehouse_city_required")
            if wh_key not in supplier_city_keys:
                raise ValueError("supplier_city_mismatch")

        order = await self._orders.create(
            self._session,
            supplier_id=payload.supplier_id,
            warehouse_id=payload.warehouse_id,
            created_by=user_id,
            status=PurchaseOrderStatus.draft,
            received_at=None,
        )
        for line in payload.items:
            await self._items.create(
                self._session,
                purchase_order_id=order.id,
                product_id=line.product_id,
                quantity=line.quantity,
                received_quantity=0,
                unit_price=line.unit_price,
            )
        await self._session.refresh(order)
        return order

    async def update(self, pk: int, payload: PurchaseOrderUpdate) -> PurchaseOrder:
        """
        PATCH шапки: смена статуса без движения остатков — кроме ``received``.

        Установка ``status=received`` означает **полную приёмку** всех строк (как если бы клиент
        вызвал ``POST …/receive`` с ``received_quantity == quantity`` по каждой позиции): обновляются
        ``stock``, ``stock_log`` и строки заказа. Произвольно поставить ``received`` в БД без
        приёмки нельзя — иначе шапка и факты по складу расходятся.

        Заказ в статусе ``received`` дальше не изменяется.
        """
        order = await self.get_by_id(pk)
        if order.status == PurchaseOrderStatus.received:
            raise ValueError("order_immutable_after_receive")

        data = payload.model_dump(exclude_unset=True)
        if not data:
            return order

        if data.get("status") == PurchaseOrderStatus.received:
            po_items = await self.items_for_order(pk)
            if not po_items:
                raise ValueError("order_has_no_lines")
            body = ReceivePurchaseRequest(
                items=[
                    ReceiveItemPayload(purchase_item_id=pi.id, received_quantity=pi.quantity)
                    for pi in po_items
                ]
            )
            return await self.receive(pk, body)

        if (
            data.get("status") == PurchaseOrderStatus.cancelled
            and order.status != PurchaseOrderStatus.cancelled
        ):
            po_items = await self.items_for_order(pk)
            if any(pi.received_quantity > 0 for pi in po_items):
                raise ValueError("cannot_cancel_after_receipt")

        obj = await self._orders.update(self._session, pk, **data)
        if obj is None:
            raise NotFoundException()
        return obj

    async def receive(self, order_id: int, body: ReceivePurchaseRequest) -> PurchaseOrder:
        """
        Приёмка по списку позиций.

        Алгоритм по каждому элементу ``body.items``:
          - Убедиться, что строка принадлежит этому заказу и ``received_quantity`` не превышает заказано.
          - Запретить уменьшение уже записанного ``received_quantity`` (инвариант «не откатывать приёмку»).
          - ``delta = новое − старое``: если ``delta > 0``, добавить ``delta`` в ``stock`` на складе заказа.
          - Обновить поле ``received_quantity`` у строки.

        После обхода всех позиций:
          - если по всем строкам принято полностью — статус заказа ``received`` и ``received_at=now()``;
          - иначе, если заказ был ``draft`` — перевести в ``sent`` (сигнал «поставка уже в пути» / частичная приёмка).
        """
        order = await self.get_by_id(order_id)
        if order.status == PurchaseOrderStatus.cancelled:
            raise ValueError("order_cancelled")

        po_items = await self.items_for_order(order_id)
        by_id = {x.id: x for x in po_items}
        for recv in body.items:
            pi = by_id.get(recv.purchase_item_id)
            if pi is None:
                raise ValueError("invalid_purchase_item")
            if recv.received_quantity > pi.quantity:
                raise ValueError("received_exceeds_ordered")
            if recv.received_quantity < pi.received_quantity:
                raise ValueError("received_quantity_must_not_decrease")

            delta = recv.received_quantity - pi.received_quantity
            if delta > 0:
                await self._stock.add_to_stock(
                    warehouse_id=order.warehouse_id,
                    product_id=pi.product_id,
                    delta=delta,
                )

            updated = await self._items.update(
                self._session,
                recv.purchase_item_id,
                received_quantity=recv.received_quantity,
            )
            if updated is None:
                raise NotFoundException()

        await self._session.flush()
        po_items = await self.items_for_order(order_id)
        if all(p.received_quantity >= p.quantity for p in po_items):
            await self._orders.update(
                self._session,
                order_id,
                status=PurchaseOrderStatus.received,
                received_at=datetime.now(tz=UTC),
            )
        elif order.status == PurchaseOrderStatus.draft:
            await self._orders.update(self._session, order_id, status=PurchaseOrderStatus.sent)

        refreshed = await self.get_by_id(order_id)
        return refreshed
