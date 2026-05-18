"""
DTO исходящей отгрузки.

Статусы см. ``ShipmentStatus``: ``shipped`` нельзя отправить через PATCH — только отдельным сценарием,
который списывает ``stock`` (см. докстринг сервиса отгрузки).
"""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import ShipmentStatus


class ShipmentItemNestedCreate(BaseModel):
    """Строка отгрузки при создании документа."""

    product_id: int
    quantity: int = Field(gt=0)


class ShipmentCreate(BaseModel):
    """Черновик: склад-источник и получатель текстом (без отдельной сущности контрагента)."""

    warehouse_id: int
    recipient: str = Field(max_length=200)
    planned_shipment_at: datetime
    items: list[ShipmentItemNestedCreate] = Field(min_length=1)


class ShipmentUpdate(BaseModel):
    """
    Получатель и план отгрузки — пока статус ``draft`` или ``confirmed`` (до списания).

    Статус: ``confirmed`` только из ``draft``; ``cancelled`` — из ``draft`` или ``confirmed``.
    ``shipped`` запрещён (ошибка ``use_ship_endpoint``).
    """

    model_config = ConfigDict(extra="forbid")

    recipient: str | None = Field(default=None, max_length=200)
    status: ShipmentStatus | None = None
    planned_shipment_at: datetime | None = None


class ShipmentItemResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    shipment_id: int
    product_id: int
    quantity: int


class ShipmentResponse(BaseModel):
    """Шапка отгрузки без строк."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    warehouse_id: int
    created_by: int | None
    recipient: str
    status: ShipmentStatus
    shipped_at: datetime | None
    planned_shipment_at: datetime | None


class ShipmentDetailResponse(ShipmentResponse):
    """Детальный ответ после ``GET`` или создания — со списком строк."""

    items: list[ShipmentItemResponse]
