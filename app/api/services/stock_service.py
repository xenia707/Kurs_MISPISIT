"""
Остатки на складах (таблица ``stock``): одна строка = пара (склад × товар) и количество.

Алгоритмически здесь два сценария:
  * **Приёмка** (закупка) — только увеличение числа через ``add_to_stock`` (дельта > 0).
  * **Отгрузка** — уменьшение через ``subtract_from_stock``; если строки остатка нет или число
    меньше списания, кидается ``ValueError("insufficient_stock")`` — это бизнес-ошибка, не 404.

После каждого изменения количества добавляется строка в ``stock_log`` (журнал для отчёта
``GET /api/reports/stock-log``). Поле ``operation``: ``purchase_receive``, ``shipment_ship``.

Функция ``aggregated_totals_by_product`` сворачивает остатки **по всем складам в одну сумму на товар** —
она нужна отчётам наподобие «низкий остаток по номенклатуре в целом».
"""

from datetime import UTC, datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundException
from app.models.stock import Stock
from app.models.stock_log import StockLog
from app.repositories.stock_repository import StockRepository
from app.repositories.warehouse_repository import WarehouseRepository


class StockService:
    """
    Работа с репозиторием ``Stock`` и проверкой существования склада для методов фильтра по складу.

    Сессия едина с вызывающим кодом (закупка/отгрузка), чтобы INSERT/UPDATE остатков участвовал
    в той же транзакции, что и изменение статусов заказов.
    """

    def __init__(
        self,
        *,
        session: AsyncSession,
        stock_repo: StockRepository,
        warehouses: WarehouseRepository,
    ) -> None:
        self._session = session
        self._stock_repo = stock_repo
        self._warehouses = warehouses

    async def _append_stock_log(
        self,
        *,
        warehouse_id: int,
        product_id: int,
        change: int,
        quantity_before: int,
        quantity_after: int,
        operation: str,
    ) -> None:
        self._session.add(
            StockLog(
                warehouse_id=warehouse_id,
                product_id=product_id,
                change=change,
                quantity_before=quantity_before,
                quantity_after=quantity_after,
                operation=operation,
                changed_at=datetime.now(UTC),
            )
        )

    async def list_all(self, *, skip: int, limit: int, warehouse_id: int | None, product_id: int | None):
        """
        Плоский список строк таблицы остатков с опциональными фильтрами.

        ``warehouse_id`` / ``product_id`` — независимые ограничения; оба могут быть ``None``.
        Возвращает пару ``(список ORM Stock, общее число строк по фильтру)``.
        """
        filters: dict = {}
        if warehouse_id is not None:
            filters["warehouse_id"] = warehouse_id
        if product_id is not None:
            filters["product_id"] = product_id
        return await self._stock_repo.get_paginated(
            self._session,
            skip=skip,
            limit=limit,
            filters=filters or None,
            order_by="id",
            order_desc=False,
        )

    async def list_for_product(self, *, product_id: int, skip: int, limit: int):
        """Остатки одного SKU по всем складам."""
        rows, total = await self.list_all(
            skip=skip,
            limit=limit,
            warehouse_id=None,
            product_id=product_id,
        )
        return rows, total

    async def list_for_warehouse(self, *, warehouse_id: int, skip: int, limit: int):
        """
        Все строки остатков на одном складе.

        Сначала проверяется, что склад с таким PK существует — иначе ``NotFoundException`` (глобально → 404).
        """
        if await self._warehouses.get_by_id(self._session, warehouse_id, raise_if_not_found=False) is None:
            raise NotFoundException()
        rows, total = await self.list_all(
            skip=skip,
            limit=limit,
            warehouse_id=warehouse_id,
            product_id=None,
        )
        return rows, total

    async def add_to_stock(self, *, warehouse_id: int, product_id: int, delta: int) -> Stock:
        """
        Увеличить количество на складе на ``delta``.

        Шаги:
          1. Найти существующую строку по паре ``(warehouse_id, product_id)``.
          2. Если есть — ``quantity += delta``, иначе — ``create`` новой строки с ``quantity=delta``.

        HTTP-код здесь не выбирается: при ``delta<=0`` — ``ValueError`` для перевода роутером в 400.
        """
        if delta <= 0:
            raise ValueError("delta_must_be_positive")
        row = await self._stock_repo.find_by_conditions(
            self._session,
            {"warehouse_id": warehouse_id, "product_id": product_id},
        )
        if row:
            qty_before = row.quantity
            new_qty = qty_before + delta
            updated = await self._stock_repo.update(self._session, row.id, quantity=new_qty)
            if updated is None:
                raise RuntimeError("unexpected_missing_stock")
            await self._append_stock_log(
                warehouse_id=warehouse_id,
                product_id=product_id,
                change=delta,
                quantity_before=qty_before,
                quantity_after=new_qty,
                operation="purchase_receive",
            )
            return updated
        created = await self._stock_repo.create(
            self._session,
            warehouse_id=warehouse_id,
            product_id=product_id,
            quantity=delta,
        )
        await self._append_stock_log(
            warehouse_id=warehouse_id,
            product_id=product_id,
            change=delta,
            quantity_before=0,
            quantity_after=delta,
            operation="purchase_receive",
        )
        return created

    async def subtract_from_stock(self, *, warehouse_id: int, product_id: int, qty: int) -> Stock:
        """
        Атомарно на уровне одной операции UPDATE: списать ``qty`` с одной строки остатка.

        Если записи нет или ``quantity < qty``, выбрасывается ``insufficient_stock`` — отгрузка
        в таком состоянии невозможна (в реальном WMS возможны резервирования и очередь; здесь упрощённо).
        """
        if qty <= 0:
            raise ValueError("qty_must_be_positive")
        row = await self._stock_repo.find_by_conditions(
            self._session,
            {"warehouse_id": warehouse_id, "product_id": product_id},
        )
        if row is None:
            raise ValueError("insufficient_stock")
        if row.quantity < qty:
            raise ValueError("insufficient_stock")
        qty_before = row.quantity
        qty_after = qty_before - qty
        updated = await self._stock_repo.update(self._session, row.id, quantity=qty_after)
        if updated is None:
            raise RuntimeError("unexpected_missing_stock")
        await self._append_stock_log(
            warehouse_id=warehouse_id,
            product_id=product_id,
            change=-qty,
            quantity_before=qty_before,
            quantity_after=qty_after,
            operation="shipment_ship",
        )
        return updated


async def aggregated_totals_by_product(session: AsyncSession) -> dict[int, int]:
    """
    ``SELECT product_id, SUM(quantity) FROM stock GROUP BY product_id``.

    Результат: словарь ``{product_id: суммарное_количество}``; если по товару нет строк в ``stock``,
    ключа не будет — в отчётах сумма трактуется как 0 через ``dict.get``.
    """
    stmt = select(Stock.product_id, func.sum(Stock.quantity)).group_by(Stock.product_id)
    result = await session.execute(stmt)
    return {int(pid): int(total or 0) for pid, total in result.all()}
