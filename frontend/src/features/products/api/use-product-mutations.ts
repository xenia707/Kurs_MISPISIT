import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import type { ProductRow } from "@/features/products/api/use-products";

export type ProductCreateBody = {
  sku: string;
  name: string;
  category_id: number;
  unit?: string;
  min_stock?: number;
  price: string;
  is_active?: boolean;
};

export type ProductPatchBody = {
  name?: string;
  category_id?: number;
  unit?: string;
  min_stock?: number;
  price?: string;
  is_active?: boolean;
};

export function useCreateProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ProductCreateBody) =>
      apiFetch<ProductRow>("/api/products/", { method: "POST", json: body }),
    meta: { toastSuccess: "Товар создан" },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["products"] });
      void qc.invalidateQueries({ queryKey: ["products", "low-stock"] });
      void qc.invalidateQueries({ queryKey: ["stock"] });
    },
  });
}

export function usePatchProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: number; body: ProductPatchBody }) =>
      apiFetch<ProductRow>(`/api/products/${args.id}`, {
        method: "PATCH",
        json: args.body,
      }),
    meta: { toastSuccess: "Товар сохранён" },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["products"] });
      void qc.invalidateQueries({ queryKey: ["products", "low-stock"] });
      void qc.invalidateQueries({ queryKey: ["stock"] });
    },
  });
}

export function useDeleteProduct() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<void>(`/api/products/${id}`, { method: "DELETE" }),
    meta: { toastSuccess: "Товар удалён" },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["products"] });
      void qc.invalidateQueries({ queryKey: ["products", "low-stock"] });
      void qc.invalidateQueries({ queryKey: ["stock"] });
    },
  });
}
