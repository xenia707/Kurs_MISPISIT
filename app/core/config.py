"""
Настройки приложения из окружения.

Pydantic Settings по умолчанию читает **заглавные** имена переменных окружения и
сопоставляет их с полями модели (``DATABASE_URL`` → ``database_url``).

Файл ``.env`` (если есть) подхватывается автоматически — удобно для локальной разработки.
"""
from functools import lru_cache

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.models.enums import UserRole


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    # Включает подробный SQL-лог в консоль на уровне SQLAlchemy (через ``create_engine``).
    debug: bool = False

    # Строка подключения **асинхронного** драйвера: ``postgresql+asyncpg://...``
    # Используется runtime-приложением (FastAPI + SQLAlchemy async).
    database_url: str = "postgresql+asyncpg://wms:wms@localhost:5432/wms"

    # Параметры JWT (для будущей авторизации): секрет подписи, алгоритм, TTL access-токена.
    jwt_secret_key: str = "change-me-use-long-random-string"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60

    # Опционально: ``redis://redis:6379/0`` в Docker для distributed rate-limit (``fastapi-limiter``).
    redis_url: str | None = None

    # Список origin через запятую для браузерного фронта (CORS), например ``http://localhost:5173``.
    # Пусто — middleware CORS не подключается (удобно, если API дергается через прокси Vite).
    cors_allow_origins: str = ""

    # Dev: при старте создать/обновить администратора (см. ``bootstrap_admin``).
    # Если пользователя с таким username ещё нет — нужен и пароль, иначе только предупреждение в лог.
    wms_bootstrap_admin_username: str | None = None
    wms_bootstrap_admin_password: str | None = None
    # Если не задан — для новой учётки: ``{username}@example.com`` (валидно для Pydantic ``EmailStr``).
    wms_bootstrap_admin_email: str | None = None

    # Роль новой учётки после ``POST /api/auth/register`` (по умолчанию ``viewer`` — только чтение).
    # См. ``app.domain.wms_governance``: роль не задаёт «ручную статистику», а только право мутаций;
    # для локальной разработки можно выставить ``manager``, чтобы тестировать CRUD без bootstrap-логина.
    wms_register_default_role: UserRole = UserRole.viewer

    @field_validator("wms_register_default_role", mode="before")
    @classmethod
    def _coerce_register_role(cls, v: object) -> object:
        if isinstance(v, str):
            s = v.strip().lower()
            if s in ("admin", "manager", "viewer"):
                return s
        return v

    @field_validator("wms_register_default_role")
    @classmethod
    def _register_role_not_admin(cls, v: UserRole) -> UserRole:
        if v == UserRole.admin:
            raise ValueError(
                "WMS_REGISTER_DEFAULT_ROLE=admin is not supported; use WMS_BOOTSTRAP_ADMIN_* for an admin user.",
            )
        return v


@lru_cache
def get_settings() -> Settings:
    """Один экземпляр настроек на процесс (кэш lru_cache)."""
    return Settings()
