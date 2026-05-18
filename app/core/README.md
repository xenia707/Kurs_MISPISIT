# app/core/ — ядро приложения

В этом каталоге собрано всё, что нужно для запуска и базовой работы сервера, но что
не относится к конкретному ресурсу REST API или таблице БД. Здесь живут «общие вещи»:
конфигурация, сборка FastAPI, базовый класс ORM, безопасность, контейнер внедрения
зависимостей, жизненный цикл и сценарий загрузки администратора.

## Файлы

| Файл | Что делает |
|------|------------|
| `config.py` | Класс `Settings` (Pydantic Settings) — читает переменные окружения и `.env`. Здесь же `get_settings()` с `lru_cache` (один экземпляр на процесс). Поля: строка подключения к БД, секрет/алгоритм JWT, TTL access-токена, опциональный `REDIS_URL`, список CORS, переменные bootstrap-админа (`WMS_BOOTSTRAP_ADMIN_USERNAME/PASSWORD/EMAIL`) и роль по умолчанию для регистрации. Валидаторы запрещают `WMS_REGISTER_DEFAULT_ROLE=admin`. |
| `factory.py` | `create_app()` собирает экземпляр `FastAPI`: создаёт async-контейнер Dishka, регистрирует обработчик `NotFoundException` → HTTP 404, подключает корневой роутер `api_router` под `/api`, при непустом `CORS_ALLOW_ORIGINS` подключает `CORSMiddleware`. |
| `lifespan.py` | Контекстный менеджер `lifespan_factory(dishka_container)` — что делать при старте и остановке приложения. На старте: создаётся `AsyncEngine`, фабрика сессий, инициализируется ORM-runtime, применяется bootstrap-админ, при наличии `REDIS_URL` — поднимается `FastAPILimiter`. На остановке: закрывает rate-limit, Dishka-контейнер и engine. |
| `container.py` | Провайдеры Dishka. `InfrastructureProvider` — настройки, фабрика сессий, `AsyncSession` (REQUEST scope с явным `commit/rollback`). `RepositoriesProvider` — все репозитории как singleton-ы в APP scope (они stateless). `ServicesProvider` — пока только `HealthService` через DI; остальные сервисы собираются в `api/deps.py` через `Depends()`. |
| `security.py` | Утилиты безопасности: `hash_password` / `verify_password` (passlib + bcrypt) и `create_access_token` / `decode_access_token` (JWT через `python-jose`, HS256, TTL из настроек). В payload зашит `sub` со строковым `user.id`. |
| `orm_base.py` | Корневой `Base(DeclarativeBase)`. Автоимя таблицы из имени класса (`BroadcastLog` → `broadcast_logs`, спецслучаи для `analysis` и `*y`). Добавляет колонки `id` (SERIAL), `created_at`, `updated_at` всем моделям. `sort_order` ставит их в начало DDL. |
| `exceptions.py` | Базовые исключения приложения: `ApplicationException` (любая бизнес-ошибка) и `NotFoundException` (мапится на HTTP 404 в `factory.py`). |
| `bootstrap_admin.py` | `apply_bootstrap_admin(settings)` — запускается из `lifespan` при старте. Если задан `WMS_BOOTSTRAP_ADMIN_USERNAME`, то либо создаётся новый `admin` с хешированным паролем (нужен `WMS_BOOTSTRAP_ADMIN_PASSWORD`), либо у существующего пользователя `role` повышается до `admin` (и пароль, если задан, перезаписывается). Email по умолчанию — `{username}@example.com` (RFC 2606, валидно для `EmailStr`). |

## Как эти файлы связаны

Запуск приложения происходит так: `app.main:app = create_app()`. Внутри `create_app()`
сначала зовётся `create_app_container()` (контейнер Dishka), потом создаётся
`FastAPI(..., lifespan=lifespan_factory(container))`. Когда uvicorn начинает обслуживать
запросы, контекст `lifespan` уже отработал: есть рабочий пул соединений и фабрика
сессий, при необходимости — Redis для rate-limit, и зарегистрированный admin.

Каждый HTTP-запрос проходит через `api/deps.py:get_db()`, который берёт `session_maker`
из `app/storage/runtime.py` (его сюда положил `lifespan.py`). Все обработчики ошибок
`ApplicationException` единообразно превращаются в JSON, а не в трассировку Python.

## Что важно при доработках

- Любая новая переменная окружения добавляется в `config.py` с типом и комментарием,
  и затем читается **только** через `get_settings()` — никаких `os.environ` в роутерах.
- Для нового стандартного исключения нужно либо унаследовать `ApplicationException`,
  либо явно зарегистрировать `@application.exception_handler(...)` в `factory.py`.
- Если меняется логика старта (например, добавляется внешний сервис), правки идут в
  `lifespan.py`, чтобы все запуски (uvicorn, тесты, Docker) видели одну инициализацию.
