"""
Сборка **корневого** ``APIRouter`` префикса ``/api``.

Каждый модуль ниже содержит ``router = APIRouter(...)`` только со **своими** путями (относительно этого префикса).
Подключение:

  ``GET /api/health``               ← модуль ``health``, путь роутера ``/health``
  ``POST /api/auth/login``          ← ``auth.router`` mount на ``prefix="/auth"``
  ``GET /api/products/low-stock``   ← статический сегмент **до** ``/{product_id}`` важен для FastAPI!

Почему здесь только ``include_router``:
  - сохранение **единой** точки, где навешиваются теги OpenAPI и вложенные префиксы;
  - сами обработчики остаются в тематических файлах без знания глобального ``/api``.

Авторизация и лимиты **не** прописываются тут централизованно — у каждого роутера свои ``dependencies``
(исключение: ``auth`` и ``health`` работают без JWT).
"""

from fastapi import APIRouter

from . import (
    auth,
    categories,
    health,
    products,
    purchase_orders,
    reports,
    shipments,
    stock,
    suppliers,
    users,
    warehouses,
)

api_router = APIRouter(prefix="/api")

api_router.include_router(health.router, tags=["health"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(users.router, prefix="/users", tags=["users"])
api_router.include_router(products.router, prefix="/products", tags=["products"])
api_router.include_router(categories.router, prefix="/categories", tags=["categories"])
api_router.include_router(suppliers.router, prefix="/suppliers", tags=["suppliers"])
api_router.include_router(warehouses.router, prefix="/warehouses", tags=["warehouses"])
api_router.include_router(stock.router, prefix="/stock", tags=["stock"])
api_router.include_router(purchase_orders.router, prefix="/purchase-orders", tags=["purchase-orders"])
api_router.include_router(shipments.router, prefix="/shipments", tags=["shipments"])
api_router.include_router(reports.router, prefix="/reports", tags=["reports"])

__all__ = ["api_router"]
