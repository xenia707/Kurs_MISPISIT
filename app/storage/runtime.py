"""
Глобальный **async** engine и фабрика сессий после ``configure_orm()`` из ``lifespan``.

Нужен, чтобы один и тот же пул использовали:
- ``Depends(get_db)`` в роутерах;
- Dishka ``InfrastructureProvider.session_factory`` для остальных эндпоинтов.
"""
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

_engine: AsyncEngine | None = None
_session_maker: async_sessionmaker[AsyncSession] | None = None


def configure_orm(
    engine: AsyncEngine, session_maker: async_sessionmaker[AsyncSession]
) -> None:
    global _engine, _session_maker
    _engine = engine
    _session_maker = session_maker


def get_engine() -> AsyncEngine:
    assert _engine is not None, "ORM не инициализирован (lifespan не вызвал configure_orm)"
    return _engine


def get_session_maker() -> async_sessionmaker[AsyncSession]:
    assert _session_maker is not None, "ORM не инициализирован (lifespan не вызвал configure_orm)"
    return _session_maker


async def dispose_orm() -> None:
    global _engine, _session_maker
    if _engine is not None:
        await _engine.dispose()
    _engine = None
    _session_maker = None
