"""
Строка остатков в таблице ``stock``: уникальная пара ``(warehouse_id, product_id)`` с количеством.

Клиентские CRUD операции напрямую по этому ресурсу нередко ограничивают только чтением;
изменение идёт через закупку/отгрузку чтобы не расходиться с складскими документами.
"""

from pydantic import BaseModel, ConfigDict


class StockResponse(BaseModel):
    """Плоское представление ORM ``Stock`` для списков и фильтров по складу/товару."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    warehouse_id: int
    quantity: int
