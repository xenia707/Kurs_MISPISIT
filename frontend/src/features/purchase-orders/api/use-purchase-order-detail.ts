import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";
import type { PurchaseOrderRow } from "@/features/purchase-orders/api/use-purchase-orders-list";

export type PurchaseItemRow = {
  id: number;
  purchase_order_id: number;
  product_id: number;
  quantity: number;
  received_quantity: number;
  unit_price: string;
};

export type PurchaseOrderDetail = PurchaseOrderRow & {
  items: PurchaseItemRow[];
};

export function usePurchaseOrderDetail(orderId: number | null) {
  return useQuery({
    queryKey:
      orderId != null ? qk.purchaseOrderDetail(orderId) : (["purchase-orders", "detail", "none"] as const),
    queryFn: () =>
      apiFetch<PurchaseOrderDetail>(`/api/purchase-orders/${orderId}`),
    enabled: orderId != null,
  });
}
