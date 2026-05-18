# Полный пайплайн приложения Xenia WMS

Документ описывает сквозной поток данных и жизненный цикл от строки запуска до ответа клиенту и развёртывания схемы БД.

---

## 1. Стек и роли компонентов

| Компонент | Роль |
|-----------|------|
| **Poetry** | зависимости и виртуальное окружение |
| **FastAPI / Starlette** | HTTP ASGI-приложение |
| **Dishka** | DI для части эндпоинтов (`AsyncSession` на запрос, репозитории APP-scope, пример — health) |
| **SQLAlchemy 2 async + asyncpg** | ORM и доступ к PostgreSQL в runtime |
| **Alembic + psycopg2** | миграции схемы (sync-драйвер из `DATABASE_URL`) |
| **Redis + fastapi-limiter** | распределённый rate limit (если задан `REDIS_URL`) |
| **Pydantic** | DTO в `app/api/dto/` |

---

## 2. Запуск процесса до первого запроса

```
uvicorn app.main:app  →  app.main: импорт app из create_app()
                             → app.core.factory.create_app()
```

Последовательность в `create_app()`:

1. `create_app_container()` — сборка Dishka AsyncContainer (провайдеры конфигурации, репозитории, сервисы типа Health).
2. Конструктор `FastAPI(title=..., lifespan=lifespan_factory(container))`.
3. Регистрация обработчиков исключений (`NotFoundException` → JSON 404).
4. `setup_dishka(container, app)` — middleware Dishka связывает каждый HTTP-запрос с REQUEST-scope.
5. `include_router(api_router)` — маршруты префикса `/api` (см. `app.api.routers`).

При **старте** приложения (до приёма трафика) выполняется **lifespan** из `app.core.lifespan`:

```mermaid
sequenceDiagram
  participant Uvicorn
  participant FastAPI
  participant Lifespan
  participant Runtime as storage.runtime
  participant Redis as Redis optional
  participant Dishka as Dishka container

  Uvicorn->>FastAPI: startup lifespan enter
  FastAPI->>Lifespan: lifespan_factory(container)
  Lifespan->>Runtime: configure_orm(engine, session_maker)
  alt REDIS_URL задан
    Lifespan->>Redis: подключение
    Lifespan->>Redis: FastAPILimiter.init(...)
  end
  Lifespan-->>FastAPI: yield готов принимать запросы
```

На **остановке** после `yield`: закрытие FastAPILimiter и Redis при необходимости → `await dishka_container.close()` → `dispose_orm()` (`engine.dispose()`, сброс singleton фабрики).

**Инвариант:** один `AsyncEngine` и одна `async_sessionmaker`, разделённые между:

- `Depends(get_db)` (роутеры вроде `/products`);
- Dishka `InfrastructureProvider.session_factory` и `db_session`.

Оба используют `app.storage.runtime`: фабрика задаётся только после успешного `lifespan` enter.

---

## 3. Пайплайн одного HTTP-запроса — два паттерна

Общая цепочка входа:

```text
Клиент → Uvicorn → Dishka middleware (REQUEST scope) → маршрутизация FastAPI → handler
```

### 3.A. REST CRUD через `Depends` (например `/api/products`)

```mermaid
flowchart LR
  subgraph http [HTTP]
    R["Router app/api/routers/products.py"]
  end
  subgraph di [Зависимости]
    G["get_db AsyncSession"]
    GS["get_product_service"]
    SV["ProductService"]
    REP["ProductRepository"]
  end
  subgraph persistence [БД]
    SES["AsyncSession транзакция"]
    PG[(PostgreSQL)]
  end

  R -->|"Depends"| GS
  GS --> G
  GS --> REP
  SV --> SES
  REP --> SES
  SES --> PG
```

1. Dishka создаёт **свой** REQUEST-scope (для маршрутов только Dishka-параметров он может быть почти пустым); запрос попадает в функцию роутера.
2. FastAPI резолвит цепочку `Depends`: `get_product_service` → `Depends(get_db)` один раз на запрос + `ProductRepository`.
3. `get_db()` берёт `get_session_maker()`, открывает `async with session`, `yield session`, после успешного handler — `commit()`, при ошибке до выхода — `rollback`.
4. **ProductService** вызывает методы репозитория, передавая ту же сессию; содержит бизнес-правила и поднимает `NotFoundException` и т.д.; **не** знает про HTTP.
5. Роутер переводит ORM-модели / ошибки домена в DTO (`response_model`) или `HTTPException`.

### 3.B. Health через Dishka напрямую (`/api/health`)

```mermaid
flowchart LR
  HR["Router + DishkaRoute"]
  FH["FromDishka HealthService"]
  DP["Dishka db_session REQUEST"]
  HS["HealthService"]

  HR --> FH
  FH --> DP
  DP --> HS
  HS -->|"SELECT 1"| PG[(PostgreSQL)]
```

Здесь `AsyncSession` приходит из `InfrastructureProvider.db_session`: та же фабрика из `runtime`, свой контекст `async with session_maker()`, commit/rollback как в провайдере Dishka.

### 3.C. Rate limit при наличии Redis

Если при старте инициализирован `FastAPILimiter`, на группу маршрутов навешиваются зависимости `RateLimiter` (**до** входа в handler): учёт ключей и лимита идёт в Redis; при превышении клиент получает ошибку до бизнес-логики.

---

## 4. Слои данных и ответственность

```text
app/api/dto/*          ← контракт API (JSON, OpenAPI), валидация входа
        ↑
app/api/routers/*.py ← парсинг запроса, выбор HTTP-кода, response_model
        ↑
app/api/services/*.py  ← сценарии, инварианты домена, ORM + dto, без FastAPI
        ↑
app/repositories/*   ← generic CRUD над моделями через AsyncSession
        ↑
app/models/*           ← источник правды для структуры таблиц (+ app.core.orm_base.Base)
        ↓
PostgreSQL            ← фактическое хранение после миграций
```

- **ORM-модели** задают колонки, FK, ENUM-связку с `app.models.enums`, авто-`id`, `created_at`, `updated_at` от `Base`.
- **Репозиторий** не содержит бизнес-правил уровня «нельзя два одинаковых SKU» — это в сервисе.
- **Триггеры PostgreSQL** (когда появятся отдельной миграцией) дополнительно усиливают целостность на стороне БД параллельно с сервисом.

---

## 5. Эволюция схемы БД

- **ORM-модели** в `app/models/*` — источник схемы.
- **Новые миграции** из ORM: `poetry run alembic revision --autogenerate -m "описание"`.
- **Применение**: `poetry run alembic upgrade head`.

Связка с Alembic:

```text
app.core.orm_base.Base.metadata
       ↑ все таблицы подключены после import app.models
alembic/env.py — target_metadata = Base.metadata
```

Перед `autogenerate` PostgreSQL должна быть доступна по `DATABASE_URL` из настроек; в `alembic/env.py` URL переводится в синхронный (`asyncpg` → `psycopg2`) для `create_engine`. После autogenerate обязательно просмотреть `alembic/versions/<новый файл>.py` (ENUM, триггеры, rename). Первичная схема может быть вручную написанной ревизией; дальше — autogenerate + правка.

---

## 6. Docker Compose (топология)

```mermaid
flowchart TB
  subgraph compose [docker compose]
    P[(PostgreSQL)]
    R[(Redis)]
    B[backend FastAPI]
  end
  Client[Браузер / фронт] --> B
  B --> P
  B --> R
```

Переменные: `DATABASE_URL` (async к БД), опционально `REDIS_URL` для лимитов.

---

## 7. Фоновые задачи (вне HTTP-пайплайна)

Процесс воркера не должен дублировать HTTP. Рекомендуемые библиотеки — **Taskiq** или **ARQ** (брокер Redis/Rabbit и т.д.), см. `app/worker/README.md`. Пайплайн: постановка задачи в очередь → воркер → при необходимости своя `AsyncSession` из того же `DATABASE_URL` (отдельный короткий scope на задачу).

---

## 8. Краткая карта каталогов

| Путь | Назначение |
|------|------------|
| `app/main.py` | точка входа ASGI, `app = create_app()` |
| `app/core/factory.py` | сборка FastAPI, handlers, Dishka, роутеры |
| `app/core/lifespan.py` | старт/стоп ORM, Redis limiter, закрытие Dishka |
| `app/core/container.py` | Dishka-провайдеры |
| `app/core/config.py` | настройки из окружения |
| `app/storage/runtime.py` | singleton engine + session_maker после lifespan |
| `app/storage/session.py` | фабрики `create_engine` / `create_session_maker` |
| `app/api/deps.py` | `get_db`, фабрики сервисов под `Depends` |
| `app/api/routers/` | HTTP-роутеры (префикс `/api` в одном `APIRouter`) |
| `app/api/dto/` | Pydantic DTO по сущностям |
| `app/api/services/` | бизнес-логика без FastAPI |
| `app/repositories/` | доступ к данным по сущностям |
| `app/models/` | ORM + `enums` |
| `alembic/` | миграции |
| `docs/PIPELINE.md` | этот документ |

---

## 9. Что расширять дальше (логичный порядок)

1. **Auth:** JWT, `get_current_user` в `deps`, защита роутеров.
2. **Остальные сущности:** по образцу `products` — `api/dto` + `api/services` + `api/routers`.
3. **Миграции с триггерами** под складскую логику (остатки, журнал).
4. **Тесты** для сервисов и эндпоинтов (TestClient + БД в контейнере или SQLite не подходит из-за PG ENUM — лучше testcontainers или CI Postgres).

Так выстраивается **единый сквозной пайплайн**: конфиг → lifespan → общий пул БД → (лимит Redis) → HTTP → DI → сервис → репозиторий → PostgreSQL, при этом схема БД версионируется через ORM + Alembic.
