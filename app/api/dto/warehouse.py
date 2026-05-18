"""Справочник складов; связь остатков — через таблицу ``stock``.warehouse_id."""

from pydantic import BaseModel, ConfigDict


class WarehouseCreate(BaseModel):
    name: str
    address: str | None = None
    city: str | None = None
    capacity: int | None = None


class WarehouseUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = None
    address: str | None = None
    city: str | None = None
    capacity: int | None = None


class WarehouseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    address: str | None
    city: str | None
    capacity: int | None
