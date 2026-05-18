"""Таблица ``shipment_items`` — строки отгрузки."""
from app.models.shipment_item import ShipmentItem
from app.repositories.base_repository import BaseRepository


class ShipmentItemRepository(BaseRepository[ShipmentItem]):
    def __init__(self) -> None:
        super().__init__(ShipmentItem)
