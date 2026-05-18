# app/api/dto/ — контракты REST (Pydantic)

Здесь лежат **Pydantic-модели** для входа и выхода HTTP API. Это «договор» между
клиентом (React) и сервером: ровно те поля, которые клиент шлёт в теле запроса, и
ровно те, что он получает в ответе. Без посторонних колонок из ORM, без циклов в
сериализации, без `lazy-loaded` объектов SQLAlchemy.

## Зачем DTO, если есть ORM в `app/models`

| ORM-модель | DTO |
|------------|-----|
| Описывает таблицу БД, связи, `Mapped[...]`, индексы. | Описывает JSON: какие поля видит OpenAPI/Swagger, какие проверки происходят до вызова сервиса. |
| Может иметь поля, которые клиенту не нужно показывать. | Включает ровно то, что должно попасть наружу. |
| Может загружать связи. | Сериализуется в плоский JSON, валидация выполняется до запроса в БД. |

## Соглашения по именам

| Суффикс | Назначение |
|---------|------------|
| `*Create` | Тело `POST` для создания ресурса — все обязательные бизнес-поля. |
| `*Update` | Тело `PATCH` — поля опциональны, обычно `model_config = ConfigDict(extra="forbid")`. |
| `*Response` | Ответ API. Включает `model_config = ConfigDict(from_attributes=True)` — чтобы можно было собрать DTO из ORM-объекта через `Model.model_validate(orm_obj)`. |
| `*NestedCreate` | Вложенный фрагмент create-DTO для строки документа (например, строки заказа), когда у строки ещё нет отдельного CRUD. |

## Файлы

| Файл | Сущность | Что внутри |
|------|----------|------------|
| `__init__.py` | — | Документация пакета, без переэкспортов: каждый DTO импортируется по полному пути. |
| `auth.py` | Аутентификация | `LoginRequest`, `RegisterRequest`, `TokenResponse` для `/api/auth/*`. |
| `category.py` | Категории товаров | `ProductCategoryCreate`, `ProductCategoryUpdate` (с `extra=forbid`), `ProductCategoryResponse`. |
| `common.py` | Общие структуры | Пагинированный ответ (`Paginated[T]` и пр.) и общие enum-обёртки, если они нужны нескольким ресурсам. |
| `health.py` | Здоровье сервиса | `HealthResponse` — статусы БД, Redis и пр. для `GET /api/health`. |
| `product.py` | Карточка товара | `ProductCreate`, `ProductUpdate`, `ProductResponse` + DTO для «низкий остаток». |
| `purchase_order.py` | Заказ поставщику | `PurchaseOrderCreate` (включая строки), `PurchaseOrderUpdate`, ответы для списка и карточки заказа (включая агрегаты `ordered_units` / `received_units`), DTO операции приёмки `PurchaseOrderReceive`. |
| `reports.py` | Отчёты | DTO для `stock-summary`, `low-stock`, журнала `stock-log` (включая «До/После» по операции). |
| `shipment.py` | Отгрузка | `ShipmentCreate` (с строками), `ShipmentUpdate`, ответы по списку и карточке, `ShipmentShip` для финализации. |
| `stock.py` | Остатки | DTO одной строки регистра остатков (товар × склад × количество). |
| `supplier.py` | Поставщик | DTO с JSON-полями `service_cities` (города поставки) и `supplied_category_ids` (допустимые категории) — см. миграцию `f6_supplier_json`. |
| `user.py` | Пользователь | DTO профиля и спискового представления для администратора (`role`, `is_active`, без `hashed_password`). |
| `warehouse.py` | Склад | DTO с обязательным `name` и опциональными `address`, `city`, `capacity` (под адресное хранение в будущем). |

## Где они используются

DTO появляются в трёх местах:

1. **Роутеры** (`app/api/routers/*`) — как тип параметра запроса (`payload: ProductCreate`)
   и как `response_model=ProductResponse`. FastAPI сам валидирует тело и собирает JSON
   ответа.
2. **Сервисы** (`app/api/services/*`) — принимают `*Create` / `*Update` и возвращают
   ORM-объекты или сразу `*Response`.
3. **OpenAPI** — Swagger в `/docs` строится автоматически по DTO; именно поэтому
   именование и опциональность полей здесь важны для качества документации.
