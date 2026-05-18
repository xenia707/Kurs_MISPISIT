# app/api/ — HTTP-слой приложения

Здесь живёт всё, что относится к REST API: маршруты, контракты данных (Pydantic),
прикладные сервисы (бизнес-сценарии без FastAPI), а также общий файл с зависимостями
FastAPI (`Depends`).

## Подпапки

| Подкаталог | Зачем нужен |
|------------|-------------|
| `routers/` | Обработчики HTTP — функции, которые превращают `Request` в `Response`. Только парсинг входа, вызов сервисов, перевод бизнес-ошибок в коды HTTP. См. `routers/README.md`. |
| `services/` | Прикладная логика без импорта FastAPI: операции над несколькими репозиториями, переходы статусов документов, проверки бизнес-правил. См. `services/README.md`. |
| `dto/` | Pydantic-модели для входа/выхода REST — что именно видит и шлёт клиент. См. `dto/README.md`. |

## Файлы

| Файл | Что делает |
|------|------------|
| `deps.py` | Сборка зависимостей FastAPI. Здесь: `get_db()` (одна `AsyncSession` на запрос с автоматическим commit/rollback), фабрики сервисов (`get_product_service`, `get_purchase_order_service`, …), цепочка аутентификации (`http_bearer_scheme` → `get_current_user`), ролевые гарды (`require_reader / require_writer / require_admin`) и удобные типаливасы `CurrentUser / WriteUser / AdminUser`. Также `rate_limit_dependencies()` (подключает `RateLimiter` из `fastapi-limiter`, если задан `REDIS_URL`) и `value_error_http_status`/`http_exc_from_value_error` — единый способ превращать `ValueError("category_name_exists")` из сервиса в HTTPException с правильным статусом. |

## Как роутер выглядит с точки зрения зависимостей

Один типовой обработчик в `routers/` выглядит так:

```python
@router.post("/", response_model=CategoryResponse, dependencies=rate_limit_dependencies())
async def create_category(
    payload: ProductCategoryCreate,
    _user: WriteUser,                                # JWT + роль manager/admin
    svc: CategoryService = Depends(get_category_service),
) -> CategoryResponse:
    try:
        return await svc.create(payload)
    except ValueError as exc:
        raise http_exc_from_value_error(exc) from exc
```

То есть роутер сам **не открывает сессию**, **не достаёт пользователя из JWT**, **не
проверяет роль** — это всё подкладывает `deps.py`. Сам обработчик отвечает только за
HTTP-семантику: код ответа, схема, обработка известных исключений.

## Где какие правила (быстрая шпаргалка)

- Любое чтение защищённого ресурса — через `CurrentUser` (`require_reader`).
- Любая мутация справочников/документов — через `WriteUser` (`require_writer`).
- Список пользователей и подобное — `AdminUser` (`require_admin`).
- Ошибки бизнес-логики (например «приёмка после полного закрытия запрещена») сервисы
  бросают как `ValueError("стабильная_строка")`; роутер ловит и переводит в HTTP
  через `http_exc_from_value_error`. Список стабильных строк и их кодов — в самом
  `deps.py` (`value_error_http_status`).
