import { useQueries } from "@tanstack/react-query";
import { apiFetch, apiList } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";
import type { LowStockRow, StockLogPage, StockSummaryRow } from "@/features/reports/api/use-reports";
import type { PurchaseOrderRow } from "@/features/purchase-orders/api/use-purchase-orders-list";
import type { ShipmentRow } from "@/features/shipments/api/use-shipments-list";
import { useAuthStore } from "@/features/auth/model/auth-store";

const REFETCH_MS = 30_000;

/**
 * Агрегат для главной: KPI и лента движений с периодическим refetch (состояние склада «сейчас»).
 */
export function useDashboardLive() {
  const authed = Boolean(useAuthStore((s) => s.token));
  const [summary, lowStock, orders, shipments, logPeek] = useQueries({
    queries: [
      {
        queryKey: qk.reportsStockSummary,
        queryFn: () => apiFetch<StockSummaryRow[]>("/api/reports/stock-summary"),
        refetchInterval: REFETCH_MS,
        enabled: authed,
      },
      {
        queryKey: qk.reportsLowStock,
        queryFn: () => apiFetch<LowStockRow[]>("/api/reports/low-stock"),
        refetchInterval: REFETCH_MS,
        enabled: authed,
      },
      {
        queryKey: qk.purchaseOrders(200),
        queryFn: () =>
          apiFetch<PurchaseOrderRow[]>(apiList("/api/purchase-orders", { skip: 0, limit: 200 })),
        refetchInterval: REFETCH_MS,
        enabled: authed,
      },
      {
        queryKey: qk.shipments(200),
        queryFn: () =>
          apiFetch<ShipmentRow[]>(apiList("/api/shipments", { skip: 0, limit: 200 })),
        refetchInterval: REFETCH_MS,
        enabled: authed,
      },
      {
        queryKey: qk.reportsStockLog(50),
        queryFn: () => {
          const q = new URLSearchParams({ skip: "0", limit: "50" }).toString();
          return apiFetch<StockLogPage>(`/api/reports/stock-log?${q}`);
        },
        refetchInterval: REFETCH_MS,
        enabled: authed,
      },
    ],
  });

  return { summary, lowStock, orders, shipments, logPeek };
}
