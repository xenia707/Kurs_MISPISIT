"""Таблица ``purchase_orders`` — шапки заказов поставщикам."""
from app.models.purchase_order import PurchaseOrder
from app.repositories.base_repository import BaseRepository


class PurchaseOrderRepository(BaseRepository[PurchaseOrder]):
    def __init__(self) -> None:
        super().__init__(PurchaseOrder)
