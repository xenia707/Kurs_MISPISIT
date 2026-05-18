/**
 * Фильтры и подписи для KPI главной: согласованы с логикой бэкенда (статусы заказа / отгрузки).
 */
import type { ShipmentRow } from "@/features/shipments/api/use-shipments-list";

export type ShipmentPeriod = "today" | "7d" | "30d" | "all";

export const SHIPMENT_PERIOD_LABELS: Record<ShipmentPeriod, string> = {
  today: "Сегодня",
  "7d": "7 дней",
  "30d": "30 дней",
  all: "Всё время",
};

/** Сравнение даты ISO с «сегодня» в локальном календаре пользователя. */
export function isLocalTodayFromIso(iso: string | null): boolean {
  if (!iso) return false;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const n = new Date();
  return (
    d.getFullYear() === n.getFullYear() &&
    d.getMonth() === n.getMonth() &&
    d.getDate() === n.getDate()
  );
}

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Проведённые отгрузки (status shipped + shipped_at) в пределах периода от полуночи (N−1) дней назад до конца «сегодня». */
export function isShippedInPeriod(
  s: ShipmentRow,
  period: ShipmentPeriod,
): boolean {
  if (s.status !== "shipped" || !s.shipped_at) return false;
  const t = new Date(s.shipped_at);
  if (Number.isNaN(t.getTime())) return false;
  if (period === "all") return true;
  if (period === "today") return isLocalTodayFromIso(s.shipped_at);
  const n = period === "7d" ? 7 : 30;
  const now = new Date();
  const boundary = startOfLocalDay(now);
  boundary.setDate(boundary.getDate() - (n - 1));
  boundary.setHours(0, 0, 0, 0);
  return t >= boundary;
}

export function countShippedInPeriod(rows: ShipmentRow[], period: ShipmentPeriod): number {
  return rows.filter((s) => isShippedInPeriod(s, period)).length;
}

export function filterShippedInPeriod(rows: ShipmentRow[], period: ShipmentPeriod): ShipmentRow[] {
  return rows.filter((s) => isShippedInPeriod(s, period));
}

/** Черновик или подтверждена — отгрузка ещё не проведена (нет списания и shipped_at с сервера). */
export function isShipmentPending(s: ShipmentRow): boolean {
  return s.status === "draft" || s.status === "confirmed";
}
