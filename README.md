# Xenia — WMS backend (FastAPI)

Сборка через **Poetry**, DI через **Dishka**, ORM — **SQLAlchemy 2 (async/asyncpg)**.

**Полный пайплайн приложения** (запуск, HTTP, слои, миграции, Docker): [docs/PIPELINE.md](docs/PIPELINE.md).

## Быстрый старт (локально)

1. `.env.example` скопировать в `.env`, при необходимости поправить `DATABASE_URL`.
2. Поднять PostgreSQL (`docker compose up db` достаточно для БД).
3. Применить миграции: `poetry run alembic upgrade head` (см. блок «Схема БД и миграции» ниже).
4. API: `poetry run uvicorn app.main:app --reload` (при ошибках импорта `app` — `PYTHONPATH=.` перед командой.)

Swagger: `/docs`.

## Схема БД и миграции (Alembic)

- **ORM-модели** в `app/models/*` (на базе `app.core.orm_base.Base`) — **источник схемы** таблиц в PostgreSQL.
- **Новые миграции** генерируются из ORM после правок моделей (БД должна быть доступна по `DATABASE_URL` для сравнения; в `alembic/env.py` DSN переводится в синхронный `psycopg2`):

  ```bash
  poetry run alembic revision --autogenerate -m "кратко что изменилось"
  ```

  Обязательно просмотрите и при необходимости отредактируйте файл в `alembic/versions/` (ENUM в PostgreSQL, триггеры, переименования и т.д.).

- **Применение** миграций к текущей БД:

  ```bash
  poetry run alembic upgrade head
  ```

## Слои приложения

- **`app/models/`** — ORM (источник схемы БД), без Pydantic.
- **`app/api/dto/`** — Pydantic DTO на сущность (запрос/ответ, OpenAPI).
- **`app/api/services/`** — бизнес-логика: оркестрация репозиториев + DTO, **без** FastAPI (в т.ч. `HealthService` для Dishka).
- **`app/api/routers/`** — модули маршрутов; общий префикс — `/api`.
- **Rate limit**: при **`REDIS_URL`** подключён **fastapi-limiter** + Redis (`docker-compose` поднимает `redis`). Без переменной — лимита нет (удобно для локальной отладки).

Фоновые задачи см. **`app/worker/README.md`** (Taskiq / ARQ и др., без самописных циклов).

## Docker

`docker compose up --build` — `db`, `redis`, `backend`. При старте образа **`backend`** автоматически выполняется `alembic upgrade head`, затем uvicorn.

Вручную применить только миграции (без пересборки):  
`docker compose run --rm backend sh -lc "alembic upgrade head"`  
(внутри образа уже `WORKDIR /app`, `PYTHONPATH=/app`.)
