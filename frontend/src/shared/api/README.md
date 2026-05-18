# src/shared/api/ — HTTP-клиент и ключи TanStack Query

Здесь живёт сетевой слой SPA. Все обращения к REST API идут через функции из
`client.ts`, а ключи кеша TanStack Query собраны в одном объекте `qk` в
`query-keys.ts`. Это два «единственно правильных» места — никаких прямых
`fetch("/api/...")` и магических строк в ключах быть не должно.

## Файлы

| Файл | Что внутри |
|------|------------|
| `client.ts` | HTTP-клиент к FastAPI. Ключевые функции: `apiFetch<T>(path, init)` — обёртка над `fetch` с JWT-заголовком, JSON-сериализацией тела (поле `init.json`), разбором ошибок FastAPI вида `{detail: "..."}` и автоматическим вызовом обработчика 401. `apiList(basePath, params)` — собирает URL списочного эндпоинта: гарантирует завершающий `/` (без него FastAPI отдаёт 307, на котором некоторые клиенты теряют Bearer) и нормализует параметр `limit` к диапазону `[1, 200]`. `configureApiAuth(getter)` и `configureApiSessionInvalidHandler(handler)` — точки подключения, через них `main.tsx` отдаёт клиенту функцию доступа к токену из Zustand и обработчик «сессия истекла». `loginRequest`, `registerRequest` — два специальных вызова, потому что `/api/auth/login` ждёт `application/x-www-form-urlencoded`. |
| `query-keys.ts` | Объект `qk` со всеми ключами TanStack Query: `me`, `categories`, `products(limit)`, `warehouses(limit)`, `stock(limit)`, `suppliers(limit)`, `purchaseOrders(limit)`, `purchaseOrderDetail(id)`, `shipments(limit)`, `shipmentDetail(id)`, `reportsStockSummary`, `reportsLowStock`, `reportsStockLog(limit)`, `health`. Параметризованные ключи возвращают `as const` тапл — это нужно, чтобы TypeScript видел литералы и помогал с инвалидацией. |

## Как этим пользоваться

```ts
import { apiFetch, apiList } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";

export function useProducts(limit = 200) {
  return useQuery({
    queryKey: qk.products(limit),
    queryFn: () => apiFetch<{ items: Product[]; total: number }>(
      apiList("/api/products", { limit })
    ),
  });
}
```

После мутации, изменяющей товар, в `onSuccess` достаточно вызвать
`queryClient.invalidateQueries({ queryKey: qk.products() })` — TanStack пометит все
варианты с разным `limit` как устаревшие.

## Что важно

- **Лимиты списков.** На бэкенде стоит верхняя граница, поэтому `apiList`
  обрезает `limit` до 200 (`API_MAX_LIST_LIMIT`). Не задавайте 1000 «на всякий случай».
- **Слэш в конце URL.** Списочные пути всегда оканчиваются на `/` — это
  принципиально для FastAPI. Из этой логики выпадают «специальные» пути с явным
  суффиксом (`/api/reports/stock-log`); там вызов идёт через `apiFetch` напрямую
  и помечен комментарием.
- **401 на запросе с Bearer.** Если запрос ушёл с токеном и получил 401, клиент
  считает, что токен невалиден, и зовёт `onSessionInvalid`. Не глушите 401 локально —
  иначе пользователь останется висеть в неработающем UI.
- **Тексты ошибок.** `detailMessage` уже разбирает оба формата FastAPI: строку
  `detail` и массив pydantic-ошибок. Не дублируйте парсер на месте вызова.
