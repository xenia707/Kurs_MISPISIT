"""
Зависимости FastAPI: фабрики для ``Depends()``.

Что здесь происходит
--------------------
Файл **связывает** три вещи, которые роутеры сами по себе не должны собирать руками:

1. ``AsyncSession`` — одна сессия и одна транзакция на HTTP-запрос (``get_db``).
2. **Сервисы** — собираются с той же сессией и stateless-репозиториями (см. ``get_*_service``).
3. **Политики доступа** — кто имеет право звать мутацию: ``require_reader`` / ``require_writer`` / ``require_admin``.

Границы ответственности
------------------------
- **Не** здесь: SQL, бизнес-правила складов и закупок — они в ``app/api/services``.
- Здесь: извлечь JWT, загрузить ``User``, при необходимости запретить 403; вернуть готовый ``ProductService``.

Про JWT
-------
Общий инстанс ``HTTPBearer(auto_error=False)``: при отсутствии заголовка отвечаем **401**, а не
403 (как у ``HTTPBearer()`` по умолчанию в Starlette). Нужен ``Authorization: Bearer <token>``; токен выдаёт
``AuthService.login_by_username``; в payload зашифрован ``sub`` — строка с числовым ``user.id``.
``decode_access_token`` проверяет подпись и срок действия — без обращения к БД.

Про общий ``StockService`` для нескольких сценариев
---------------------------------------------------
``PurchaseOrderService`` и ``ShipmentService`` должны менять те же строки ``stock``, что видит интерфейс.
Поэтому ``_stock_service(session)`` строится на **одной** переданной сессии запроса, чтобы приёмка и отгрузка
участвовали в **одной** транзакции с роутером.
"""
from collections.abc import AsyncIterator
from typing import Annotated, TypeAlias

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.services.auth_service import AuthService
from app.api.services.category_service import CategoryService
from app.api.services.product_service import ProductService
from app.api.services.purchase_order_service import PurchaseOrderService
from app.api.services.report_service import ReportService
from app.api.services.shipment_service import ShipmentService
from app.api.services.stock_service import StockService
from app.api.services.supplier_service import SupplierService
from app.api.services.user_service import UserService
from app.api.services.warehouse_service import WarehouseService
from app.core.config import get_settings
from app.core.security import decode_access_token
from app.models.enums import UserRole
from app.models.user import User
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

# Один инстанс на приложение: OpenAPI и кэш зависимостей; auto_error=False → 401 вместо 403 без заголовка.
http_bearer_scheme = HTTPBearer(auto_error=False)


async def get_db() -> AsyncIterator[AsyncSession]:
    """
    Единица работы запроса: ``async with session_maker()`` + ``yield``.

    После успешного выполнения хендлера выполняется ``commit()``; при любом необработанном
    исключении — ``rollback()``. Поэтому вызовы репозиториев до исключения не «зафиксируются»
    частично.
    """
    session_maker = get_session_maker()
    async with session_maker() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise


def rate_limit_dependencies() -> list:
    """
    Если в настройках задан ``redis_url``, подмешивает ``RateLimiter`` в список dependencies роутера.

    Ограничение грубое: N запросов с одного клиента за окно времени; защита от простого brute-force
    или злоупотребления без отдельного API-gateway.
    """
    if not get_settings().redis_url:
        return []
    from fastapi_limiter.depends import RateLimiter

    return [Depends(RateLimiter(times=120, seconds=60))]


# --- Stateless репозитории ---
def get_user_repository() -> UserRepository:
    return UserRepository()


def get_product_repository() -> ProductRepository:
    return ProductRepository()


async def get_current_user(
    session: Annotated[AsyncSession, Depends(get_db)],
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(http_bearer_scheme)
    ],
) -> User:
    """
    Цепочка: Bearer-токен → ``decode_access_token`` → PK пользователя → ``UserRepository.get_by_id``.

    Неактивный пользователь (``is_active=False``) получает 401 же, как и неверный токен — чтобы
    не раскрывать факт существования учётки.
    """
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Not authenticated",
            headers={"WWW-Authenticate": "Bearer"},
        )
    sub = decode_access_token(credentials.credentials)
    if sub is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
        )
    try:
        user_id = int(sub)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid token subject",
        ) from None

    repo = UserRepository()
    user = await repo.get_by_id(session, user_id, raise_if_not_found=False)
    if user is None or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User inactive or unknown",
        )
    return user


def require_reader(user: Annotated[User, Depends(get_current_user)]) -> User:
    """
    Заглушка-идентичность над ``get_current_user``: явная семантика «эндпоинт доступен любой роли,
    включая viewer», если подключить именно ``require_reader`` в коде документации.
    """
    return user


def require_writer(user: Annotated[User, Depends(get_current_user)]) -> User:
    """
    Мутирующие операции (POST/PATCH в справочниках, складской сценарий): только ``admin`` и ``manager``.

    ``viewer`` получает HTTP 403.

    Это **не** относится к отчётам ``/api/reports/*`` — там только чтение; см. :mod:`app.domain.wms_governance`.
    """
    if user.role not in (UserRole.admin, UserRole.manager):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Write forbidden for this role",
        )
    return user


def require_admin(user: Annotated[User, Depends(get_current_user)]) -> User:
    """Строго роль ``admin`` (например, список всех пользователей)."""
    if user.role != UserRole.admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin role required",
        )
    return user


CurrentUser: TypeAlias = Annotated[User, Depends(require_reader)]
WriteUser: TypeAlias = Annotated[User, Depends(require_writer)]
AdminUser: TypeAlias = Annotated[User, Depends(require_admin)]


async def get_auth_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> AuthService:
    return AuthService(session=session, users=UserRepository())


async def get_product_service(
    session: Annotated[AsyncSession, Depends(get_db)],
    repo: Annotated[ProductRepository, Depends(get_product_repository)],
) -> ProductService:
    return ProductService(session=session, product_repo=repo)


async def get_user_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> UserService:
    return UserService(session=session, users=UserRepository())


async def get_supplier_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> SupplierService:
    return SupplierService(session=session, repo=SupplierRepository())


async def get_warehouse_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> WarehouseService:
    return WarehouseService(session=session, repo=WarehouseRepository())


async def get_category_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> CategoryService:
    return CategoryService(session=session, repo=ProductCategoryRepository())


def _stock_service(session: AsyncSession) -> StockService:
    """
    Фабрика одного экземпляра ``StockService`` на ту же ``session``, что и у вызывающего сервиса.

    Важно не создавать отдельный ``get_db`` для склада — иначе пропадает общая транзакция с закупкой/отгрузкой.
    """
    return StockService(
        session=session,
        stock_repo=StockRepository(),
        warehouses=WarehouseRepository(),
    )


async def get_stock_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> StockService:
    return _stock_service(session)


async def get_purchase_order_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> PurchaseOrderService:
    return PurchaseOrderService(
        session=session,
        orders=PurchaseOrderRepository(),
        items=PurchaseItemRepository(),
        suppliers=SupplierRepository(),
        warehouses=WarehouseRepository(),
        products=ProductRepository(),
        stock=_stock_service(session),
    )


async def get_shipment_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> ShipmentService:
    return ShipmentService(
        session=session,
        shipments=ShipmentRepository(),
        items=ShipmentItemRepository(),
        warehouses=WarehouseRepository(),
        products=ProductRepository(),
        stock=_stock_service(session),
    )


async def get_report_service(
    session: Annotated[AsyncSession, Depends(get_db)],
) -> ReportService:
    return ReportService(session=session)


def value_error_http_status(msg: str) -> int:
    """
    Сервисы сигнализируют о «ожидаемых» ошибках через ``ValueError`` со стабильной строкой ``msg``.

    Роутер превращает их в код HTTP; здесь централизовано, какая строка → какой статус,
    чтобы не дублировать ``if detail == ...`` в каждой функции FastAPI.
    """
    if msg in {
        "username_taken",
        "email_taken",
        "category_name_exists",
        "already_shipped",
        "order_cancelled",
        "cancelled_shipment",
        "cannot_ship_in_current_status",
        "order_immutable_after_receive",
        "cannot_cancel_after_receipt",
        "cannot_cancel_shipment_status",
    }:
        return status.HTTP_409_CONFLICT
    if msg in {"invalid_credentials"}:
        return status.HTTP_401_UNAUTHORIZED
    if msg in {"inactive"}:
        return status.HTTP_403_FORBIDDEN
    if msg in {"insufficient_stock"}:
        return status.HTTP_409_CONFLICT
    return status.HTTP_400_BAD_REQUEST


def http_exc_from_value_error(exc: ValueError) -> HTTPException:
    """Обёртка для единообразного ``raise ... from exc`` в except-блоках роутера."""
    msg = str(exc)
    return HTTPException(status_code=value_error_http_status(msg), detail=msg)
