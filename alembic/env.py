"""
Конфигурация **Alembic**: применение/откат миграций к схеме PostgreSQL.

Важно про два драйвера:
- приложение в runtime использует **async** DSN: ``postgresql+asyncpg``;
- Alembic здесь переводит URL в ``postgresql+psycopg2`` — синхронный драйвер, с которым
  ``alembic upgrade`` выполняется в обычном ``create_engine()`` без asyncio.

``target_metadata`` — ``Base.metadata``, где ``Base`` из ``app.core.orm_base``.
Импорт ``app.models`` подгружает все классы-сущности и регистрирует таблицы на этом ``Base``.

**Эволюция схемы:** ORM в ``app/models/`` — источник правды. Обычный цикл::

    PYTHONPATH=. poetry run alembic revision --autogenerate -m "описание"
    PYTHONPATH=. poetry run alembic upgrade head

После ``--autogenerate`` просмотреть и поправить файл в ``alembic/versions/`` (ENUM, триггеры, rename).
"""
from logging.config import fileConfig

from alembic import context
from sqlalchemy import create_engine, pool

from app.core.config import get_settings
from app.core.orm_base import Base
import app.models  # noqa: F401 — side-effect: загрузить все модели на metadata

config = context.config

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def _sync_database_url() -> str:
    """Строка для миграций: asyncpg заменён на psycopg2 (синхронный клиент PostgreSQL)."""
    url = get_settings().database_url.replace("postgresql+asyncpg://", "postgresql+psycopg2://", 1)
    return url


def run_migrations_offline() -> None:
    """
    Генерация SQL без реального подключения к БД (редко нужно;
    включается флагами Alembic ``--sql``).
    """
    url = _sync_database_url()
    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        compare_type=True,
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Обычный режим ``alembic upgrade``: есть реальное соединение и транзакция миграции."""
    connectable = create_engine(_sync_database_url(), poolclass=pool.NullPool)

    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
        )

        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
