"""Контрагент-поставщик; на заказы ссылается ``purchase_orders.supplier_id``.

Поля **category_ids** / **service_cities** маппятся на JSON-колонки ``supplied_category_ids`` и
``service_cities`` в БД (без отдельных связующих таблиц).
"""

from pydantic import BaseModel, ConfigDict, Field


class SupplierCreate(BaseModel):
    name: str = Field(max_length=200)
    contact_name: str | None = Field(default=None, max_length=100)
    email: str | None = Field(default=None, max_length=100)
    phone: str | None = Field(default=None, max_length=20)
    address: str | None = None
    is_active: bool = True
    category_ids: list[int] = Field(default_factory=list)
    service_cities: list[str] = Field(default_factory=list)


class SupplierUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, max_length=200)
    contact_name: str | None = None
    email: str | None = Field(default=None, max_length=100)
    phone: str | None = Field(default=None, max_length=20)
    address: str | None = None
    is_active: bool | None = None
    category_ids: list[int] | None = None
    service_cities: list[str] | None = None


class SupplierResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    contact_name: str | None
    email: str | None
    phone: str | None
    address: str | None
    is_active: bool
    category_ids: list[int] = Field(default_factory=list)
    service_cities: list[str] = Field(default_factory=list)
