"""
Жизненный цикл приложения: старт/остановка инфраструктуры (ORM, Redis rate-limit, Dishka).

Подключается к ``FastAPI(..., lifespan=...)`` через ``lifespan_factory``.
"""
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from dishka import AsyncContainer
from fastapi import FastAPI

from app.core.bootstrap_admin import apply_bootstrap_admin
from app.core.config import get_settings
from app.storage.runtime import configure_orm, dispose_orm
from app.storage.session import create_engine
from app.storage.session import create_session_maker


def lifespan_factory(dishka_container: AsyncContainer):
    @asynccontextmanager
    async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
        settings = get_settings()
        engine = create_engine(settings)
        session_maker = create_session_maker(engine)
        configure_orm(engine, session_maker)
        await apply_bootstrap_admin(settings)

        redis_client = None
        if settings.redis_url:
            import redis.asyncio as redis
            from fastapi_limiter import FastAPILimiter

            redis_client = redis.from_url(
                settings.redis_url,
                encoding="utf-8",
                decode_responses=True,
            )
            await FastAPILimiter.init(redis_client)

        yield

        if redis_client is not None:
            from fastapi_limiter import FastAPILimiter

            await FastAPILimiter.close()
            await redis_client.close()

        await dishka_container.close()
        await dispose_orm()

    return lifespan
