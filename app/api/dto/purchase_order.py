"""
DTO заказа поставщику и приёмки по строкам.

Смысл чисел:
  - ``quantity`` в строке заказа — сколько **планируем** получить (заказ поставщику).
  - ``received_quantity`` — сколько **фактически уже принято** на склад (накопительное, не «за сегодня»).
  - В теле приёмки клиент передаёт **новое** значение ``received_quantity`` по строке целиком — сервис вычисляет дельту к складу.
"""

from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import PurchaseOrderStatus


class PurchaseItemNestedCreate(BaseModel):
    """Одна позиция состава заказа при создании (без PK — строки ещё нет в БД)."""

    product_id: int
    quantity: int = Field(gt=0, description="Заказанное количество к поставке (>0).")
    unit_price: Decimal = Field(ge=0, description="Цена за единицу в валюте, зашитой в проекте (поле NUMERIC).")


class PurchaseOrderCreate(BaseModel):
    """Шапка + список позиций минимум одна; склад и поставщик — внешние ключи."""

    supplier_id: int
    warehouse_id: int
    items: list[PurchaseItemNestedCreate] = Field(min_length=1)


class PurchaseOrderUpdate(BaseModel):
    """Обычно меняют только ``status`` (например перевод в ``cancelled``)."""

    model_config = ConfigDict(extra="forbid")

    status: PurchaseOrderStatus | None = None


class PurchaseItemResponse(BaseModel):
    """Зеркало строки ORM ``PurchaseItem`` для ответа клиенту."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    purchase_order_id: int
    product_id: int
    quantity: int
    received_quantity: int
    unit_price: Decimal


class PurchaseOrderResponse(BaseModel):
    """Шапка заказа без eager-загрузки строк (список всех заказов и краткие ответы)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    supplier_id: int
    warehouse_id: int
    created_by: int | None
    status: PurchaseOrderStatus
    received_at: datetime | None
    ordered_units: int = Field(0, ge=0, description="Σ quantity по строкам заказа.")
    received_units: int = Field(0, ge=0, description="Σ received_quantity по строкам.")


class PurchaseOrderDetailResponse(PurchaseOrderResponse):
    """Шапка вместе с упорядоченным списком позиций — то, что отдаёт ``GET /purchase-orders/{id}``."""

    items: list[PurchaseItemResponse]


class ReceiveItemPayload(BaseModel):
    """
    Указание нового **абсолютного** ``received_quantity`` для существующей строки ``purchase_item_id``.

    Нельзя опустить ниже уже записанного значения (инвариант в ``PurchaseOrderService.receive``).
    """

    purchase_item_id: int
    received_quantity: int = Field(ge=0, description="Накопленное принятое количество по этой строке.")


class ReceivePurchaseRequest(BaseModel):
    """За один HTTP-запрос можно обновить несколько строк одного заказа."""

    items: list[ReceiveItemPayload] = Field(min_length=1)
