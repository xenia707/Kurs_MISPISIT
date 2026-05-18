/** Русская подпись статуса заказа поставщику с учётом доли принятого количества. */

export type PurchaseOrderProgressInput = {
  status: string;
  orderedUnits: number;
  receivedUnits: number;
};

export function purchaseOrderProgressLabel(p: PurchaseOrderProgressInput): string {
  const { status, orderedUnits: o, receivedUnits: r } = p;
  if (status === "received") return "Принят на склад";
  if (status === "cancelled") return "Отменён";
  if (status === "draft") return "Черновик";
  // sent: после первой приёмки бэкенд ставит sent
  if (r <= 0) return "Ожидает поставки";
  if (o > 0 && r < o) return `Частично принято: ${r} из ${o} шт.`;
  if (o > 0 && r >= o) return "Принят на склад";
  return "На приёмке";
}
