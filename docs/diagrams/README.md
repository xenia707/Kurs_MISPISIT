# docs/diagrams/ — UML-диаграммы (PlantUML)

В этом каталоге лежат исходники UML- и C4-диаграмм, на которые ссылается курсовая
записка (`docs/Kursovaya_Xenia_WMS.md`). Они оформлены как `.puml`-файлы и
рендерятся стандартным PlantUML; контекст и контейнеры используют библиотеку
[C4-PlantUML](https://github.com/plantuml-stdlib/C4-PlantUML).

## Файлы и привязка к рисункам записки

| Файл | Что показывает | Рисунок в курсовой |
|------|----------------|--------------------|
| `xenia_use_case.puml` | Диаграмма прецедентов: роли `viewer`, `manager`, `admin` и доступные им сценарии, обязательная связь «Вход в систему» через `«include»` с JWT. | Рис. 2 |
| `xenia_purchase_order_sequence.puml` | Диаграмма последовательностей для сценария создания заказа поставщику: SPA → FastAPI (`POST /api/purchase-orders/`) → `PurchaseOrderService` → репозитории → PostgreSQL, включая бизнес-валидацию `supplied_category_ids` / `service_cities` против города склада. | Рис. 3 |
| `xenia_purchase_order_activity.puml` | Диаграмма деятельности того же сценария: пошаговый поток управления с проверками роли (`require_writer`), существования поставщика/склада/товаров, контролем категории и города, итоговым `INSERT purchase_orders` и `INSERT purchase_items` в одной транзакции. | Рис. 4 |
| `xenia_class_diagram.puml` | Диаграмма классов фрагмента backend (закупки и учёт): пакеты `routers`, `services`, `repositories`, `models`, `dto`, базовый `BaseRepository[Model]`, передача `AsyncSession` через контейнер Dishka, контракты `PurchaseOrderCreate` / `PurchaseOrderDetailResponse`. | Рис. 5 |
| `xenia_c4_context.puml` | C4 уровень 1 — контекст системы: WMS-пользователь, браузер и внешние границы «Системы Xenia WMS». | (опционально, как иллюстрация) |
| `xenia_c4_container.puml` | C4 уровень 2 — контейнеры: SPA (React/TanStack), REST API (FastAPI/Uvicorn/SQLAlchemy/Dishka), PostgreSQL и опциональный Redis с rate-limit; протоколы и направления зависимости. | Рис. 6 |

ER-диаграмма базы данных (рис. 1) собирается **не** из PlantUML, а из
`docs/xenia_wms.dbml` через [dbdiagram.io](https://dbdiagram.io) — меню
«Import → DBML». Это сделано намеренно: DBML лаконичнее для физической схемы и
позволяет редактировать таблицы и связи в визуальном редакторе.

## Как отрендерить

Самый простой путь — вставить содержимое `.puml` на
[plantuml.com/plantuml](https://www.plantuml.com/plantuml/). Локально:

```bash
java -jar plantuml.jar -tpng docs/diagrams/xenia_use_case.puml
```

В Cursor/VS Code достаточно установить расширение «PlantUML» и нажать
«Preview Current Diagram». Для C4-диаграмм нужен доступ в интернет — `!includeurl`
подтягивает определения с GitHub.

## Договорённости

- Имена файлов начинаются с `xenia_` и кратко отражают тип диаграммы (`use_case`,
  `class_diagram`, `purchase_order_sequence` и т. д.).
- При появлении нового сценария (например, диаграммы последовательностей для
  отгрузки) добавляйте `xenia_shipment_sequence.puml` и упоминайте его в таблице
  выше, а также в `docs/Xenia_WMS_Uml_diagrams.md`.
- Не редактируйте PNG/SVG-экспорты вручную: всегда обновляйте `.puml` и заново
  рендерите — иначе исходник «уйдёт» от картинки.
