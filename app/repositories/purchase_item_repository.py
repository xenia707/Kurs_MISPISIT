"""Таблица ``purchase_items`` — строки закупки."""
from app.models.purchase_item import PurchaseItem
from app.repositories.base_repository import BaseRepository


class PurchaseItemRepository(BaseRepository[PurchaseItem]):
    def __init__(self) -> None:
        super().__init__(PurchaseItem)
