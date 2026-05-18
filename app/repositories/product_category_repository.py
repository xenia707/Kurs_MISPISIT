"""Таблица ``product_categories`` — группы товаров."""
from app.models.product_category import ProductCategory
from app.repositories.base_repository import BaseRepository


class ProductCategoryRepository(BaseRepository[ProductCategory]):
    def __init__(self) -> None:
        super().__init__(ProductCategory)
