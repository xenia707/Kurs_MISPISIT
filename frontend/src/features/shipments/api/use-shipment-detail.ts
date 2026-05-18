import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";
import type { ShipmentRow } from "@/features/shipments/api/use-shipments-list";

export type ShipmentItemRow = {
  id: number;
  shipment_id: number;
  product_id: number;
  quantity: number;
};

export type ShipmentDetail = ShipmentRow & { items: ShipmentItemRow[] };

export function useShipmentDetail(shipmentId: number | null) {
  return useQuery({
    queryKey:
      shipmentId != null
        ? qk.shipmentDetail(shipmentId)
        : (["shipments", "detail", "none"] as const),
    queryFn: () => apiFetch<ShipmentDetail>(`/api/shipments/${shipmentId}`),
    enabled: shipmentId != null,
  });
}
