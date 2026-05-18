# frontend/ — клиентское приложение Xenia WMS (React + Vite)

Это SPA-клиент к REST API из `app/api`. Стек: **React 18**, **TypeScript**, **Vite**,
маршрутизация — **TanStack Router**, асинхронные данные — **TanStack Query**, формы —
**react-hook-form** + **zod**, стилизация — **Tailwind CSS** и компонентные примитивы
в духе **shadcn/ui** (на базе **Radix UI**). Глобальное состояние авторизации хранит
**Zustand**. Тесты — **Vitest** + **Testing Library**. PDF-отчёты строятся на
клиенте через **jsPDF** + **jspdf-autotable**.

## Запуск

```bash
npm install              # один раз
npm run dev              # dev-сервер на http://localhost:5173
npm run build            # типовая сборка для прод
npm run test             # Vitest однократно
npm run test:watch       # тесты в watch-режиме
```

В dev-сервере Vite проксирует запросы `/api/*` на backend (`VITE_API_PROXY_TARGET`,
по умолчанию `http://127.0.0.1:8000`). Поэтому фронт всегда обращается «в свой
origin» — без CORS, без cookie, только заголовок `Authorization: Bearer <JWT>`.

## Файлы и каталоги верхнего уровня

| Путь | Что это |
|------|---------|
| `index.html` | Точка входа браузера: `<div id="root">` и подключение `src/main.tsx`. |
| `package.json` | Зависимости и npm-скрипты (`dev`, `build`, `preview`, `test`, `test:watch`). |
| `vite.config.ts` | Конфигурация Vite: плагин React, алиас `@ → ./src`, прокси `/api → VITE_API_PROXY_TARGET`. |
| `vitest.config.ts` | Настройки Vitest: окружение jsdom, `setupTests.ts` для расширений Testing Library. |
| `tailwind.config.ts` | Темизация Tailwind (палитра, шрифты, плагины — в частности `@tailwindcss/forms`). |
| `postcss.config.cjs` | Включение `tailwindcss` и `autoprefixer` в pipeline PostCSS. |
| `tsconfig.json` | TypeScript-настройки (строгая типизация, путь `@/*` для абсолютных импортов). |
| `public/` | Статика, отдаваемая как есть. См. `public/README.md`. |
| `src/` | Исходный код приложения. См. `src/README.md`. |

## Архитектура (Feature-Sliced)

Дерево исходников придерживается соглашений Feature-Sliced Design (упрощённо):

| Слой | Назначение | Каталог |
|------|------------|---------|
| `app` | Сборка приложения: провайдеры, роутер. | `src/app/` |
| `widgets` | Крупные блоки UI, переиспользуемые между страницами (например, оболочка с меню). | `src/widgets/` |
| `pages` | Страницы маршрутов — связывают данные из `features` и компоненты из `shared/ui`. | `src/pages/` |
| `features` | Поведенческие модули: формы, мутации, специфичные хуки. По одному на бизнес-возможность. | `src/features/` |
| `entities` | Доменные сущности и их базовые API-хуки (`me`, `category`). | `src/entities/` |
| `shared` | Низкоуровневые утилиты, HTTP-клиент, UI-примитивы. | `src/shared/` |
| `domain` | Документация политики продукта на стороне SPA (зеркало `app/domain/wms_governance.py`). | `src/domain/` |
| `types` | Глобальные расширения типов (`d.ts`). | `src/types/` |

## Маршруты

Маршрутизация выполнена через TanStack Router (`src/app/router.tsx`). Без токена
авторизации доступен только `/login`; остальные маршруты лежат под защищённым
родителем `_auth` и отрисованы внутри `AppShell`. Карта маршрутов:

| URL | Страница | Файл |
|-----|----------|------|
| `/login` | Вход и регистрация | `src/pages/login/ui/LoginPage.tsx` |
| `/` | Обзор (KPI, лента движений) | `src/pages/dashboard/ui/DashboardPage.tsx` |
| `/profile` | Профиль | `src/pages/profile/ui/ProfilePage.tsx` |
| `/categories` | Категории | `src/pages/categories/ui/CategoriesPage.tsx` |
| `/products` | Товары | `src/pages/products/ui/ProductsPage.tsx` |
| `/warehouses` | Склады | `src/pages/warehouses/ui/WarehousesPage.tsx` |
| `/suppliers` | Поставщики | `src/pages/suppliers/ui/SuppliersPage.tsx` |
| `/stock` | Остатки | `src/pages/stock/ui/StockPage.tsx` |
| `/purchase-orders` | Заказы поставщикам | `src/pages/purchase-orders/ui/PurchaseOrdersPage.tsx` |
| `/shipments` | Отгрузки | `src/pages/shipments/ui/ShipmentsPage.tsx` |
| `/reports` | Отчёты | `src/pages/reports/ui/ReportsPage.tsx` |
| `/users` | Пользователи (admin) | `src/pages/users/ui/UsersPage.tsx` |

## Договорённости

- **Сетевой клиент.** Все обращения к API идут через `apiFetch` / `apiList` из
  `src/shared/api/client.ts`. Эти функции автоматически добавляют JWT, нормализуют
  завершающий слэш у списочных URL, разбирают ошибки FastAPI вида `{detail: "..."}`,
  показывают единый toast и при 401 сбрасывают токен в `auth-store`.
- **Ключи TanStack Query.** Централизованы в `src/shared/api/query-keys.ts`
  (объект `qk`). Не пишите ключи строкой по месту — иначе теряется инвалидация.
- **Формы.** `react-hook-form` + zod-схемы из `features/<feature>/model/`. Поля
  валидируются до отправки; ошибки показываются прямо у поля и через `sonner`-toast.
- **Стили.** Tailwind-классы, общая утилита `cn` из `shared/lib/cn.ts`. Компоненты
  собраны как «headless» примитивы Radix + Tailwind (см. `shared/ui/`).
