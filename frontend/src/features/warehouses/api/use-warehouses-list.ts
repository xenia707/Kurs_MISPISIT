import { useQuery } from "@tanstack/react-query";
import { apiFetch, apiList } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";

export type WarehouseRow = {
  id: number;
  name: string;
  address: string | null;
  city: string | null;
  capacity: number | null;
};

export function useWarehousesList(limit = 200) {
  return useQuery({
    queryKey: qk.warehouses(limit),
    queryFn: () =>
      apiFetch<WarehouseRow[]>(apiList("/api/warehouses", { skip: 0, limit })),
  });
}
