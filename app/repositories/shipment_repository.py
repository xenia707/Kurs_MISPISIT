"""Таблица ``shipments`` — исходящие отгрузки (шапка)."""
from app.models.shipment import Shipment
from app.repositories.base_repository import BaseRepository


class ShipmentRepository(BaseRepository[Shipment]):
    def __init__(self) -> None:
        super().__init__(Shipment)
