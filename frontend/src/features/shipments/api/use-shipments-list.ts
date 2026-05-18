import { useQuery } from "@tanstack/react-query";
import { apiFetch, apiList } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";

export type ShipmentRow = {
  id: number;
  warehouse_id: number;
  created_by: number | null;
  recipient: string;
  status: string;
  shipped_at: string | null;
  planned_shipment_at: string | null;
};

export function useShipmentsList(limit = 200) {
  return useQuery({
    queryKey: qk.shipments(limit),
    queryFn: () =>
      apiFetch<ShipmentRow[]>(apiList("/api/shipments", { skip: 0, limit })),
  });
}
