"""
Сборка приложения: FastAPI, исключения, Dishka, роутеры.

Источник схемы БД — декларативные ORM-модели в ``app/models/``; синхронизация с PostgreSQL
через Alembic (см. README: ``poetry run alembic revision --autogenerate`` / ``poetry run alembic upgrade head``).
"""
from dishka.integrations.fastapi import setup_dishka
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.api.routers import api_router
from app.core.config import get_settings
from app.core.container import create_app_container
from app.core.exceptions import NotFoundException
from app.core.lifespan import lifespan_factory


def register_exception_handlers(application: FastAPI) -> None:
    @application.exception_handler(NotFoundException)
    async def not_found_handler(_request: Request, _exc: NotFoundException) -> JSONResponse:
        return JSONResponse(status_code=404, content={"detail": "Not found"})


def create_app() -> FastAPI:
    dishka_container = create_app_container()
    application = FastAPI(
        title="WMS API",
        lifespan=lifespan_factory(dishka_container),
    )
    register_exception_handlers(application)
    setup_dishka(container=dishka_container, app=application)
    application.include_router(api_router)

    raw = (get_settings().cors_allow_origins or "").strip()
    if raw:
        origins = [o.strip() for o in raw.split(",") if o.strip()]
        application.add_middleware(
            CORSMiddleware,
            allow_origins=origins,
            allow_credentials=True,
            allow_methods=["*"],
            allow_headers=["*"],
        )
    return application
