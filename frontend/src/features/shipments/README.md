# features/shipments/ — отгрузки

Фича обслуживает страницу `/shipments`: список отгрузок, карточка с проведением,
мутации создания/редактирования/проведения/отмены.

## Файлы

| Файл | Что делает |
|------|------------|
| `api/use-shipments-list.ts` | `useShipmentsList(limit)` — `useQuery` к `GET /api/shipments/` с ключом `qk.shipments(limit)`. |
| `api/use-shipment-detail.ts` | `useShipmentDetail(id)` — `GET /api/shipments/{id}` с ключом `qk.shipmentDetail(id)`. |
| `api/use-shipment-mutations.ts` | Создание (`POST /`), правка плановой даты и получателя (`PATCH`), проведение отгрузки (`POST /{id}/ship`), отмена до проведения (`POST /{id}/cancel`). После проведения инвалидируются: список и карточка, регистр `qk.stock()`, журнал `qk.reportsStockLog()`, а также сводки на главной (`qk.reportsStockSummary`, `qk.reportsLowStock`). |

## Бизнес-правила, отражённые в UI

- **Плановая дата ≠ дата проведения.** Поле `planned_shipment_at` — справочное,
  оно влияет только на виджет «Отгрузки» на главной. Реальная отгрузка фиксируется
  в `shipped_at` в момент `POST /{id}/ship`.
- **Запрет проведения из неподходящего статуса.** Сервер вернёт
  `cannot_ship_in_current_status` или `already_shipped` — фича переводит это в
  toast и блокирует кнопку.
- **Запрет отмены проведённой.** При статусе `shipped` все мутации заблокированы;
  «отмена» доступна только в `draft`/`confirmed` (`cannot_cancel_shipment_status`).
- **Sticky-карточка справа.** На широких экранах (`lg+`) карточка прикреплена
  к строке таблицы и не уходит вверх при прокрутке — реализовано через
  `useScrollEditPanel` из `shared/lib`.

## Договорённости

- Подписи статусов — централизованы в общем `StatusBadge` (`shared/ui/status-badge.tsx`).
  Если в будущем понадобится своя локализация именно для отгрузок, выносите её в
  отдельный `lib/shipment-status-ru.ts` по аналогии с заказами.
