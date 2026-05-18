import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import type { WarehouseRow } from "@/features/warehouses/api/use-warehouses-list";

export type WarehouseCreateBody = {
  name: string;
  address?: string | null;
  city?: string | null;
  capacity?: number | null;
};

export type WarehousePatchBody = {
  name?: string;
  address?: string | null;
  city?: string | null;
  capacity?: number | null;
};

export function useCreateWarehouse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: WarehouseCreateBody) =>
      apiFetch<WarehouseRow>("/api/warehouses/", { method: "POST", json: body }),
    meta: { toastSuccess: "Склад создан" },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["warehouses"] });
      void qc.invalidateQueries({ queryKey: ["stock"] });
    },
  });
}

export function usePatchWarehouse() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: number; body: WarehousePatchBody }) =>
      apiFetch<WarehouseRow>(`/api/warehouses/${args.id}`, {
        method: "PATCH",
        json: args.body,
      }),
    meta: { toastSuccess: "Склад сохранён" },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["warehouses"] });
      void qc.invalidateQueries({ queryKey: ["stock"] });
    },
  });
}
