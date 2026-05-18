# src/app/ — сборка SPA (провайдеры и роутер)

Это «слой app» в терминах Feature-Sliced Design. Здесь приложение собирается из
независимых частей: подключаются глобальные контексты (Query, Router, Toaster) и
описывается дерево маршрутов.

## Файлы

| Файл | Что делает |
|------|------------|
| `providers.tsx` | Объявляет глобальный `QueryClient` с настройками по умолчанию (`staleTime: 30_000`, `retry: 1`, `refetchOnWindowFocus: false`) и собственный `MutationCache`, который автоматически показывает toast `sonner` при успехе/ошибке мутаций (читает `mutation.meta.toastSuccess` и `mutation.meta.silent`). Сам компонент `AppProviders` оборачивает `RouterProvider` и `Toaster` в `QueryClientProvider` под `StrictMode`. |
| `router.tsx` | Описание дерева маршрутов TanStack Router. Корневой `rootRoute` отрисовывает `<Outlet />`. Маршрут `/login` имеет защиту `beforeLoad`: если токен уже есть — редирект на `/`. Родительский маршрут `_auth` рендерит `AppShell` и наоборот: если токена нет — редирект на `/login`. Под `_auth` лежат все защищённые экраны: `/`, `/profile`, `/categories`, `/products`, `/warehouses`, `/suppliers`, `/stock`, `/purchase-orders`, `/shipments`, `/reports`, `/users`. Префетч включён через `defaultPreload: "intent"` — при наведении на ссылку TanStack начинает грузить данные. |

## Что важно

- **Реальная страница входа** — на `/login`, а защита маршрутов реализована через
  `beforeLoad`, а не через перехват рендера. Это даёт корректный SSR-подобный поток
  даже в чистом CSR: пока токен не найден, страница не пытается стрелять API-запросы.
- **Экспорт `queryClient`.** В `providers.tsx` мы намеренно экспортируем `queryClient`,
  чтобы `main.tsx` мог вызвать `queryClient.clear()` при 401 (см. `configureApiSessionInvalidHandler`).
  Иначе после выхода в кеше остались бы данные предыдущего пользователя.
- **Где добавлять новый маршрут.** Сюда же, рядом с остальными `createRoute(...)`.
  В пределах учебного прототипа держим карту маршрутов плоской: одна страница — один
  файл в `src/pages/<name>/ui/`.
- **Где добавлять новый провайдер.** В `providers.tsx`. Помните, что любой провайдер,
  который должен видеть `useNavigate()` или `useRouterState()`, должен оборачивать
  `RouterProvider`, а не быть его родителем.
