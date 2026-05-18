import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Boxes,
  ChevronDown,
  ClipboardList,
  FolderTree,
  Inbox,
  Package,
  RefreshCw,
  Ship,
  Truck,
  Users,
  Warehouse,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { PageHeader } from "@/shared/ui/page-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { Button } from "@/shared/ui/button";
import { useMe } from "@/entities/user/api/use-me";
import type { Me } from "@/entities/user/model/types";
import { useDashboardLive } from "@/features/dashboard/api/use-dashboard-live";
import { cn } from "@/shared/lib/cn";
import type { StockSummaryRow, LowStockRow } from "@/features/reports/api/use-reports";
import type { PurchaseOrderRow } from "@/features/purchase-orders/api/use-purchase-orders-list";
import type { ShipmentRow } from "@/features/shipments/api/use-shipments-list";
import {
  countShippedInPeriod,
  filterShippedInPeriod,
  isShipmentPending,
  SHIPMENT_PERIOD_LABELS,
  type ShipmentPeriod,
} from "@/pages/dashboard/lib/dashboard-kpi-utils";
import { formatDateTimeRu } from "@/shared/lib/format-datetime-local";
import { stockLogOperationRu } from "@/shared/lib/stock-log-label";

const quickLinks: {
  to: string;
  title: string;
  desc: string;
  icon: ReactNode;
  adminOnly?: boolean;
}[] = [
  {
    to: "/categories",
    title: "Категории",
    desc: "Группы товаров",
    icon: <FolderTree className="h-4 w-4" />,
  },
  {
    to: "/products",
    title: "Товары",
    desc: "Номенклатура",
    icon: <Package className="h-4 w-4" />,
  },
  {
    to: "/stock",
    title: "Остатки",
    desc: "По складам",
    icon: <Boxes className="h-4 w-4" />,
  },
  {
    to: "/warehouses",
    title: "Склады",
    desc: "Справочник",
    icon: <Warehouse className="h-4 w-4" />,
  },
  {
    to: "/suppliers",
    title: "Поставщики",
    desc: "Контрагенты",
    icon: <Truck className="h-4 w-4" />,
  },
  {
    to: "/purchase-orders",
    title: "Заказы",
    desc: "Поставкам",
    icon: <ClipboardList className="h-4 w-4" />,
  },
  {
    to: "/shipments",
    title: "Отгрузки",
    desc: "Исходящие",
    icon: <Ship className="h-4 w-4" />,
  },
  {
    to: "/reports",
    title: "Отчёты",
    desc: "Сводки и журнал",
    icon: <BarChart3 className="h-4 w-4" />,
  },
  {
    to: "/users",
    title: "Пользователи",
    desc: "Доступы",
    icon: <Users className="h-4 w-4" />,
    adminOnly: true,
  },
];

function filterByRole(items: typeof quickLinks, me: Me | undefined) {
  if (!me) return [];
  return items.filter((x) => !x.adminOnly || me.role === "admin");
}

type KpiVariant = "default" | "warning" | "success";

type BadgeTone = "info" | "warning" | "success" | "neutral";

function KpiBadge({ label, tone }: { label: string; tone: BadgeTone }) {
  const toneCls: Record<BadgeTone, string> = {
    info: "bg-sky-500/15 text-sky-950 dark:text-sky-100",
    warning: "bg-amber-500/20 text-amber-950 dark:text-amber-50",
    success: "bg-emerald-500/15 text-emerald-950 dark:text-emerald-50",
    neutral: "bg-muted text-muted-foreground",
  };
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center rounded-full px-2.5 py-0.5 text-xs font-medium leading-snug",
        toneCls[tone],
      )}
    >
      {label}
    </span>
  );
}

type ExpandKey = "stock" | "low" | "orders" | "shipments";

function ExpandableKpiCard({
  expanded,
  onToggle,
  title,
  icon: Icon,
  value,
  badge,
  loading,
  variant,
  sourceHint,
  headerExtra,
  children,
}: {
  expanded: boolean;
  onToggle: () => void;
  title: string;
  icon: LucideIcon;
  value: string | number;
  badge?: { label: string; tone: BadgeTone };
  loading: boolean;
  variant: KpiVariant;
  sourceHint?: string;
  headerExtra?: ReactNode;
  children?: ReactNode;
}) {
  const shell = {
    default: "border-border/70 bg-card shadow-sm hover:shadow-md",
    warning:
      "border-amber-500/50 bg-amber-500/[0.07] shadow-md ring-1 ring-amber-500/25 dark:bg-amber-500/10",
    success:
      "border-emerald-500/45 bg-emerald-500/[0.06] shadow-sm ring-1 ring-emerald-500/20 dark:bg-emerald-500/10",
  }[variant];

  const valueCls = {
    default: "text-foreground",
    warning: "text-amber-950 dark:text-amber-50",
    success: "text-emerald-900 dark:text-emerald-50",
  }[variant];

  const iconCls = {
    default: "text-primary",
    warning: "text-amber-600 dark:text-amber-400",
    success: "text-emerald-600 dark:text-emerald-400",
  }[variant];

  return (
    <Card className={cn("overflow-hidden rounded-xl border transition-shadow", shell)}>
      <CardHeader className="space-y-2 pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <Icon className={cn("h-4 w-4 shrink-0", iconCls)} aria-hidden />
              <span className="text-xs font-medium leading-tight text-muted-foreground">{title}</span>
            </div>
            {headerExtra}
            {sourceHint ? (
              <p className="text-[11px] leading-snug text-muted-foreground/90">{sourceHint}</p>
            ) : null}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            aria-expanded={expanded}
            aria-label={expanded ? "Свернуть детали" : "Развернуть детали"}
            onClick={(e) => {
              e.preventDefault();
              onToggle();
            }}
          >
            <ChevronDown
              className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")}
              aria-hidden
            />
          </Button>
        </div>
        <CardTitle className={cn("text-2xl font-semibold tabular-nums tracking-tight", valueCls)}>
          {loading ? <Skeleton className="h-9 w-24" /> : value}
        </CardTitle>
        {badge ? (
          <div>
            <KpiBadge label={badge.label} tone={badge.tone} />
          </div>
        ) : null}
      </CardHeader>
      {expanded && children ? (
        <CardContent className="border-t border-border/70 pt-3 text-xs">{children}</CardContent>
      ) : null}
    </Card>
  );
}

/** Склонение после числа: one / few / many (1 позиция, 2 позиции, 5 позиций). */
function ruPlural(n: number, forms: readonly [string, string, string]): string {
  const abs = Math.abs(n) % 100;
  const rem10 = abs % 10;
  if (abs > 10 && abs < 20) return `${n} ${forms[2]}`;
  if (rem10 === 1) return `${n} ${forms[0]}`;
  if (rem10 >= 2 && rem10 <= 4) return `${n} ${forms[1]}`;
  return `${n} ${forms[2]}`;
}

function StockDetail({ rows }: { rows: StockSummaryRow[] }) {
  const sorted = [...rows].sort((a, b) => b.quantity - a.quantity).slice(0, 40);
  if (sorted.length === 0) return <p className="text-muted-foreground">Нет строк сводки.</p>;
  return (
    <div className="max-h-56 overflow-auto rounded-md border">
      <table className="w-full text-left text-[11px]">
        <thead className="sticky top-0 bg-muted/80 backdrop-blur">
          <tr className="border-b">
            <th className="p-2 font-medium">Товар</th>
            <th className="p-2 font-medium">Склад</th>
            <th className="p-2 text-right font-medium">Кол-во</th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={`${r.product_id}-${r.warehouse_id}`} className="border-b border-border/50">
              <td className="max-w-[140px] truncate p-2" title={r.product_name}>
                <span className="font-mono text-[10px] text-muted-foreground">{r.sku}</span>{" "}
                {r.product_name}
              </td>
              <td className="p-2 text-muted-foreground">{r.warehouse_name}</td>
              <td className="p-2 text-right tabular-nums">{r.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 40 ? (
        <p className="border-t p-2 text-[11px] text-muted-foreground">
          Показаны 40 крупнейших позиций. Полный список — в разделе «Остатки».
        </p>
      ) : null}
    </div>
  );
}

function LowStockDetail({ rows }: { rows: LowStockRow[] }) {
  if (rows.length === 0) {
    return <p className="text-muted-foreground">Все позиции выше порога min_stock.</p>;
  }
  return (
    <ul className="max-h-56 space-y-1.5 overflow-auto">
      {rows.map((r) => (
        <li key={r.product_id} className="rounded-md border border-amber-500/25 bg-amber-500/5 p-2">
          <div className="font-medium leading-tight">{r.name}</div>
          <div className="mt-0.5 font-mono text-[10px] text-muted-foreground">{r.sku}</div>
          <div className="mt-1 tabular-nums text-muted-foreground">
            на складах суммарно <strong className="text-foreground">{r.total_quantity}</strong>, минимум{" "}
            <strong className="text-foreground">{r.min_stock}</strong>
          </div>
        </li>
      ))}
    </ul>
  );
}

function OrdersAwaitDetail({ rows }: { rows: PurchaseOrderRow[] }) {
  const awaiting = rows.filter((o) => o.status === "sent");
  if (awaiting.length === 0) {
    return (
      <p className="text-muted-foreground">
        Нет заказов в статусе «отправлен». Переведите заказ из черновика в «отправлен» на странице{" "}
        <Link to="/purchase-orders" className="font-medium text-primary hover:underline">
          Заказы поставщикам
        </Link>
        , затем выполните приёмку.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {awaiting.map((o) => (
        <li key={o.id} className="flex flex-wrap items-baseline justify-between gap-2 rounded-md border p-2">
          <span>
            Заказ <span className="font-mono font-medium">#{o.id}</span>
            <span className="text-muted-foreground"> · склад #{o.warehouse_id}</span>
          </span>
          <Link
            to="/purchase-orders"
            className="text-primary hover:underline"
          >
            открыть список
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ShipmentDetailPanel({
  allShipments,
  period,
}: {
  allShipments: ShipmentRow[];
  period: ShipmentPeriod;
}) {
  const shipped = filterShippedInPeriod(allShipments, period);
  const pending = allShipments.filter(isShipmentPending);

  return (
    <div className="space-y-3">
      <div>
        <div className="mb-1 font-medium text-foreground">Проведённые в периоде ({shipped.length})</div>
        {shipped.length === 0 ? (
          <p className="text-muted-foreground">
            Нет отгрузок со статусом «отгружено» за выбранный интервал. Чтобы запись появилась в журнале и здесь,
            на странице{" "}
            <Link to="/shipments" className="font-medium text-primary hover:underline">
              Отгрузки
            </Link>{" "}
            завершите отгрузку («Провести отгрузку»): фиксируется <span className="font-mono">shipped_at</span>.
          </p>
        ) : (
          <ul className="max-h-40 space-y-1 overflow-auto rounded-md border p-2">
            {shipped.map((s) => (
              <li key={s.id} className="flex flex-wrap justify-between gap-1 border-b border-border/40 py-1 last:border-0">
                <span className="font-mono">#{s.id}</span>
                <span className="min-w-0 flex-1 truncate text-muted-foreground">{s.recipient}</span>
                <span className="tabular-nums text-muted-foreground">
                  {s.shipped_at
                    ? new Date(s.shipped_at).toLocaleString("ru-RU", {
                        day: "2-digit",
                        month: "2-digit",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "—"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <div className="mb-1 font-medium text-foreground">Ещё не отгружено ({pending.length})</div>
        <p className="mb-2 text-muted-foreground">
          План указывается при создании отгрузки; фактическая дата ставится при кнопке «Провести отгрузку».
        </p>
        {pending.length === 0 ? (
          <p className="text-muted-foreground">Нет незавершённых отгрузок.</p>
        ) : (
          <ul className="max-h-32 space-y-1 overflow-auto text-muted-foreground">
            {pending.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border/30 py-1">
                <span className="font-mono">#{s.id}</span>
                <span className="text-xs">
                  план: {s.planned_shipment_at ? formatDateTimeRu(s.planned_shipment_at) : "—"}
                </span>
                <Link to="/shipments" className="shrink-0 text-primary hover:underline">
                  перейти
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { data: me } = useMe();
  const live = useDashboardLive();
  const visible = filterByRole(quickLinks, me);

  const [expanded, setExpanded] = useState<ExpandKey | null>(null);
  const [shipmentPeriod, setShipmentPeriod] = useState<ShipmentPeriod>("today");

  const summaryRows = live.summary.data ?? [];
  const totalQty = summaryRows.reduce((acc, r) => acc + (r.quantity ?? 0), 0);
  const positionCount = summaryRows.length;
  const warehouseCount = new Set(summaryRows.map((r) => r.warehouse_id)).size;

  const lowRows = live.lowStock.data ?? [];
  const lowCount = lowRows.length;

  const orders = live.orders.data ?? [];
  const ordersAwaitingReceipt = orders.filter((o) => o.status === "sent").length;

  const shipments = live.shipments.data ?? [];
  const shippedInPeriod = countShippedInPeriod(shipments, shipmentPeriod);

  const logItems = live.logPeek.data?.items ?? [];

  const kpiLoading =
    live.summary.isPending ||
    live.lowStock.isPending ||
    live.orders.isPending ||
    live.shipments.isPending;

  const logLoading = live.logPeek.isPending;

  const stockBadgeLabel = `${ruPlural(positionCount, ["позиция", "позиции", "позиций"])} · ${ruPlural(warehouseCount, ["склад", "склада", "складов"])}`;

  const toggle = (key: ExpandKey) => {
    setExpanded((prev) => (prev === key ? null : key));
  };

  return (
    <div className="space-y-3">
      <PageHeader
        title="Главная"
        description="Сводка обновляется каждые 30 с (данные с API: отчёты, списки заказов и отгрузок). Разверните карточку — детали и пояснение источника."
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <ExpandableKpiCard
          expanded={expanded === "stock"}
          onToggle={() => toggle("stock")}
          title="Остатки на складах"
          icon={Warehouse}
          value={totalQty.toLocaleString("ru-RU")}
          loading={kpiLoading}
          variant="default"
          sourceHint="Сумма количества по отчёту GET /api/reports/stock-summary (все пары товар×склад)."
          badge={
            kpiLoading
              ? { label: "…", tone: "neutral" }
              : {
                  label: stockBadgeLabel,
                  tone: "info",
                }
          }
        >
          <StockDetail rows={summaryRows} />
        </ExpandableKpiCard>

        <ExpandableKpiCard
          expanded={expanded === "low"}
          onToggle={() => toggle("low")}
          title="Позиций с низким остатком"
          icon={AlertTriangle}
          value={lowCount}
          loading={kpiLoading}
          variant={kpiLoading ? "default" : lowCount > 0 ? "warning" : "success"}
          sourceHint="GET /api/reports/low-stock — суммарный остаток по товару ≤ min_stock из карточки товара."
          badge={
            kpiLoading
              ? { label: "…", tone: "neutral" }
              : lowCount > 0
                ? { label: "требует заказа", tone: "warning" }
                : { label: "всё в норме", tone: "success" }
          }
        >
          <LowStockDetail rows={lowRows} />
        </ExpandableKpiCard>

        <ExpandableKpiCard
          expanded={expanded === "orders"}
          onToggle={() => toggle("orders")}
          title="Заказы ждут приёмки"
          icon={Inbox}
          value={ordersAwaitingReceipt}
          loading={kpiLoading}
          variant="default"
          sourceHint="Число заказов GET /api/purchase-orders со статусом «sent» (отправлен поставщику, ожидается приёмка на склад)."
          badge={
            kpiLoading
              ? { label: "…", tone: "neutral" }
              : ordersAwaitingReceipt > 0
                ? { label: "статус «отправлен» — примите на склад", tone: "warning" }
                : { label: "нет заказов в приёмке", tone: "success" }
          }
        >
          <OrdersAwaitDetail rows={orders} />
        </ExpandableKpiCard>

        <ExpandableKpiCard
          expanded={expanded === "shipments"}
          onToggle={() => toggle("shipments")}
          title="Отгрузки"
          icon={Ship}
          value={shippedInPeriod}
          loading={kpiLoading}
          variant="default"
          sourceHint="Проведённые отгрузки: статус shipped и дата shipped_at (факт списания) в выбранном периоде. Плановая дата из карточки отгрузки не участвует в этом счётчике — она для списка «ещё не отгружено» ниже."
          headerExtra={
            <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
              <span className="shrink-0">Период:</span>
              <select
                className="h-8 max-w-[140px] rounded-md border border-input bg-background px-2 text-xs"
                value={shipmentPeriod}
                onChange={(e) => setShipmentPeriod(e.target.value as ShipmentPeriod)}
                onClick={(e) => e.stopPropagation()}
                aria-label="Период для отгрузок"
              >
                {(Object.keys(SHIPMENT_PERIOD_LABELS) as ShipmentPeriod[]).map((k) => (
                  <option key={k} value={k}>
                    {SHIPMENT_PERIOD_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
          }
          badge={
            kpiLoading
              ? { label: "…", tone: "neutral" }
              : {
                  label:
                    shipmentPeriod === "today"
                      ? "проведено сегодня (локально)"
                      : `проведено за «${SHIPMENT_PERIOD_LABELS[shipmentPeriod]}»`,
                  tone: "info",
                }
          }
        >
          <ShipmentDetailPanel allShipments={shipments} period={shipmentPeriod} />
        </ExpandableKpiCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-5">
        <Card className="border-border/80 lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <div>
              <CardTitle className="text-base">Последние движения остатков</CardTitle>
              <CardDescription>Приход и расход по SKU (новые записи сверху).</CardDescription>
            </div>
            <RefreshCw
              className={cn(
                "h-4 w-4 text-muted-foreground",
                live.logPeek.isFetching && !live.logPeek.isPending && "animate-spin",
              )}
              aria-hidden
            />
          </CardHeader>
          <CardContent>
            {logLoading && (
              <div className="space-y-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            )}
            {live.logPeek.isError && (
              <p className="text-sm text-destructive">{String(live.logPeek.error)}</p>
            )}
            {!logLoading && !live.logPeek.isError && logItems.length === 0 && (
              <div className="flex flex-col items-center gap-2 rounded-md border border-dashed py-8 text-center text-sm text-muted-foreground">
                <AlertTriangle className="h-8 w-8 opacity-60" aria-hidden />
                <p>Записей в журнале пока нет.</p>
                <div className="max-w-md space-y-2 text-xs leading-relaxed">
                  <p>
                    Запись создаётся при <strong className="text-foreground">приёмке</strong> заказа поставщику
                    (изменение остатка на складе) или при <strong className="text-foreground">проведении отгрузки</strong>
                    .
                  </p>
                  <p>
                    Шаги:{" "}
                    <Link to="/purchase-orders" className="text-primary hover:underline">
                      Заказы
                    </Link>{" "}
                    → статус «отправлен» → приёмка строк · или{" "}
                    <Link to="/shipments" className="text-primary hover:underline">
                      Отгрузки
                    </Link>{" "}
                    → «Провести отгрузку».
                  </p>
                </div>
              </div>
            )}
            {!logLoading && !live.logPeek.isError && logItems.length > 0 && (
              <ul className="divide-y divide-border/80 rounded-md border">
                {logItems.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-baseline justify-between gap-2 px-3 py-2 text-sm"
                  >
                    <span className="font-mono text-xs text-muted-foreground">
                      {formatDateTimeRu(r.changed_at)}
                    </span>
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-medium text-foreground">
                        {r.product_name || `Товар #${r.product_id}`}
                      </span>
                      {r.sku ? (
                        <span className="text-muted-foreground"> · {r.sku}</span>
                      ) : null}
                      <span className="text-muted-foreground">
                        {" "}
                        · {r.warehouse_name || `Склад #${r.warehouse_id}`}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "font-medium tabular-nums",
                        r.change < 0 ? "text-destructive" : "text-success",
                      )}
                    >
                      {r.change > 0 ? "+" : ""}
                      {r.change}
                    </span>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                      {stockLogOperationRu(r.operation)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 flex justify-end">
              <Link
                to="/reports"
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                Полный журнал
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80 lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Разделы</CardTitle>
            <CardDescription>Компактное меню</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {visible.map((x) => (
              <Link key={x.to} to={x.to} className="group rounded-md border border-transparent hover:border-border">
                <div className="flex items-start gap-2 rounded-md p-2 transition-colors hover:bg-muted/60">
                  <div className="mt-0.5 text-primary">{x.icon}</div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium leading-tight group-hover:text-primary">{x.title}</div>
                    <div className="text-xs text-muted-foreground">{x.desc}</div>
                  </div>
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
