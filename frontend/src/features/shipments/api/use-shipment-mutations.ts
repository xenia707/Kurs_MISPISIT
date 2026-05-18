/**
 * Мутации отгрузок: создание черновика, PATCH (получатель/статус в рамках бэкенд-правил), POST ship (списание ``stock``).
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";
import type { ShipmentDetail } from "@/features/shipments/api/use-shipment-detail";
import type { ShipmentRow } from "@/features/shipments/api/use-shipments-list";

export type ShipmentLineIn = { product_id: number; quantity: number };

export type ShipmentCreateBody = {
  warehouse_id: number;
  recipient: string;
  /** ISO 8601 UTC */
  planned_shipment_at: string;
  items: ShipmentLineIn[];
};

export function useCreateShipment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ShipmentCreateBody) =>
      apiFetch<ShipmentDetail>("/api/shipments/", { method: "POST", json: body }),
    meta: { toastSuccess: "Отгрузка создана" },
    onSuccess: () => {
      void Promise.all([
        qc.invalidateQueries({ queryKey: qk.shipments(200), refetchType: "all" }),
        qc.invalidateQueries({ queryKey: qk.reportsStockSummary, refetchType: "all" }),
        qc.invalidateQueries({ queryKey: qk.reportsStockLog(50), refetchType: "all" }),
        qc.invalidateQueries({ queryKey: qk.reportsStockLog(200), refetchType: "all" }),
        qc.invalidateQueries({ queryKey: qk.reportsLowStock, refetchType: "all" }),
      ]);
    },
  });
}

export function usePatchShipment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (args: {
      id: number;
      body: { recipient?: string; status?: string; planned_shipment_at?: string };
    }) =>
      apiFetch<ShipmentRow>(`/api/shipments/${args.id}`, {
        method: "PATCH",
        json: args.body,
      }),
    meta: { toastSuccess: "Отгрузка обновлена" },
    onSuccess: (_, v) => {
      void Promise.all([
        qc.invalidateQueries({ queryKey: qk.shipments(200), refetchType: "all" }),
        qc.invalidateQueries({ queryKey: qk.reportsStockSummary, refetchType: "all" }),
        qc.invalidateQueries({ queryKey: qk.shipmentDetail(v.id), refetchType: "all" }),
      ]);
    },
  });
}

export function useShipShipment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      apiFetch<ShipmentDetail>(`/api/shipments/${id}/ship`, { method: "POST" }),
    meta: { toastSuccess: "Отгрузка проведена" },
    onSuccess: (_, id) => {
      void Promise.all([
        qc.invalidateQueries({ queryKey: qk.shipments(200), refetchType: "all" }),
        qc.invalidateQueries({ queryKey: qk.shipmentDetail(id), refetchType: "all" }),
        qc.invalidateQueries({ queryKey: qk.stock(200), refetchType: "all" }),
        qc.invalidateQueries({ queryKey: qk.products(200), refetchType: "all" }),
        qc.invalidateQueries({ queryKey: qk.reportsStockLog(50), refetchType: "all" }),
        qc.invalidateQueries({ queryKey: qk.reportsStockLog(200), refetchType: "all" }),
        qc.invalidateQueries({ queryKey: qk.reportsStockSummary, refetchType: "all" }),
        qc.invalidateQueries({ queryKey: qk.reportsLowStock, refetchType: "all" }),
      ]);
    },
  });
}
