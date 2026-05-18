# app/storage/ — соединение с PostgreSQL

В этом каталоге находятся две тонкие обёртки над SQLAlchemy 2 async и общие глобальные
ссылки на «engine + фабрика сессий». Их используют все остальные слои: и Dishka
(`InfrastructureProvider`), и FastAPI `Depends(get_db)`.

## Файлы

| Файл | Что делает |
|------|------------|
| `session.py` | Низкоуровневые фабрики: `create_engine(settings)` — создаёт `AsyncEngine` по `Settings.database_url` (драйвер `asyncpg`, флаг `echo=settings.debug`, `pool_pre_ping=True` чтобы пинговать соединение перед использованием). `create_session_maker(engine)` — `async_sessionmaker` c `autoflush=False` и `expire_on_commit=False` (после `commit` объекты в той же сессии остаются «живыми», что удобно при формировании JSON-ответа). |
| `runtime.py` | Хранит глобальные ссылки `_engine` и `_session_maker`. Функции: `configure_orm(engine, session_maker)` — вызывается в `lifespan` при старте; `get_engine()`, `get_session_maker()` — для остальных мест; `dispose_orm()` — закрытие пула при остановке. До инициализации `lifespan` обращение к `get_session_maker()` упадёт с понятным `AssertionError`. |

## Кто это использует

1. **`app/core/lifespan.py`** — при старте приложения вызывает `create_engine` и
   `create_session_maker`, потом `configure_orm(engine, session_maker)`. При остановке —
   `dispose_orm()`.
2. **`app/core/container.py`** — провайдер `InfrastructureProvider.session_factory`
   возвращает `get_session_maker()` (один пул на процесс), а `db_session` (REQUEST
   scope) открывает `AsyncSession` с `commit/rollback`.
3. **`app/api/deps.py:get_db`** — для роутеров без Dishka: тот же `session_maker`,
   та же логика commit/rollback.
4. **Скрипты** (`scripts/seed_demo_data.py`) — для standalone-запуска создают свой
   `engine` напрямую через `create_async_engine(settings.database_url, ...)`, чтобы
   не зависеть от lifespan приложения.

## Почему движок один на процесс

Asyncpg-пул держит соединения с PostgreSQL открытыми, и каждый запрос берёт одно
соединение «в долг». Если бы движков было несколько (например, по одному на запрос),
мы быстро выбили бы лимит соединений у БД. Поэтому `_engine` — singleton: единственный
экземпляр живёт всё время работы приложения и закрывается только при graceful shutdown.
