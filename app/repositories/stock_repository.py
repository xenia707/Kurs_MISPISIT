"""Таблица ``stock`` — остатки по паре товар+склад."""
from app.models.stock import Stock
from app.repositories.base_repository import BaseRepository


class StockRepository(BaseRepository[Stock]):
    def __init__(self) -> None:
        super().__init__(Stock)
