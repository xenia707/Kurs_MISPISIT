# features/auth/ — авторизация

Фича собирает всё, что нужно для входа и регистрации: zod-схему для формы,
Zustand-стор токена и хук-мутацию `useLogin`.

## Файлы

| Файл | Что делает |
|------|------------|
| `api/use-login.ts` | `useMutation` к `POST /api/auth/login`. Принимает `username`/`password`, в `onSuccess` записывает токен в `auth-store` и навигирует на `/`. При ошибке `invalid_credentials` выводит понятный текст (см. `loginRequest` в `shared/api/client.ts`). |
| `model/login-schema.ts` | zod-схема `loginSchema` для `react-hook-form`: непустой логин (без пробелов) и пароль минимум 6 символов. Совпадает с серверной валидацией DTO `LoginRequest`. |
| `model/auth-store.ts` | Zustand-стор `useAuthStore` с полями `token`, `setToken`, `clear`. Дублирует токен в `sessionStorage` под ключом `wms-token` — оттуда его читает `configureApiAuth` в `shared/api/client.ts`. Есть одноразовая миграция со старого ключа `token` для совместимости с ранним прототипом. |

## Как используется

- `LoginPage` (`src/pages/login/ui/LoginPage.tsx`) — `useForm({ resolver: zodResolver(loginSchema) })`,
  вызывает `useLogin` при submit. Регистрация рядом по той же схеме, но через
  `registerRequest` из `shared/api/client.ts`.
- `AppShell` и `router.tsx` читают `useAuthStore.getState().token`, чтобы знать,
  пускать ли пользователя на защищённый маршрут.
- `main.tsx` подписывает `configureApiAuth(() => useAuthStore.getState().token)` —
  каждый HTTP-запрос будет содержать актуальный JWT.

## Что важно

- **`sessionStorage` vs `localStorage`.** Токен живёт в `sessionStorage` — закроют
  вкладку, и он пропадёт. Для учебного прототипа этого достаточно; для прод-сценариев
  с «запомнить меня» нужно перейти на refresh-токен и httpOnly-cookie.
- **401 обрабатывает HTTP-клиент.** Если backend ответил 401 на запрос с Bearer,
  `main.tsx` зовёт `useAuthStore.getState().clear()` — отдельно дублировать выход
  в фиче не нужно.
