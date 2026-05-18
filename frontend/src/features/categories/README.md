# features/categories/ — справочник категорий товаров

Фича обслуживает страницу `/categories`: список, форма создания/редактирования и
валидация имени категории.

## Файлы

| Файл | Что делает |
|------|------------|
| `api/use-categories.ts` | Хуки доступа к `/api/categories`: `useCategoriesList` (`useQuery` с ключом `qk.categories`), `useCreateCategory` / `useUpdateCategory` / `useDeleteCategory` (мутации с инвалидацией `qk.categories`). Серверные ошибки `category_name_exists` приводят к HTTP 409 и выводятся через стандартный обработчик ошибок (`MutationCache` в `app/providers.tsx`). |
| `model/schemas.ts` | zod-схемы для формы: имя длиной 1–100, описание опциональное. Совпадает с DTO `ProductCategoryCreate` / `ProductCategoryUpdate` на сервере (`extra="forbid"`, `max_length=100`). |

## Где используется

- `pages/categories/ui/CategoriesPage.tsx` — таблица слева, выезжающая панель
  редактирования справа на десктопе или `Sheet` на мобильных (через
  `useScrollEditPanel` из `shared/lib`).

## Договорённости

- Поле `name` в форме обрезается по пробелам перед отправкой, чтобы избежать
  ложного 409 (`«Канцелярия »` ≠ `«Канцелярия»` в индексе уникальности).
- Длинные описания (>100 символов) допустимы — серверная схема не ограничивает
  длину `description`, ограничивает только `name`.
