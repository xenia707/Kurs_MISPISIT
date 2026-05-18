/**
 * Мутации заказов поставщику: создание шапки+строк, PATCH статуса, POST приёмки (движение ``stock`` на сервере).
 * Пути и тела соответствуют OpenAPI FastAPI; инвалидация кэша — список, деталь, склад/товары при приёмке.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";
import type { PurchaseOrderDetail } from "@/features/purchase-orders/api/use-purchase-order-detail";
import type { PurchaseOrderRow } from "@/features/purchase-orders/api/use-purchase-orders-list";

export type PurchaseLineIn = {
  product_id: number;
  quantity: number;
  unit_price: string;
};

export type PurchaseOrderCreateBody = {
  supplier_id: number;
  warehouse_id: number;
  items: PurchaseLineIn[];
};

export function useCreatePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: PurchaseOrderCreateBody) =>
      apiFetch<PurchaseOrderDetail>("/api/purchase-orders/", {
        method: "POST",
        json: body,
      }),
    meta: { toastSuccess: "Заказ создан" },
    onSuccess: () => {
      void qc.invalidateQueries({
        queryKey: qk.purchaseOrders(200),
        refetchType: "all",
      });
    },
  });
}

export function usePatchPurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: { id: number; body: { status?: string } }) =>
      apiFetch<PurchaseOrderRow>(`/api/purchase-orders/${args.id}`, {
        method: "PATCH",
        json: args.body,
      }),
    meta: { toastSuccess: "Заказ обновлён" },
    onSuccess: (_, v) => {
      void qc.invalidateQueries({
        queryKey: qk.purchaseOrders(200),
        refetchType: "all",
      });
      void qc.invalidateQueries({
        queryKey: qk.purchaseOrderDetail(v.id),
        refetchType: "all",
      });
    },
  });
}

export function useReceivePurchaseOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: number;
      items: { purchase_item_id: number; received_quantity: number }[];
    }) =>
      apiFetch<PurchaseOrderDetail>(`/api/purchase-orders/${args.id}/receive`, {
        method: "POST",
        json: { items: args.items },
      }),
    meta: { toastSuccess: "Приёмка сохранена" },
    onSuccess: async (_, v) => {
      await Promise.all([
        qc.invalidateQueries({
          queryKey: qk.purchaseOrders(200),
          refetchType: "all",
        }),
        qc.invalidateQueries({
          queryKey: qk.purchaseOrderDetail(v.id),
          refetchType: "all",
        }),
        qc.invalidateQueries({
          queryKey: qk.stock(200),
          refetchType: "all",
        }),
        qc.invalidateQueries({
          queryKey: qk.products(200),
          refetchType: "all",
        }),
        qc.invalidateQueries({
          queryKey: qk.reportsStockLog(50),
          refetchType: "all",
        }),
        qc.invalidateQueries({
          queryKey: qk.reportsStockLog(200),
          refetchType: "all",
        }),
        qc.invalidateQueries({
          queryKey: qk.reportsStockSummary,
          refetchType: "all",
        }),
        qc.invalidateQueries({
          queryKey: qk.reportsLowStock,
          refetchType: "all",
        }),
      ]);
    },
  });
}
