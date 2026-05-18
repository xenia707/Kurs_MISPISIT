# UML-диаграммы Xenia WMS (курсовой материал)

**PlantUML (отдельные файлы):**

| Диаграмма | Файл |
|-----------|------|
| Прецеденты | [`diagrams/xenia_use_case.puml`](diagrams/xenia_use_case.puml) |
| Деятельность (заказ у поставщика) | [`diagrams/xenia_purchase_order_activity.puml`](diagrams/xenia_purchase_order_activity.puml) |
| Последовательности (создание заказа) | [`diagrams/xenia_purchase_order_sequence.puml`](diagrams/xenia_purchase_order_sequence.puml) |
| **Классов** (backend) | [`diagrams/xenia_class_diagram.puml`](diagrams/xenia_class_diagram.puml) |
| **Контекст** (C4 L1) | [`diagrams/xenia_c4_context.puml`](diagrams/xenia_c4_context.puml) |
| **Контейнеры** (C4 L2) | [`diagrams/xenia_c4_container.puml`](diagrams/xenia_c4_container.puml) |

Контекст и контейнеры используют [C4-PlantUML](https://github.com/plantuml-stdlib/C4-PlantUML) через `!includeurl` (нужен доступ в интернет при рендере на plantuml.com).

Файл **физической схемы для dbdiagram.io**: [`xenia_wms.dbml`](xenia_wms.dbml) — меню **Import → DBML**.

Ниже — **исходники Mermaid**. Их можно вставить на [mermaid.live](https://mermaid.live), в GitHub/GitLab (встроенный рендер), либо в **draw.io**: *Insert → Advanced → Mermaid*.

---

## Диаграмма последовательностей: создание заказа поставщику

Сценарий: `POST /api/purchase-orders/` с телом `PurchaseOrderCreate`, пользователь с правом записи (`WriteUser`). Поток соответствует `purchase_orders.create_order` и `PurchaseOrderService.create`.

```mermaid
sequenceDiagram
    autonumber
    actor M as Менеджер
    participant SPA as SPA (React)
    participant API as FastAPI<br/>/api/purchase-orders
    participant S as PurchaseOrderService
    participant R as Репозитории<br/>(Supplier, Warehouse,<br/>Product, Order, Item)
    participant DB as PostgreSQL

    M->>SPA: Заполняет форму (поставщик,<br/>склад, строки товара)
    SPA->>API: POST /api/purchase-orders/<br/>Authorization: Bearer JWT<br/>JSON PurchaseOrderCreate
    API->>API: require_reader + rate limit<br/>WriteUser (роль manager/admin)
    API->>S: create(user_id, payload)
    S->>R: get supplier by id
    R->>DB: SELECT suppliers
    DB-->>R: строка или пусто
    alt поставщик не найден
        S-->>API: ValueError invalid_supplier
        API-->>SPA: 4xx
    end
    S->>R: get warehouse by id
    R->>DB: SELECT warehouses
    alt склад не найден
        S-->>API: ValueError invalid_warehouse
    end
    loop Для каждой строки заказа
        S->>R: get product by id
        R->>DB: SELECT products
        alt товар не найден
            S-->>API: ValueError invalid_product
        end
    end
    S->>S: Проверка supplied_category_ids<br/>(если не []) и service_cities / city склада
    alt несовпадение категории или города
        S-->>API: ValueError supplier_*_mismatch / warehouse_city_required
    end
    S->>R: INSERT purchase_orders (draft)
    R->>DB: INSERT …
    loop Строки payload.items
        S->>R: INSERT purchase_items<br/>(received_quantity=0)
        R->>DB: INSERT …
    end
    S->>S: refresh(order)
    S-->>API: PurchaseOrder ORM
    API->>S: items_for_order(id)
    S-->>API: список PurchaseItem
    API-->>SPA: 201 PurchaseOrderDetailResponse
    SPA-->>M: Карточка заказа (черновик)
```

---

## Диаграмма деятельности: создание заказа поставщику

Отражает ветвления `PurchaseOrderService.create` и ответы API при ошибках валидации.

```mermaid
flowchart TD
    A([Начало: цель — создать<br/>черновик заказа]) --> B[Открыть форму в SPA]
    B --> C[Выбрать поставщика и склад]
    C --> D[Добавить ≥ 1 строку<br/>товар, количество, цена]
    D --> E{JWT и роль<br/>manager/admin?}
    E -->|нет| Z[Отказ 403 / редирект на вход]
    E -->|да| F[POST /api/purchase-orders/]
    F --> G{Поставщик<br/>существует?}
    G -->|нет| ERR1[[Ошибка:<br/>invalid_supplier]]
    G -->|да| H{Склад<br/>существует?}
    H -->|нет| ERR2[[Ошибка:<br/>invalid_warehouse]]
    H -->|да| I{Все product_id<br/>в строках существуют?}
    I -->|нет| ERR3[[Ошибка:<br/>invalid_product]]
    I -->|да| J{У поставщика<br/>supplied_category_ids<br/>не пусто?}
    J -->|нет| L
    J -->|да| K{Все товары в<br/>разрешённых категориях?}
    K -->|нет| ERR4[[Ошибка:<br/>supplier_category_mismatch]]
    K -->|да| L{У поставщика<br/>service_cities<br/>не пусто?}
    L -->|нет| N
    L -->|да| M{У склада задан city<br/>и он в списке?}
    M -->|нет города| ERR5[[Ошибка:<br/>warehouse_city_required]]
    M -->|город не в списке| ERR6[[Ошибка:<br/>supplier_city_mismatch]]
    M -->|да| N[INSERT purchase_orders<br/>status = draft]
    N --> O[Для каждой строки:<br/>INSERT purchase_items<br/>received_quantity = 0]
    O --> P([Конец: черновик в БД,<br/>ответ 201 клиенту])
```

---

## Диаграмма классов (фрагмент слоёв backend)

Упрощённо: связи «репозитории подключаются в сервис», DTO используются входом/выходом API, ORM — состояние таблиц. Роутер в FastAPI — набор функций на `APIRouter`, на диаграмме показан как граница **фасада**.

```mermaid
classDiagram
    direction TB

    class PurchaseOrderCreate {
        +supplier_id int
        +warehouse_id int
        +items collection
    }

    class PurchaseOrderDetailResponse {
        +items collection
        +ordered_units int
        +received_units int
    }

    class PurchaseOrderService {
        +create(user_id, payload) PurchaseOrder
        +receive(order_id, body)
        +get_by_id(id) PurchaseOrder
    }

    class BaseRepository {
        +model ORM class
        +get_by_id(session, id)
        +create(session, kwargs)
    }

    class PurchaseOrderRepository
    class PurchaseItemRepository
    class SupplierRepository
    class WarehouseRepository
    class ProductRepository

    class PurchaseOrder {
        +id int
        +supplier_id int
        +warehouse_id int
        +status enum
    }

    class PurchaseItem {
        +purchase_order_id int
        +product_id int
        +quantity int
        +received_quantity int
    }

    PurchaseOrderService ..> PurchaseOrderCreate : uses
    PurchaseOrderService ..> PurchaseOrderDetailResponse : builds
    PurchaseOrderService *-- PurchaseOrderRepository
    PurchaseOrderService *-- PurchaseItemRepository
    PurchaseOrderService *-- SupplierRepository
    PurchaseOrderService *-- WarehouseRepository
    PurchaseOrderService *-- ProductRepository

    PurchaseOrderRepository --|> BaseRepository
    PurchaseItemRepository --|> BaseRepository
    SupplierRepository --|> BaseRepository
    WarehouseRepository --|> BaseRepository
    ProductRepository --|> BaseRepository

    PurchaseOrderRepository ..> PurchaseOrder : maps
    PurchaseItemRepository ..> PurchaseItem : maps
    PurchaseOrder "1" o-- "*" PurchaseItem
```

---

## Как получить PNG / PDF

1. **Mermaid**: экспорт SVG/PNG на [mermaid.live](https://mermaid.live) из блоков выше.  
2. **dbdiagram.io**: после импорта `xenia_wms.dbml` — **Export → PNG/PDF**.  
3. **draw.io**: вставка Mermaid как отдельного слоя, затем **File → Export**.
