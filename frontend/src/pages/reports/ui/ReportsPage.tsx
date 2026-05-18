/**
 * Страница отчётов: вкладки (сводка, низкий остаток, журнал) + PDF текущей вкладки.
 * Сводка остатков сгруппирована по товару (одна строка — сумма по складам, разворот — строки складов).
 */
import { BarChart3, ChevronDown, ChevronRight, FileDown } from "lucide-react";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import {
  useReportsLowStock,
  useReportsStockLog,
  useReportsStockSummary,
} from "@/features/reports/api/use-reports";
import type { StockSummaryRow } from "@/features/reports/api/use-reports";
import {
  downloadLowStockPdf,
  downloadStockLogPdf,
  downloadStockSummaryPdf,
} from "@/features/reports/lib/export-report-pdf";
import { REPORTS_GOVERNANCE_HINT } from "@/domain/wms-governance";
import { stockLogOperationRu } from "@/shared/lib/stock-log-label";
import { Button } from "@/shared/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { EmptyState } from "@/shared/ui/empty-state";
import { PageHeader } from "@/shared/ui/page-header";
import { Skeleton } from "@/shared/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/shared/ui/tabs";

function ruWarehouses(n: number): string {
  const abs = Math.abs(n) % 100;
  const rem10 = abs % 10;
  if (abs > 10 && abs < 20) return `${n} складов`;
  if (rem10 === 1) return `${n} склад`;
  if (rem10 >= 2 && rem10 <= 4) return `${n} склада`;
  return `${n} складов`;
}

function groupStockSummary(rows: StockSummaryRow[]) {
  const map = new Map<number, StockSummaryRow[]>();
  for (const r of rows) {
    const list = map.get(r.product_id);
    if (list) list.push(r);
    else map.set(r.product_id, [r]);
  }
  return Array.from(map.entries()).map(([product_id, lines]) => {
    const first = lines[0];
    const totalQty = lines.reduce((a, x) => a + x.quantity, 0);
    return { product_id, sku: first.sku, product_name: first.product_name, lines, totalQty };
  });
}

export function ReportsPage() {
  const [tab, setTab] = useState("summary");
  const summary = useReportsStockSummary();
  const low = useReportsLowStock();
  const log = useReportsStockLog(200);
  const [expanded, setExpanded] = useState<Set<number>>(() => new Set());

  const summaryGroups = useMemo(() => groupStockSummary(summary.data ?? []), [summary.data]);

  function toggleProduct(id: number) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function exportCurrentPdf() {
    try {
      if (tab === "summary" && summary.data) await downloadStockSummaryPdf(summary.data);
      if (tab === "low" && low.data) await downloadLowStockPdf(low.data);
      if (tab === "log" && log.data) await downloadStockLogPdf(log.data);
    } catch (e) {
      console.error(e);
    }
  }

  const canExport =
    (tab === "summary" && (summary.data?.length ?? 0) > 0) ||
    (tab === "low" && (low.data?.length ?? 0) > 0) ||
    (tab === "log" && (log.data?.items.length ?? 0) > 0);

  const summaryCount = summary.data?.length ?? 0;
  const lowCount = low.data?.length ?? 0;
  const logCount = log.data?.items.length ?? 0;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Отчёты"
        description="Сводки и журнал движений остатков. PDF строится из уже загруженных данных."
      />

      <Card className="border-muted bg-muted/30">
        <CardHeader className="py-3">
          <CardTitle className="text-sm font-medium">Политика данных</CardTitle>
          <CardDescription className="text-xs leading-relaxed">{REPORTS_GOVERNANCE_HINT}</CardDescription>
        </CardHeader>
      </Card>

      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button type="button" size="sm" variant="secondary" disabled={!canExport} onClick={() => exportCurrentPdf()}>
          <FileDown className="h-4 w-4" />
          Скачать PDF
        </Button>
      </div>

      <Tabs value={tab} onValueChange={setTab} className="w-full">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-muted/60 p-1 md:inline-flex md:w-auto">
          <TabsTrigger value="summary">Сводка остатков</TabsTrigger>
          <TabsTrigger value="low">Низкий остаток</TabsTrigger>
          <TabsTrigger value="log">Журнал движений</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="mt-4 space-y-2">
          <ReportBody pending={summary.isPending} error={summary.isError ? summary.error : undefined}>
            <p className="text-sm text-muted-foreground">
              По товарам: {summaryGroups.length} · строк в разбивке по складам: {summaryCount}
            </p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[1%]" />
                  <TableHead>SKU</TableHead>
                  <TableHead>Товар</TableHead>
                  <TableHead className="text-right">Склады</TableHead>
                  <TableHead className="text-right tabular-nums">Всего, шт.</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {summaryGroups.map((g) => {
                  const open = expanded.has(g.product_id);
                  return (
                    <Fragment key={g.product_id}>
                      <TableRow
                        className="cursor-pointer bg-muted/25 font-medium hover:bg-slate-100 dark:hover:bg-muted/40"
                        onClick={() => toggleProduct(g.product_id)}
                      >
                        <TableCell className="w-10 pr-0">
                          <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-expanded={open}>
                            {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </Button>
                        </TableCell>
                        <TableCell className="font-mono text-xs">{g.sku}</TableCell>
                        <TableCell>{g.product_name}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{ruWarehouses(g.lines.length)}</TableCell>
                        <TableCell className="text-right tabular-nums">{g.totalQty}</TableCell>
                      </TableRow>
                      {open &&
                        g.lines.map((line) => (
                          <TableRow key={`${g.product_id}-${line.warehouse_id}`} className="bg-background">
                            <TableCell />
                            <TableCell colSpan={2} className="pl-8 text-muted-foreground">
                              <span className="mr-2 font-mono text-xs text-muted-foreground/80">└</span>
                              {line.warehouse_name}
                            </TableCell>
                            <TableCell />
                            <TableCell className="text-right tabular-nums text-muted-foreground">{line.quantity}</TableCell>
                          </TableRow>
                        ))}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
            {summaryCount === 0 && !summary.isPending && (
              <EmptyState
                icon={BarChart3}
                title="Нет данных для сводки"
                description="После появления остатков по складам таблица заполнится автоматически."
              />
            )}
            {summaryCount > 0 && (
              <p className="text-xs text-muted-foreground">Показано {summaryCount} строк по складам</p>
            )}
          </ReportBody>
        </TabsContent>

        <TabsContent value="low" className="mt-4 space-y-2">
          <ReportBody pending={low.isPending} error={low.isError ? low.error : undefined}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Название</TableHead>
                  <TableHead className="text-right tabular-nums">min</TableHead>
                  <TableHead className="text-right tabular-nums">всего</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(low.data ?? []).map((r) => (
                  <TableRow key={r.product_id}>
                    <TableCell className="font-mono text-xs">{r.sku}</TableCell>
                    <TableCell>{r.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.min_stock}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.total_quantity}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {lowCount === 0 && !low.isPending && (
              <EmptyState
                icon={BarChart3}
                title="Предупреждений нет"
                description="Все позиции выше минимального остатка или min_stock ещё не задан."
              />
            )}
            {lowCount > 0 && <p className="text-xs text-muted-foreground">Показано {lowCount} записей</p>}
          </ReportBody>
        </TabsContent>

        <TabsContent value="log" className="mt-4 space-y-2">
          <ReportBody pending={log.isPending} error={log.isError ? log.error : undefined}>
            <p className="text-sm text-muted-foreground">Всего в журнале: {log.data?.total ?? "—"}</p>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Время</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Товар</TableHead>
                  <TableHead>Склад</TableHead>
                  <TableHead className="text-right tabular-nums">Δ</TableHead>
                  <TableHead>Операция</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(log.data?.items ?? []).map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap text-xs">{r.changed_at}</TableCell>
                    <TableCell className="font-mono text-xs">{r.sku || "—"}</TableCell>
                    <TableCell>{r.product_name || `Товар #${r.product_id}`}</TableCell>
                    <TableCell>{r.warehouse_name || `Склад #${r.warehouse_id}`}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.change}</TableCell>
                    <TableCell>{stockLogOperationRu(r.operation)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {logCount === 0 && !log.isPending && (
              <EmptyState
                icon={BarChart3}
                title="Журнал пуст"
                description="Здесь появятся операции приёмки и отгрузок, меняющие остатки."
              />
            )}
            {logCount > 0 && <p className="text-xs text-muted-foreground">Показано {logCount} записей</p>}
          </ReportBody>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ReportBody({
  pending,
  error,
  children,
}: {
  pending: boolean;
  error?: unknown;
  children: ReactNode;
}) {
  if (pending) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    );
  }
  if (error != null) return <p className="text-destructive">{String(error)}</p>;
  return <div className="space-y-2">{children}</div>;
}
