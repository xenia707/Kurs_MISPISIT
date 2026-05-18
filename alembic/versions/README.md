# alembic/versions/ — файлы миграций

Каждый файл здесь описывает один шаг эволюции схемы PostgreSQL. Файлы связаны цепочкой
через поля `revision` и `down_revision`: Alembic знает, в каком порядке их накатывать
и откатывать.

## Текущая цепочка миграций

| Файл | Что вносит |
|------|------------|
| `f3b2c1010001_initial_enums_and_tables.py` | Стартовая миграция. Создаёт ENUM-типы `user_role`, `purchase_order_status`, `shipment_status` через идемпотентный `DO $$ ... EXCEPTION WHEN duplicate_object ... $$;`, затем все таблицы домена в топологическом порядке: `users`, `product_categories`, `products`, `warehouses`, `suppliers`, `stock`, `purchase_orders`, `purchase_items`, `shipments`, `shipment_items`, `stock_log`. У всех таблиц `id` (SERIAL), `created_at`, `updated_at` — это даёт базовый класс `app.core.orm_base.Base`. Здесь же создаются индексы по уникальным полям (`users.username/email`, `products.sku`, `product_categories.name`) и проверки `quantity >= 0` на `stock`, `quantity > 0` на строках документов. |
| `f4a1_planned_shipment_at.py` | Добавляет колонку `shipments.planned_shipment_at` (`TIMESTAMP WITH TIME ZONE`, nullable) — плановая дата отгрузки, используется для виджета на главной странице SPA и как справочная метка. Поле фактической отгрузки `shipped_at` остаётся отдельным и заполняется только при проведении документа. |
| `f5b2_supplier_scope.py` | Промежуточный шаг разработки: связи поставщика с категориями и городами реализованы через две M2M-таблицы (`supplier_categories`, `supplier_cities`) и колонку `warehouses.city`. Это решение оказалось избыточным для прототипа и было заменено в следующей миграции. |
| `f6_supplier_json_fields.py` | Финальная схема поставщика: вместо двух связующих таблиц на каждом поставщике хранятся два JSON-массива — `suppliers.service_cities` (города, в которые поставщик готов поставлять) и `suppliers.supplied_category_ids` (идентификаторы разрешённых категорий товаров). Промежуточные таблицы `supplier_categories` и `supplier_cities` удаляются. Причина: ORM-классы для M2M ранее наследовали `Base` (с `id`, `created_at`, `updated_at`), а в БД был только составной PK — INSERT ждал колонки, которых нет; JSON-поля убрали этот рассинхрон. |

Идентификаторы ревизий короткие (вид `f3b2c1010001`, `f4a1_*`) — это ограничение
колонки `alembic_version` в БД (`varchar(32)`).

## Что нужно проверить после `--autogenerate`

Alembic неплохо ловит:

- добавление и удаление колонок;
- смену nullable, типа (при `compare_type=True` в `env.py`);
- индексы и внешние ключи;
- создание/удаление таблиц.

Что нужно править вручную почти всегда:

- **ENUM:** автогенератор не умеет добавлять значения, не удаляет старые. Используйте
  `op.execute("ALTER TYPE ... ADD VALUE ...")`.
- **Переименование колонки или таблицы:** видится как `drop` + `add`. Замените на
  `op.alter_column(..., new_column_name=...)` или `op.rename_table(...)`.
- **JSON-поля и `server_default`:** иногда формируются с лишними `:: type` приведениями;
  стоит сравнить с уже принятым форматом из существующих миграций.

## Откат и история

```bash
poetry run alembic current        # текущая ревизия в БД
poetry run alembic history --verbose
poetry run alembic upgrade head   # накатить всё, что не накачено
poetry run alembic downgrade -1   # шаг назад
poetry run alembic downgrade base # откатить до пустой схемы (опасно: уничтожит данные)
```

Никогда не удаляйте файл, который уже накатан на работающую БД — Alembic потеряет
звено в цепочке `down_revision`, и `upgrade head` перестанет работать. Если нужно
поправить уже выкаченную миграцию — пишите новую, исправляющую.
