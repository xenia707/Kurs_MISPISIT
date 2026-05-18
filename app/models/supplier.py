from typing import Any

from sqlalchemy import Boolean, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.orm_base import Base


class Supplier(Base):
    """
    Внешний контрагент (таблица ``suppliers``).

    **service_cities** — JSON-массив строк (города доставки); если непустой, закупка на склад
    допускается только при совпадении ``warehouses.city``.

    **supplied_category_ids** — JSON-массив id из ``product_categories``; если непустой, закупка
    только товаров с ``product.category_id`` из этого списка. Пустой список — без ограничения.
    """

    name: Mapped[str] = mapped_column(String(200))
    contact_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    email: Mapped[str | None] = mapped_column(String(100), nullable=True)
    phone: Mapped[str | None] = mapped_column(String(20), nullable=True)
    address: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, server_default="true")
    service_cities: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)
    supplied_category_ids: Mapped[list[Any]] = mapped_column(JSON, nullable=False, default=list)
