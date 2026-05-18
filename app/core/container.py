"""
Провайдеры **Dishka** — здесь задаётся *кто*, *в какой области жизни* и *с какими
зависимостями* создаётся.

Скоупы (важно для понимания данных):
- **APP** — живёт пока живёт приложение (один объект на процесс): настройки, пул соединений
  к БД, «пустые» репозитории (они только хранят ссылку на класс модели).
- **REQUEST** — живёт ровно один HTTP-запрос (единица работы в интеграции Dishka+Starlette):
  одна ``AsyncSession`` = одна транзакция на запрос для типичных CRUD-сценариев.

Цепочка для ``HealthService``: FastAPI создаёт ``db_session`` (REQUEST),
затем собирается ``HealthService(session=...)``, в роутере вызывается ``check()`` .

Репозитории в **APP**, потому что они **без состояния** (stateless): в методы каждый раз
передаётся одна и та же ``AsyncSession`` текущего запроса явным аргументом.

Один пул с ``Depends(get_db)``: фабрика сессий из ``app.storage.runtime`` (инициализация в ``lifespan``).
"""
from collections.abc import AsyncIterator

from dishka import Provider, Scope, make_async_container, provide
from dishka.integrations.fastapi import FastapiProvider
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.api.services.health_service import HealthService
from app.core.config import Settings, get_settings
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
from app.storage.runtime import get_session_maker


class InfrastructureProvider(Provider):
    """Низкоуровневая инфраструктура: конфиг, фабрика сессий (engine — в ``app.storage.runtime``)."""

    @provide(scope=Scope.APP)
    def settings(self) -> Settings:
        return get_settings()

    @provide(scope=Scope.APP)
    def session_factory(self) -> async_sessionmaker[AsyncSession]:
        return get_session_maker()

    @provide(scope=Scope.REQUEST)
    async def db_session(
        self, session_factory: async_sessionmaker[AsyncSession]
    ) -> AsyncIterator[AsyncSession]:
        async with session_factory() as session:
            try:
                yield session
                await session.commit()
            except Exception:
                await session.rollback()
                raise


class RepositoriesProvider(Provider):
    """Доступ к таблицам БД через ``BaseRepository``."""

    @provide(scope=Scope.APP)
    def user_repository(self) -> UserRepository:
        return UserRepository()

    @provide(scope=Scope.APP)
    def supplier_repository(self) -> SupplierRepository:
        return SupplierRepository()

    @provide(scope=Scope.APP)
    def warehouse_repository(self) -> WarehouseRepository:
        return WarehouseRepository()

    @provide(scope=Scope.APP)
    def product_category_repository(self) -> ProductCategoryRepository:
        return ProductCategoryRepository()

    @provide(scope=Scope.APP)
    def product_repository(self) -> ProductRepository:
        return ProductRepository()

    @provide(scope=Scope.APP)
    def stock_repository(self) -> StockRepository:
        return StockRepository()

    @provide(scope=Scope.APP)
    def purchase_order_repository(self) -> PurchaseOrderRepository:
        return PurchaseOrderRepository()

    @provide(scope=Scope.APP)
    def purchase_item_repository(self) -> PurchaseItemRepository:
        return PurchaseItemRepository()

    @provide(scope=Scope.APP)
    def shipment_repository(self) -> ShipmentRepository:
        return ShipmentRepository()

    @provide(scope=Scope.APP)
    def shipment_item_repository(self) -> ShipmentItemRepository:
        return ShipmentItemRepository()


class ServicesProvider(Provider):
    """Прикладная логика (сценарии), которые вызываются из роутеров через Dishka."""

    @provide(scope=Scope.REQUEST)
    def health_service(self, db_session: AsyncSession) -> HealthService:
        return HealthService(session=db_session)


def create_app_container():
    return make_async_container(
        InfrastructureProvider(),
        RepositoriesProvider(),
        ServicesProvider(),
        FastapiProvider(),
    )
