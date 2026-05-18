/**
 * HTTP-клиент к FastAPI (относительные пути ``/api/...`` в dev проксируются Vite на ``VITE_API_PROXY_TARGET``).
 *
 * - **Bearer:** заголовок ``Authorization`` подставляется из ``configureApiAuth`` (Zustand), чтобы и мутации,
 *   и GET ходили с одним источником токена.
 * - **Списочные URL:** {@link apiList} добавляет завершающий ``/`` перед query — иначе FastAPI отдаёт 307,
 *   и при некоторых клиентах Bearer на редиректе теряется.
 * - Исключения (ручной query без ``apiList``) документируются в месте вызова — например ``/api/reports/stock-log``.
 */

let tokenGetter: () => string | null = () => null;

/** Вызывается при 401 на запросе с Bearer (истёкший/неверный JWT). Подключается из ``main.tsx``. */
let onSessionInvalid: (() => void) | null = null;

export function configureApiAuth(getter: () => string | null): void {
  tokenGetter = getter;
}

export function configureApiSessionInvalidHandler(handler: (() => void) | null): void {
  onSessionInvalid = handler;
}

async function detailMessage(res: Response): Promise<string> {
  try {
    const data: unknown = await res.json();
    if (typeof data === "object" && data !== null && "detail" in data) {
      const d = (data as { detail: unknown }).detail;
      if (typeof d === "string") return d;
      if (Array.isArray(d)) return d.map((x) => JSON.stringify(x)).join("; ");
    }
    return res.statusText || `HTTP ${res.status}`;
  } catch {
    return res.statusText || `HTTP ${res.status}`;
  }
}

export function authHeader(): HeadersInit | undefined {
  const t = tokenGetter();
  return t ? { Authorization: `Bearer ${t}` } : undefined;
}

export const API_MAX_LIST_LIMIT = 200;

function clampQueryParam(key: string, value: string | number | boolean): string {
  if (key !== "limit") return String(value);
  if (typeof value === "boolean") return String(value);
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return String(value);
  const bounded = Math.min(Math.max(Math.trunc(n), 1), API_MAX_LIST_LIMIT);
  return String(bounded);
}

export function apiList(
  basePath: string,
  params?: Record<string, string | number | boolean | undefined | null>,
): string {
  const normalized = basePath.replace(/\/+$/, "");
  const path = `${normalized}/`;
  if (!params) return path;
  const entries = Object.entries(params).filter(
    ([, v]) => v !== undefined && v !== null && v !== "",
  );
  if (entries.length === 0) return path;
  const q = new URLSearchParams(
    entries.map(([k, v]) => [k, clampQueryParam(k, v as string | number | boolean)]),
  ).toString();
  return `${path}?${q}`;
}

export async function apiFetch<T>(
  path: string,
  init?: RequestInit & { json?: unknown },
): Promise<T> {
  const headers: Record<string, string> = {
    ...(init?.headers as Record<string, string> | undefined),
  };
  const hadBearer = Boolean(tokenGetter());
  const auth = authHeader();
  if (auth) Object.assign(headers, auth);
  if (init?.json !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const res = await fetch(path, {
    ...init,
    headers,
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  if (!res.ok) {
    if (res.status === 401 && hadBearer) {
      onSessionInvalid?.();
    }
    throw new Error(await detailMessage(res));
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export async function loginRequest(username: string, password: string) {
  const body = new URLSearchParams({ username: username.trim(), password });
  const res = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const msg = await detailMessage(res);
    if (res.status === 401 && msg.includes("invalid_credentials")) {
      throw new Error(
        "Неверный логин или пароль. Если строку users добавляли вручную в SQL, в hashed_password должен быть bcrypt. Иначе задайте WMS_BOOTSTRAP_ADMIN_PASSWORD в .env и перезапустите backend.",
      );
    }
    throw new Error(msg);
  }
  return (await res.json()) as { access_token: string; token_type: string };
}

export async function registerRequest(
  username: string,
  email: string,
  password: string,
) {
  return apiFetch<{ access_token: string }>("/api/auth/register", {
    method: "POST",
    json: { username, email, password },
  });
}
