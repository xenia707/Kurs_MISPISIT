# entities/category/ — сущность «категория товара»

Здесь — только TypeScript-типы категории. Хуки списка и мутаций (создание,
переименование) лежат в `features/categories/`, поскольку они нужны исключительно
на странице справочника категорий.

## Файлы

| Файл | Что внутри |
|------|------------|
| `model/types.ts` | Тип `Category` (`id`, `name`, `description?`) и DTO для create/update. Зеркало `ProductCategoryResponse` и `ProductCategoryCreate` из `app/api/dto/category.py`. |

## Когда вынести API-хуки сюда

- Если категории понадобятся за пределами страницы `/categories` (например,
  в формах товаров и заказов с автодополнением).
- Если хук `useCategories()` будет переиспользоваться в нескольких фичах —
  его удобно перенести в `entities/category/api/use-categories.ts`, чтобы был один
  источник правды и одна точка для инвалидации.

Сейчас этот хук живёт в `features/categories/api/use-categories.ts` ради простоты.
