"""
Перечисления домена, сохраняемые в PostgreSQL как ``ENUM``-типы (нативные для БД).

Значения **строковые** (`StrEnum`), чтобы они совпадали с литералами SQL и Swagger.
"""
from enum import StrEnum


class UserRole(StrEnum):
    """Роль пользователя в системе (гранулярность прав в API)."""

    admin = "admin"
    manager = "manager"
    viewer = "viewer"


class PurchaseOrderStatus(StrEnum):
    """Жизненный цикл заказа поставщику (приёмка товара на склад)."""

    draft = "draft"
    sent = "sent"
    received = "received"
    cancelled = "cancelled"


class ShipmentStatus(StrEnum):
    """Жизненный цикл исходящей отгрузки со склада."""

    draft = "draft"
    confirmed = "confirmed"
    shipped = "shipped"
    cancelled = "cancelled"
