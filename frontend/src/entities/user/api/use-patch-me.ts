import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";
import type { Me } from "@/entities/user/model/types";

export type MePatchBody = {
  current_password: string;
  username?: string | null;
  email?: string | null;
  new_password?: string | null;
};

export function usePatchMe() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: MePatchBody) =>
      apiFetch<Me>("/api/users/me", { method: "PATCH", json: body }),
    meta: { toastSuccess: "Профиль обновлён" },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.me });
    },
  });
}
