"""
Сводные представления склада только для чтения (отчётность поверх уже записанных данных).

Три задачи:
  1. ``stock_summary`` — JOIN таблицы ``stock`` с товаром и складом (SKU, названия, количества).
  2. ``stock_log_page`` — журнал ``stock_log`` с JOIN к товару и складу (SKU, название, склад);
     строки создаёт :class:`~app.api.services.stock_service.StockService` при приёмке и отгрузке.
  3. ``low_stock_alerts`` — сравнение суммарного остатка по товару с ``Product.min_stock``.

Ни один из методов не меняет учётные данные — подходят для ролей только чтение.

Политика ввода vs расчёт: :mod:`app.domain.wms_governance`.
"""

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.product import Product
from app.models.stock import Stock
from app.models.stock_log import StockLog
from app.models.warehouse import Warehouse
from app.api.dto.reports import LowStockAlert, StockLogResponse, StockSummaryRow

from .stock_service import aggregated_totals_by_product


class ReportService:
    """Тонкая обёртка над произвольным SQL через ``AsyncSession.execute``."""

    def __init__(self, *, session: AsyncSession) -> None:
        self._session = session

    async def stock_summary(self) -> list[StockSummaryRow]:
        """
        JOIN ``stock → products → warehouses`` без агрегатов: каждая строка ``stock`` — отдельная запись результата.

        Пустые склады без строк в ``stock`` в выборке не участвуют (это именно текущая матрица остатков).
        """
        stmt = (
            select(
                Stock.product_id,
                Product.sku,
                Product.name,
                Stock.warehouse_id,
                Warehouse.name,
                Stock.quantity,
            )
            .join(Product, Product.id == Stock.product_id)
            .join(Warehouse, Warehouse.id == Stock.warehouse_id)
            .order_by(Stock.product_id, Stock.warehouse_id)
        )
        result = await self._session.execute(stmt)
        return [
            StockSummaryRow(
                product_id=int(product_id),
                sku=sku,
                product_name=name,
                warehouse_id=int(warehouse_id),
                warehouse_name=wh_name,
                quantity=int(qty),
            )
            for product_id, sku, name, warehouse_id, wh_name, qty in result.all()
        ]

    async def stock_log_page(
        self,
        *,
        skip: int,
        limit: int,
        warehouse_id: int | None,
        product_id: int | None,
    ) -> tuple[list[StockLogResponse], int]:
        """
        Журнал ``stock_log`` с подстановкой SKU, названия товара и склада; новые записи первыми.
        """
        conditions: list = []
        if warehouse_id is not None:
            conditions.append(StockLog.warehouse_id == warehouse_id)
        if product_id is not None:
            conditions.append(StockLog.product_id == product_id)

        count_stmt = select(func.count(StockLog.id))
        for c in conditions:
            count_stmt = count_stmt.where(c)
        total = int((await self._session.execute(count_stmt)).scalar_one())

        stmt = (
            select(
                StockLog.id,
                StockLog.product_id,
                StockLog.warehouse_id,
                StockLog.change,
                StockLog.quantity_before,
                StockLog.quantity_after,
                StockLog.operation,
                StockLog.changed_at,
                Product.sku,
                Product.name.label("product_name"),
                Warehouse.name.label("warehouse_name"),
            )
            .select_from(StockLog)
            .join(Product, Product.id == StockLog.product_id)
            .join(Warehouse, Warehouse.id == StockLog.warehouse_id)
        )
        for c in conditions:
            stmt = stmt.where(c)
        stmt = stmt.order_by(StockLog.id.desc()).offset(skip).limit(limit)

        result = await self._session.execute(stmt)
        items: list[StockLogResponse] = []
        for row in result.mappings().all():
            items.append(
                StockLogResponse(
                    id=int(row["id"]),
                    product_id=int(row["product_id"]),
                    warehouse_id=int(row["warehouse_id"]),
                    change=int(row["change"]),
                    quantity_before=int(row["quantity_before"]),
                    quantity_after=int(row["quantity_after"]),
                    operation=str(row["operation"]),
                    changed_at=row["changed_at"],
                    sku=str(row["sku"]),
                    product_name=str(row["product_name"]),
                    warehouse_name=str(row["warehouse_name"]),
                )
            )
        return items, total

    async def low_stock_alerts(self) -> list[LowStockAlert]:
        """
        Для каждого **активного** товара вычислить ``total = сумма quantity по всем складам``.
        Если ``total < min_stock`` строка попадает в список уведомлений.

        Товары без ни одной записи ``stock`` дают сумму 0 — могут считаться критически пустыми.
        """
        totals = await aggregated_totals_by_product(self._session)
        stmt = select(Product).where(Product.is_active.is_(True)).order_by(Product.id)
        products = list((await self._session.execute(stmt)).scalars().all())
        alerts: list[LowStockAlert] = []
        for p in products:
            total = totals.get(p.id, 0)
            if total < p.min_stock:
                alerts.append(
                    LowStockAlert(
                        product_id=p.id,
                        sku=p.sku,
                        name=p.name,
                        min_stock=p.min_stock,
                        total_quantity=total,
                    )
                )
        return alerts
