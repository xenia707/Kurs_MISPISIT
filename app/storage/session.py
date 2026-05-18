"""
Создание **async**-движка SQLAlchemy и фабрики сессий.

- ``AsyncEngine`` — общий пул соединений к PostgreSQL (драйвер **asyncpg** из DSN
  ``postgresql+asyncpg``).
- ``async_sessionmaker`` — при вызове ``()`` открывает новую ``AsyncSession``
  (= контекст работы с БД: SELECT/INSERT/UPDATE в рамках транзакции).

Параметры фабрики:
- ``autoflush=False`` — не отправлять ``UPDATE`` в БД неявно перед каждым SELECT;
  проще контролировать момент записи через ``flush()`` / ``commit()``.
- ``expire_on_commit=False`` — после ``commit()`` объекты ORM не «забывают» атрибуты
  в текущей сессии (удобнее в API-ответах в том же запросе).
"""
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import Settings


def create_engine(settings: Settings) -> AsyncEngine:
    """Глобальный движок на приложение; URL берётся из ``Settings.database_url``."""
    return create_async_engine(
        settings.database_url,
        echo=settings.debug,
        pool_pre_ping=True,  # перед взятием соединения из пула проверить, что оно живое
    )


def create_session_maker(engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    """Фабрика сессий, привязанная к уже созданному ``engine``."""
    return async_sessionmaker(engine, autoflush=False, expire_on_commit=False)
