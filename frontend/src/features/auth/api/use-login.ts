import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { loginRequest } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";
import { useAuthStore } from "@/features/auth/model/auth-store";

export function useLogin() {
  const qc = useQueryClient();
  const nav = useNavigate();
  const setToken = useAuthStore((s) => s.setToken);

  return useMutation({
    mutationFn: (creds: { username: string; password: string }) =>
      loginRequest(creds.username, creds.password),
    meta: { silent: true },
    onSuccess: async (data) => {
      setToken(data.access_token);
      await qc.invalidateQueries({ queryKey: qk.me });
      toast.success("Вход выполнен");
      await nav({ to: "/" });
    },
    onError: (e) => {
      toast.error(e instanceof Error ? e.message : "Ошибка входа");
    },
  });
}
