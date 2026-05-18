# Фоновые задачи (worker)

Самописный «вечный цикл» в `__main__.py` обычно превращается в техдолг: нет ретраев, DLQ, видимости в админке.

## Готовые варианты (рекомендации)

| Решение | Брокер | Async-friendly | Примечание |
|---------|--------|------------------|------------|
| **[Taskiq](https://taskiq-python.github.io/)** | Redis / RabbitMQ | да | Лёгкий, похож на Celery, хорошо стыкуется с FastAPI и DI. |
| **[ARQ](https://arq-docs.helpmanual.io/)** | Redis | да | Минимум зависимостей, если брокер только Redis. |
| **Celery** | Redis / RabbitMQ | частично (prefork) | Стандарт индустрии, тяжелее; для async смотрите `celery` + геvent/отдельный процесс. |
| **Dramatiq** | Redis / RabbitMQ | очереди sync | Простой API, меньше async-интеграции из коробки. |

Для стека **FastAPI + Redis** чаще всего берут **Taskiq** или **ARQ**.

## Rate limit и воркер

Ограничение частоты HTTP-запросов (как `fastapi-limiter` в API) — отдельная задача от фоновых джоб. Воркер к Redis подключается по своим очередям/ключам; Redis может обслуживать и rate-limit, и брокер очередей.

## Альтернативы Redis для лимитов

- **Только in-memory** (по процессу): не подходит для нескольких реплик backend.
- **PostgreSQL** (`limits` + кастомный storage): можно, но выше нагрузка на БД.
- **Memcached**: реже в экосистеме FastAPI, но возможно через `limits`.

Текущий проект: при `REDIS_URL` включён **fastapi-limiter** (см. `app/api/routers/products.py` и `app/main.py`).
