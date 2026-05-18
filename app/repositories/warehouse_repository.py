"""Таблица ``warehouses`` — склады учёта остатков."""
from app.models.warehouse import Warehouse
from app.repositories.base_repository import BaseRepository


class WarehouseRepository(BaseRepository[Warehouse]):
    def __init__(self) -> None:
        super().__init__(Warehouse)
