"""Каталог категорий SKU; карточка товара ссылается ``products.category_id``."""

from pydantic import BaseModel, ConfigDict, Field


class ProductCategoryCreate(BaseModel):
    name: str = Field(max_length=100)
    description: str | None = None


class ProductCategoryUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, max_length=100)
    description: str | None = None


class ProductCategoryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: str | None
