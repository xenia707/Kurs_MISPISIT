# frontend/src/ — исходный код SPA

Это корень исходников клиентского приложения. Иерархия каталогов придерживается
[Feature-Sliced Design](https://feature-sliced.design/) (адаптированной для
учебного прототипа). Алиас `@` (см. `tsconfig.json` и `vite.config.ts`) указывает
именно сюда, поэтому импорты пишутся как `@/pages/...`, `@/features/...`.

## Файлы

| Файл | Что делает |
|------|------------|
| `main.tsx` | Точка входа: монтирует `<AppProviders />` в `#root`. Перед рендером подключает функции `configureApiAuth` / `configureApiSessionInvalidHandler` из `shared/api/client.ts` — так HTTP-клиент знает, как доставать токен и что делать при 401 (очистить стор, сбросить кеш, показать toast, увести на `/login`). |
| `index.css` | Глобальные стили: подключение Tailwind (`@tailwind base/components/utilities`), `@font-face` для шрифтов из `public/fonts`, CSS-переменные темы, тонкая настройка `body`, анимации. |
| `setupTests.ts` | Импорт `@testing-library/jest-dom/vitest` для расширенных матчеров (`toBeInTheDocument` и др.). Подключается в `vitest.config.ts`. |
| `vite-env.d.ts` | Декларации типов окружения Vite (`import.meta.env`). |

## Подкаталоги

| Каталог | Слой FSD | Назначение |
|---------|----------|------------|
| `app/` | app | Провайдеры (`AppProviders`) и роутер (`router`). |
| `widgets/` | widgets | Крупные блоки UI, переиспользуемые в нескольких страницах (сейчас только `app-shell` — левое меню и каркас). |
| `pages/` | pages | По одному каталогу на маршрут SPA; каждая страница оркестрирует данные из `features` и компоненты из `shared/ui`. |
| `features/` | features | Поведенческие модули по бизнес-возможностям (auth, products, purchase-orders, ...). Содержат API-хуки, формы, мутации и доменные утилиты. |
| `entities/` | entities | Доменные сущности и их базовые API-хуки (`category`, `user`). |
| `shared/` | shared | Низкоуровневые средства: HTTP-клиент, ключи Query, UI-примитивы, утилиты. |
| `domain/` | — | Текстовая декларация политики продукта на стороне SPA (зеркало серверного `app.domain.wms_governance`). |
| `types/` | — | Глобальные расширения типов (`d.ts`-файлы). |

Подробности по каждому слою — в `README.md` внутри соответствующего каталога.

## Правила импортов (направление зависимостей)

Идём «сверху вниз», не наоборот:

```
app  →  pages  →  widgets  →  features  →  entities  →  shared
                                                    ↘  domain
```

То есть `shared` ничего не импортирует из вышестоящих слоёв; `pages` не импортируют
друг друга; `features` могут пользоваться `entities` и `shared`, но не лезть в
`pages`/`widgets`. Это упрощает повторное использование и тестирование.

## Договорённости

- **Алиас `@/`** обязателен для импортов из `src/` — не пишите относительные пути
  с `../../../`.
- **Имена страниц** — `XxxPage.tsx` в `pages/<name>/ui/XxxPage.tsx`; функция
  компонента — именованный экспорт `export function XxxPage()`.
- **API-хуки** — в `features/<name>/api/use-*.ts`; каждый хук возвращает `useQuery`
  / `useMutation` с фиксированным ключом из `shared/api/query-keys.ts`.
- **Toaster.** Используем `sonner`; глобальный `<Toaster />` подключён в
  `app/providers.tsx`. Заголовки сообщений согласованы с русскоязычным интерфейсом.
