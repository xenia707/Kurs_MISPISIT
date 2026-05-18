# app/models/ — ORM-модели и источник правды для схемы БД

Каждый файл здесь описывает одну таблицу PostgreSQL — её колонки, типы, ограничения и
связи. Все классы наследуют `app.core.orm_base.Base`, поэтому автоматически получают
поля `id`, `created_at`, `updated_at` и snake-case-имя таблицы во множественном
числе (например `StockLog` → `stock_logs`; есть исключения, описанные ниже).

Этот каталог — **источник правды** для миграций. Alembic в `alembic/env.py` импортирует
этот пакет ради side-effect (`import app.models`) и собирает `target_metadata =
Base.metadata`. Любые правки колонок, индексов или связей сначала идут сюда, а потом
фиксируются командой `alembic revision --autogenerate`.

## Содержимое

| Файл | Класс / таблица | Что хранит |
|------|------------------|-----------|
| `enums.py` | `UserRole`, `PurchaseOrderStatus`, `ShipmentStatus` | Перечисления, отображаемые в PostgreSQL как нативные `ENUM`-типы (`user_role`, `purchase_order_status`, `shipment_status`). Значения строковые (`StrEnum`), чтобы совпадали с литералами SQL и Swagger. |
| `user.py` | `User` → `users` | Учётная запись: `username` (unique, index), `email` (unique, EmailStr), `hashed_password`, `role` (ENUM `user_role`), `is_active`. |
| `product_category.py` | `ProductCategory` → `product_categories` | Категория товара: уникальное имя с индексом, опциональное описание. |
| `product.py` | `Product` → `products` | Карточка номенклатуры: `sku` (unique, index), `name`, `unit`, `min_stock`, `price`, `is_active`, FK на категорию. |
| `warehouse.py` | `Warehouse` → `warehouses` | Склад: `name`, `address`, `city`, `capacity`. Поле `city` сопоставляется с `Supplier.service_cities` при проверке заказа. |
| `supplier.py` | `Supplier` → `suppliers` | Контрагент: контакты, флаг активности, плюс два JSON-поля — `service_cities` (массив городов поставки) и `supplied_category_ids` (массив идентификаторов категорий). Через миграцию `f6_supplier_json` заменили промежуточные M2M-таблицы на эти JSON. |
| `stock.py` | `Stock` → `stock` (имя задано явно, без множественного числа) | Регистр остатков. Уникальная пара `(product_id, warehouse_id)` и проверка `quantity >= 0` — основная защита от рассогласования. |
| `purchase_order.py` | `PurchaseOrder` → `purchase_orders` | Шапка заказа поставщику: ссылки на поставщика, склад, создателя; `status` (ENUM), `received_at` (момент полной приёмки). |
| `purchase_item.py` | `PurchaseItem` → `purchase_items` | Строка заказа: `purchase_order_id` (CASCADE при удалении шапки), `product_id` (RESTRICT), `quantity`, `received_quantity` (накопительное принятое), `unit_price`. CHECK `quantity > 0`. |
| `shipment.py` | `Shipment` → `shipments` | Шапка отгрузки: склад, получатель, статус, `shipped_at` (фактическая дата), `planned_shipment_at` (плановая, для виджета на главной). |
| `shipment_item.py` | `ShipmentItem` → `shipment_items` | Строка отгрузки: CASCADE на шапку, RESTRICT на товар, проверка `quantity > 0`. |
| `stock_log.py` | `StockLog` → `stock_logs` | Журнал движений: `product_id`, `warehouse_id`, `change` (со знаком), `quantity_before`, `quantity_after`, `operation` (`purchase_receive` / `shipment_ship`), `changed_at`. Заполняется только `StockService` в той же транзакции, что и операция приёмки/отгрузки. |
| `__init__.py` | Регистр сущностей | Импортирует все ORM-классы, чтобы `Base.metadata` был полным до запуска Alembic. Также переэкспортирует ENUM-ы. |

## Что важно при доработках

- Не использовать `Base` из других мест: единственный источник — `app.core.orm_base.Base`.
- Имя таблицы не множественное (например, `stock`) задаётся через явный `__tablename__`,
  иначе автоимя сделает `stocks`.
- Любое изменение модели нужно зафиксировать миграцией: `alembic revision
  --autogenerate -m "что изменилось"`, далее просмотреть и при необходимости поправить
  файл в `alembic/versions/` (особенно ENUM-ы и переименования). Без миграции
  репозитории начнут падать или возвращать пустые выборки.
- Поля для отчётов (`min_stock` у `Product`, `planned_shipment_at` у `Shipment`)
  принципиально лежат в исходных таблицах, чтобы отчёты считались одним SQL без
  отдельного слоя представлений.
