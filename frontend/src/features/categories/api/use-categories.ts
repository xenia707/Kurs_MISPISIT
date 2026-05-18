import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch, apiList } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";
import type { Category } from "@/entities/category/model/types";

export function useCategoriesList() {
  return useQuery({
    queryKey: qk.categories,
    queryFn: () => apiFetch<Category[]>(apiList("/api/categories", { limit: 200 })),
  });
}

export function useCreateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; description?: string | null }) =>
      apiFetch<Category>("/api/categories/", { method: "POST", json: body }),
    meta: { toastSuccess: "Категория создана" },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.categories }),
  });
}

export function usePatchCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: number;
      body: { name: string; description?: string | null };
    }) =>
      apiFetch<Category>(`/api/categories/${args.id}`, {
        method: "PATCH",
        json: args.body,
      }),
    meta: { toastSuccess: "Категория сохранена" },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.categories }),
  });
}

export function useDeleteCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<void>(`/api/categories/${id}`, { method: "DELETE" }),
    meta: { toastSuccess: "Категория удалена" },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.categories }),
  });
}
