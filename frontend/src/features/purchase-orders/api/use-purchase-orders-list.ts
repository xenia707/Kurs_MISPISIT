import { useQuery } from "@tanstack/react-query";
import { apiFetch, apiList } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";

export type PurchaseOrderRow = {
  id: number;
  supplier_id: number;
  warehouse_id: number;
  created_by: number | null;
  status: string;
  received_at: string | null;
  /** Σ quantity по строкам (ответ списка/детали). */
  ordered_units?: number;
  /** Σ уже принято на склад (ответ списка/детали). */
  received_units?: number;
};

export function usePurchaseOrdersList(limit = 200) {
  return useQuery({
    queryKey: qk.purchaseOrders(limit),
    queryFn: () =>
      apiFetch<PurchaseOrderRow[]>(
        apiList("/api/purchase-orders", { skip: 0, limit }),
      ),
  });
}
