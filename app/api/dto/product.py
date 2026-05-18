"""
Товарная карточка (номенклатура).

Поле ``min_stock`` задаёт **порог** для отчёта о низком остатке: сравнивается с суммой ``stock.quantity``
по всем складам (не с остатком на одном складе), если не переопределено в бизнес-правилах.
"""

from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field


class ProductCreate(BaseModel):
    """Полный набор полей для вставки SKU; ``sku`` должно быть уникально в таблице."""

    sku: str = Field(max_length=50)
    name: str = Field(max_length=200)
    category_id: int
    unit: str = Field(default="pcs", max_length=20)
    min_stock: int = Field(default=0, ge=0)
    price: Decimal = Field(ge=0)
    is_active: bool = True


class ProductUpdate(BaseModel):
    """
    Частичное обновление PATCH: ``None`` означает «поле не передали — не трогать».
    Поле ``sku`` сюда сознательно **не** включено: смена SKU редка и ломает историю; при необходимости добавьте отдельный сценарий.
    """

    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, max_length=200)
    category_id: int | None = None
    unit: str | None = Field(default=None, max_length=20)
    min_stock: int | None = Field(default=None, ge=0)
    price: Decimal | None = Field(default=None, ge=0)
    is_active: bool | None = None


class ProductResponse(BaseModel):
    """Выдача клиенту включая ``id`` из БД."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    sku: str
    name: str
    category_id: int
    unit: str
    min_stock: int
    price: Decimal
    is_active: bool
