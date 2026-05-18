import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import type { Me } from "@/entities/user/model/types";

const key = ["users", "admin-list"] as const;

export function useAdminUsersList(me: Me | undefined) {
  return useQuery({
    queryKey: key,
    queryFn: () =>
      apiFetch<
        {
          id: number;
          username: string;
          email: string;
          role: string;
          is_active: boolean;
        }[]
      >("/api/users/?skip=0&limit=120"),
    enabled: me?.role === "admin",
  });
}
