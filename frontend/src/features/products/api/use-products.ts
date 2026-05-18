import { useQuery } from "@tanstack/react-query";
import { apiFetch, apiList } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";

export type ProductRow = {
  id: number;
  sku: string;
  name: string;
  category_id: number;
  unit: string;
  min_stock: number;
  price: string;
  is_active: boolean;
};

export function useProductsList(limit = 200) {
  return useQuery({
    queryKey: qk.products(limit),
    queryFn: () => apiFetch<ProductRow[]>(apiList("/api/products", { limit })),
  });
}
