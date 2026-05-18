import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";

export type LowStockProductRow = {
  product_id: number;
  sku: string;
  name: string;
  min_stock: number;
  total_quantity: number;
};

export function useProductsLowStock() {
  return useQuery({
    queryKey: ["products", "low-stock"] as const,
    queryFn: () => apiFetch<LowStockProductRow[]>("/api/products/low-stock"),
  });
}
