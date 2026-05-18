"""
Регистр доменных ORM-сущностей (по классу на таблицу) — **источник правды для схемы БД**.

Общий базовый класс: ``from app.core.orm_base import Base``; ``Base.metadata`` использует Alembic.

Новые миграции из актуальных моделей (при поднятой БД и настроенном ``DATABASE_URL``)::

    poetry run alembic revision --autogenerate -m "кратко что изменилось"
    poetry run alembic upgrade head

Перед ``--autogenerate`` проверьте ``alembic/env.py`` импорт всех моделей (через ``import app.models``).
"""
from app.models.enums import PurchaseOrderStatus, ShipmentStatus, UserRole
from app.models.product import Product
from app.models.product_category import ProductCategory
from app.models.purchase_item import PurchaseItem
from app.models.purchase_order import PurchaseOrder
from app.models.shipment import Shipment
from app.models.shipment_item import ShipmentItem
from app.models.stock import Stock
from app.models.stock_log import StockLog
from app.models.supplier import Supplier
from app.models.user import User
from app.models.warehouse import Warehouse

__all__ = [
    "PurchaseOrderStatus",
    "ShipmentStatus",
    "UserRole",
    "Product",
    "ProductCategory",
    "PurchaseItem",
    "PurchaseOrder",
    "Shipment",
    "ShipmentItem",
    "Stock",
    "StockLog",
    "Supplier",
    "User",
    "Warehouse",
]
