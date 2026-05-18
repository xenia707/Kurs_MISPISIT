/** Централизованные ключи TanStack Query (FSD: shared). */
export const qk = {
  me: ["me"] as const,
  categories: ["categories"] as const,
  products: (limit = 200) => ["products", limit] as const,
  warehouses: (limit = 200) => ["warehouses", limit] as const,
  stock: (limit = 200) => ["stock", limit] as const,
  suppliers: (limit = 200) => ["suppliers", limit] as const,
  purchaseOrders: (limit = 200) => ["purchase-orders", limit] as const,
  purchaseOrderDetail: (id: number) => ["purchase-orders", "detail", id] as const,
  shipments: (limit = 200) => ["shipments", limit] as const,
  shipmentDetail: (id: number) => ["shipments", "detail", id] as const,
  reportsStockSummary: ["reports", "stock-summary"] as const,
  reportsLowStock: ["reports", "low-stock"] as const,
  reportsStockLog: (limit = 200) => ["reports", "stock-log", limit] as const,
  health: ["health"] as const,
};
