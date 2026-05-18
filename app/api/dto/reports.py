"""
Структуры ответов складской аналитики.

``StockSummaryRow`` — денормализованное представление одной строки матрицы (товар × склад).
``StockLogResponse`` — строка ``stock_log`` плюс поля ``sku``, ``product_name``, ``warehouse_name``
(подставляются в :meth:`ReportService.stock_log_page`). Знак ``change`` и ``operation`` задаёт
:class:`~app.api.services.stock_service.StockService` (``purchase_receive`` / ``shipment_ship``).
"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict


class StockSummaryRow(BaseModel):
    """Одна строка из JOIN ``stock + product + warehouse``."""

    product_id: int
    sku: str
    product_name: str
    warehouse_id: int
    warehouse_name: str
    quantity: int


class StockLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    warehouse_id: int
    change: int
    quantity_before: int
    quantity_after: int
    operation: str
    changed_at: datetime
    sku: str = ""
    product_name: str = ""
    warehouse_name: str = ""


class StockLogPageResponse(BaseModel):
    """Обёртка пагинации: общее число записей нужно клиентам для расчёта страниц."""

    skip: int
    limit: int
    total: int
    items: list[StockLogResponse]


class LowStockAlert(BaseModel):
    """
    Продукт, у которого суммарный остаток по всем складам ниже ``min_stock`` карточки.

    ``total_quantity`` — именно сумма строк ``stock``, не только «основной» склад.
    """

    product_id: int
    sku: str
    name: str
    min_stock: int
    total_quantity: int
