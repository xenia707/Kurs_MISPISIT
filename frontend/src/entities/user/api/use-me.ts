import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";
import type { Me } from "@/entities/user/model/types";
import { useAuthStore } from "@/features/auth/model/auth-store";

/**
 * По умолчанию запрос не уходит без токена — иначе на `/login` и при истёкшей сессии
 * каждые монтирования сыплются 401 в лог backend.
 */
export function useMe(enabled?: boolean) {
  const hasToken = Boolean(useAuthStore((s) => s.token));
  const run = enabled === undefined ? hasToken : enabled && hasToken;
  return useQuery({
    queryKey: qk.me,
    queryFn: () => apiFetch<Me>("/api/users/me"),
    enabled: run,
  });
}
