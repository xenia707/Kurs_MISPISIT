import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import type { SupplierRow } from "@/features/suppliers/api/use-suppliers-list";

export type SupplierCreateBody = {
  name: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  is_active?: boolean;
  category_ids?: number[];
  service_cities?: string[];
};

export type SupplierPatchBody = {
  name?: string;
  contact_name?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  is_active?: boolean;
  category_ids?: number[];
  service_cities?: string[];
};

export function useCreateSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SupplierCreateBody) =>
      apiFetch<SupplierRow>("/api/suppliers/", { method: "POST", json: body }),
    meta: { toastSuccess: "Поставщик создан" },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["suppliers"] });
    },
  });
}

export function usePatchSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: number; body: SupplierPatchBody }) =>
      apiFetch<SupplierRow>(`/api/suppliers/${args.id}`, {
        method: "PATCH",
        json: args.body,
      }),
    meta: { toastSuccess: "Поставщик сохранён" },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["suppliers"] });
    },
  });
}

export function useDeleteSupplier() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<void>(`/api/suppliers/${id}`, { method: "DELETE" }),
    meta: { toastSuccess: "Поставщик удалён" },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["suppliers"] });
    },
  });
}
