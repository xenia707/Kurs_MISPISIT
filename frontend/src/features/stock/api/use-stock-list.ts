import { useQuery } from "@tanstack/react-query";
import { apiFetch, apiList } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";

export type StockRow = {
  id: number;
  product_id: number;
  warehouse_id: number;
  quantity: number;
};

export function useStockList(limit = 200) {
  return useQuery({
    queryKey: qk.stock(limit),
    queryFn: () =>
      apiFetch<StockRow[]>(apiList("/api/stock", { skip: 0, limit })),
  });
}
