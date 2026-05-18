# features/products/ — справочник товаров

Фича отвечает за страницу `/products` и за выпадающие списки выбора товара в формах
заказов и отгрузок.

## Файлы

| Файл | Что делает |
|------|------------|
| `api/use-products.ts` | `useProductsList(limit)` — `useQuery` на `GET /api/products/?limit=...` с ключом `qk.products(limit)`. Запрос идёт через `apiList` (завершающий `/`, обрезка `limit` до 200). |
| `api/use-product-mutations.ts` | Хуки `useCreateProduct`, `useUpdateProduct`, `useDeleteProduct`. После успеха инвалидируются `qk.products()` и сопутствующие списки (`qk.reportsLowStock`, `qk.reportsStockSummary`), чтобы виджеты на главной и отчёты не оставались с устаревшими данными. |
| `api/use-products-low-stock.ts` | `useLowStockProducts()` — запрос на `GET /api/products/low-stock` с ключом `qk.reportsLowStock` (специально совпадает с отчётом, чтобы оба места показывали одинаковую цифру). |

## Договорённости

- **Поле `min_stock`.** Это пользовательский порог, а не «прогноз». Если изменили
  его на карточке — компонент списка низкого остатка должен сразу обновиться
  (инвалидация `qk.reportsLowStock` после `useUpdateProduct`).
- **SKU уникален.** Серверный ответ 409 (`«sku_exists»` или подобный) показывается
  стандартным toast'ом; на форме поле SKU подсвечивается, если пользователь не
  поменял его перед повторной попыткой.
- **Тип-зеркало DTO.** Тип товара описан рядом с хуком как `Product`; он
  соответствует `ProductResponse` из `app/api/dto/product.py`. При смене ответа
  API синхронизируйте типы.
