"""
Репозитории: «тонкие» обёртки над ``BaseRepository[Model]``.

Сервисы получают конкретный репозиторий из Dishka (``Scope.APP``) и передают в методы
текущую ``AsyncSession`` запроса — так данные всегда идут в одну транзакцию.
"""
from app.repositories.base_repository import BaseRepository
from app.repositories.product_category_repository import ProductCategoryRepository
from app.repositories.product_repository import ProductRepository
from app.repositories.purchase_item_repository import PurchaseItemRepository
from app.repositories.purchase_order_repository import PurchaseOrderRepository
from app.repositories.shipment_item_repository import ShipmentItemRepository
from app.repositories.shipment_repository import ShipmentRepository
from app.repositories.stock_repository import StockRepository
from app.repositories.supplier_repository import SupplierRepository
from app.repositories.user_repository import UserRepository
from app.repositories.warehouse_repository import WarehouseRepository

__all__ = [
    "BaseRepository",
    "ProductCategoryRepository",
    "ProductRepository",
    "PurchaseItemRepository",
    "PurchaseOrderRepository",
    "ShipmentItemRepository",
    "ShipmentRepository",
    "StockRepository",
    "SupplierRepository",
    "UserRepository",
    "WarehouseRepository",
]
