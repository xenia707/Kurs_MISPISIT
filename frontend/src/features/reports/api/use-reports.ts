/**
 * TanStack Query для **только читаемых** отчётов ``/api/reports/*``.
 *
 * Политика: ответы — всегда вычисления на бэкенде (см. ``app.domain.wms_governance`` и
 * ``src/domain/wms-governance.ts``); фронт не шлёт агрегаты обратно.
 *
 * ``stock-log``: URL собирается вручную **без** завершающего ``/`` перед ``?``, чтобы избежать
 * редиректа Starlette/FastAPI и потери заголовка ``Authorization`` при follow (см. также {@link apiList}).
 */
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";

export type StockSummaryRow = {
  product_id: number;
  sku: string;
  product_name: string;
  warehouse_id: number;
  warehouse_name: string;
  quantity: number;
};

export type LowStockRow = {
  product_id: number;
  sku: string;
  name: string;
  min_stock: number;
  total_quantity: number;
};

export type StockLogRow = {
  id: number;
  product_id: number;
  warehouse_id: number;
  change: number;
  quantity_before: number;
  quantity_after: number;
  operation: string;
  changed_at: string;
  sku: string;
  product_name: string;
  warehouse_name: string;
};

export type StockLogPage = {
  skip: number;
  limit: number;
  total: number;
  items: StockLogRow[];
};

export function useReportsStockSummary() {
  return useQuery({
    queryKey: qk.reportsStockSummary,
    queryFn: () => apiFetch<StockSummaryRow[]>("/api/reports/stock-summary"),
  });
}

export function useReportsLowStock() {
  return useQuery({
    queryKey: qk.reportsLowStock,
    queryFn: () => apiFetch<LowStockRow[]>("/api/reports/low-stock"),
  });
}

export function useReportsStockLog(limit = 200) {
  return useQuery({
    queryKey: qk.reportsStockLog(limit),
    queryFn: () => {
      const q = new URLSearchParams({
        skip: "0",
        limit: String(Math.min(limit, 500)),
      }).toString();
      return apiFetch<StockLogPage>(`/api/reports/stock-log?${q}`);
    },
  });
}
