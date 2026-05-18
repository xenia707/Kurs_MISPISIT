/**
 * Отгрузки: создание черновика, список + карточка справа на широком экране, одна кнопка проведения (POST ship).
 */
import { Ship } from "lucide-react";
import { useForm } from "react-hook-form";
import { useMemo, useState } from "react";
import type { ShipmentDetail } from "@/features/shipments/api/use-shipment-detail";
import { useShipmentDetail } from "@/features/shipments/api/use-shipment-detail";
import {
  useCreateShipment,
  usePatchShipment,
  useShipShipment,
} from "@/features/shipments/api/use-shipment-mutations";
import { useShipmentsList } from "@/features/shipments/api/use-shipments-list";
import { useProductsList } from "@/features/products/api/use-products";
import { useWarehousesList } from "@/features/warehouses/api/use-warehouses-list";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { EmptyState } from "@/shared/ui/empty-state";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { PageHeader } from "@/shared/ui/page-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { StatusBadge } from "@/shared/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/table";
import { useAllowWrites, WriteGateNotice } from "@/shared/ui/write-gate";
import type { ShipmentRow } from "@/features/shipments/api/use-shipments-list";
import { useScrollEditPanelIntoView } from "@/shared/lib/use-scroll-edit-panel";
import { formatDateTimeRu, toDatetimeLocalInputValue } from "@/shared/lib/format-datetime-local";

type CreateForm = {
  warehouse_id: string;
  recipient: string;
  product_id: string;
  quantity: string;
  planned_shipment_at: string;
};

const SHIPMENT_STATUS_RU: Record<string, string> = {
  draft: "Черновик",
  confirmed: "К отгрузке",
  shipped: "Отгружена",
  cancelled: "Отменена",
};

/** По умолчанию — сегодня 10:00 локальное время (план для обзора; проведение не привязано к этой дате). */
function defaultPlannedLocal(): string {
  const d = new Date();
  d.setHours(10, 0, 0, 0);
  return toDatetimeLocalInputValue(d);
}

export function ShipmentsPage() {
  const allow = useAllowWrites();
  const { data, isPending, isError, error } = useShipmentsList();
  const { data: warehouses } = useWarehousesList();
  const { data: products } = useProductsList();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const detail = useShipmentDetail(selectedId);
  const create = useCreateShipment();

  const form = useForm<CreateForm>({
    defaultValues: useMemo(
      () => ({
        warehouse_id: "",
        recipient: "Получатель",
        product_id: "",
        quantity: "1",
        planned_shipment_at: defaultPlannedLocal(),
      }),
      [],
    ),
  });

  const rows = data ?? [];
  const detailPanelRef = useScrollEditPanelIntoView(selectedId);

  const productNameById = useMemo(
    () => Object.fromEntries((products ?? []).map((p) => [p.id, p.name] as const)),
    [products],
  );
  const warehouseLabelById = useMemo(
    () =>
      Object.fromEntries(
        (warehouses ?? []).map((w) => {
          const extra = w.city ? ` (${w.city})` : "";
          return [w.id, `${w.name}${extra}`] as const;
        }),
      ),
    [warehouses],
  );

  return (
    <div className="space-y-3">
      <PageHeader
        title="Отгрузки"
        description="Исходящие отгрузки: одна операция проведёт списание со склада. Плановая дата — для подсказки и блока «не отгружено» на главной (факт — дата после проведения)."
      />

      <WriteGateNotice />

      <Card>
        <CardHeader>
          <CardTitle>Новая отгрузка (одна позиция)</CardTitle>
          <CardDescription>
            Укажите склад, товар, количество, получателя и плановую дату (для обзора на главной). После создания
            откройте карточку справа и нажмите «Провести отгрузку» — списание со склада и статус «Отгружена».
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid max-w-4xl gap-3 sm:grid-cols-2 lg:grid-cols-3"
            onSubmit={form.handleSubmit((v) => {
              const wid = Number(v.warehouse_id);
              const pid = Number(v.product_id);
              if (!wid || !pid) {
                form.setError("warehouse_id", { message: "Выберите склад и товар из списков." });
                return;
              }
              const planned = new Date(v.planned_shipment_at);
              if (Number.isNaN(planned.getTime())) {
                form.setError("planned_shipment_at", { message: "Укажите корректную дату и время." });
                return;
              }
              create.mutate(
                {
                  warehouse_id: wid,
                  recipient: v.recipient.trim() || "Получатель",
                  planned_shipment_at: planned.toISOString(),
                  items: [
                    {
                      product_id: pid,
                      quantity: Math.max(1, Math.trunc(Number(v.quantity) || 1)),
                    },
                  ],
                },
                {
                  onSuccess: (d) => {
                    form.reset({
                      warehouse_id: "",
                      recipient: "Получатель",
                      product_id: "",
                      quantity: "1",
                      planned_shipment_at: defaultPlannedLocal(),
                    });
                    setSelectedId(d.id);
                  },
                },
              );
            })}
          >
            <div className="space-y-2">
              <Label htmlFor="sh-warehouse">Склад</Label>
              <select
                id="sh-warehouse"
                disabled={!allow}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...form.register("warehouse_id", { required: true })}
              >
                <option value="">— выберите склад —</option>
                {(warehouses ?? []).map((w) => {
                  const extra = w.city ? ` (${w.city})` : "";
                  return (
                    <option key={w.id} value={w.id}>
                      {w.name}
                      {extra}
                    </option>
                  );
                })}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sh-product">Товар</Label>
              <select
                id="sh-product"
                disabled={!allow}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                {...form.register("product_id", { required: true })}
              >
                <option value="">— выберите товар —</option>
                {(products ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="sh-qty">Количество</Label>
              <Input id="sh-qty" disabled={!allow} type="number" min={1} {...form.register("quantity")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sh-plan">Плановая дата и время отгрузки</Label>
              <Input
                id="sh-plan"
                disabled={!allow}
                type="datetime-local"
                {...form.register("planned_shipment_at", { required: true })}
              />
              <p className="text-xs text-muted-foreground">
                План для календаря и списка на главной; не блокирует проведение. Фактическая дата — в момент кнопки
                «Провести отгрузку».
              </p>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="sh-recipient">Получатель (текст для накладной)</Label>
              <Input id="sh-recipient" disabled={!allow} {...form.register("recipient")} />
            </div>
            <div>
              <Button type="submit" disabled={!allow || create.isPending}>
                Создать черновик
              </Button>
            </div>
          </form>
          {form.formState.errors.warehouse_id && (
            <p className="mt-2 text-sm text-destructive">
              {form.formState.errors.warehouse_id.message}
            </p>
          )}
          {form.formState.errors.planned_shipment_at && (
            <p className="mt-2 text-sm text-destructive">
              {form.formState.errors.planned_shipment_at.message}
            </p>
          )}
          {create.isError && (
            <p className="mt-2 text-sm text-destructive">{String(create.error)}</p>
          )}
        </CardContent>
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_min(100%,380px)] xl:grid-cols-[minmax(0,1fr)_420px]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>{isPending ? "Отгрузки" : `Отгрузки (${rows.length})`}</CardTitle>
            <CardDescription className="text-xs lg:hidden">
              На широком экране карточка выбранной отгрузки открывается справа.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isPending && (
              <div className="space-y-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            )}
            {isError && <p className="text-destructive">{String(error)}</p>}
            {!isPending && !isError && rows.length === 0 && (
              <EmptyState
                icon={Ship}
                title="Отгрузок пока нет"
                description="Создайте черновик формой выше и проведите отгрузку в карточке справа."
              />
            )}
            {!isPending && !isError && rows.length > 0 && (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>№</TableHead>
                      <TableHead>Склад</TableHead>
                      <TableHead>Получатель</TableHead>
                      <TableHead>Статус</TableHead>
                      <TableHead>План</TableHead>
                      <TableHead>Факт</TableHead>
                      <TableHead className="w-[1%]" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((s: ShipmentRow) => (
                      <TableRow key={s.id}>
                        <TableCell>{s.id}</TableCell>
                        <TableCell>
                          {warehouseLabelById[s.warehouse_id] ?? `Склад №${s.warehouse_id}`}
                        </TableCell>
                        <TableCell className="max-w-[10rem] truncate">{s.recipient}</TableCell>
                        <TableCell>
                          <StatusBadge
                            status={s.status}
                            kind="shipment"
                            label={SHIPMENT_STATUS_RU[s.status] ?? s.status}
                          />
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs">
                          {formatDateTimeRu(s.planned_shipment_at)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs">
                          {s.shipped_at ? formatDateTimeRu(s.shipped_at) : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant={selectedId === s.id ? "default" : "outline"}
                            size="sm"
                            onClick={() => setSelectedId(s.id)}
                          >
                            Деталь
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            {!isPending && !isError && rows.length > 0 && (
              <p className="text-xs text-muted-foreground">Показано {rows.length} записей</p>
            )}
          </CardContent>
        </Card>

        <aside className="min-w-0 space-y-3 lg:sticky lg:top-4 lg:self-start">
          {selectedId != null ? (
            <Card
              ref={detailPanelRef}
              className="scroll-mt-4 ring-2 ring-primary/15 transition-shadow duration-300"
            >
              <CardHeader>
                <CardTitle>Отгрузка №{selectedId}</CardTitle>
                <CardDescription>
                  Позиции, правки до проведения и одна кнопка списания. План — для главной страницы; учётный факт —
                  дата «Отгружена».
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {detail.isPending && <p className="text-muted-foreground">Загрузка…</p>}
                {detail.isError && <p className="text-destructive">{String(detail.error)}</p>}
                {detail.data && (
                  <>
                    <div className="grid gap-1 text-sm">
                      <div>
                        <span className="text-muted-foreground">План:</span>{" "}
                        {formatDateTimeRu(detail.data.planned_shipment_at)}
                      </div>
                      <div>
                        <span className="text-muted-foreground">Факт отгрузки:</span>{" "}
                        {detail.data.shipped_at
                          ? formatDateTimeRu(detail.data.shipped_at)
                          : "ещё не проводилась"}
                      </div>
                    </div>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-24">Строка</TableHead>
                          <TableHead>Товар</TableHead>
                          <TableHead className="text-right">Количество</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {detail.data.items.map((it) => (
                          <TableRow key={it.id}>
                            <TableCell className="text-muted-foreground">№{it.id}</TableCell>
                            <TableCell className="font-medium">
                              {productNameById[it.product_id] ?? `Товар №${it.product_id}`}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{it.quantity}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>

                    {allow && (
                      <ShipmentDetailActions
                        key={`${selectedId}-${detail.dataUpdatedAt}`}
                        shipmentId={selectedId}
                        snapshot={detail.data}
                      />
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card className="border-dashed border-muted-foreground/25 bg-muted/20">
              <CardHeader className="pb-2">
                <CardTitle className="text-base text-muted-foreground">Карточка отгрузки</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">
                Выберите строку в таблице слева — здесь появятся позиции и кнопка проведения.
              </CardContent>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}

function ShipmentDetailActions({
  shipmentId,
  snapshot,
}: {
  shipmentId: number;
  snapshot: ShipmentDetail;
}) {
  const patchSh = usePatchShipment();
  const shipIt = useShipShipment();

  const patchForm = useForm<{ recipient: string; planned_shipment_at: string }>({
    defaultValues: {
      recipient: snapshot.recipient,
      planned_shipment_at: toDatetimeLocalInputValue(snapshot.planned_shipment_at),
    },
  });

  const finished = snapshot.status === "shipped" || snapshot.status === "cancelled";

  const saveRecipientAndPlan = patchForm.handleSubmit((v) => {
    const pl = new Date(v.planned_shipment_at);
    if (Number.isNaN(pl.getTime())) {
      patchForm.setError("planned_shipment_at", {
        message: "Укажите корректную дату и время.",
      });
      return;
    }
    patchSh.mutate({
      id: shipmentId,
      body: {
        recipient: v.recipient.trim() || snapshot.recipient,
        planned_shipment_at: pl.toISOString(),
      },
    });
  });

  if (finished) {
    const note =
      snapshot.status === "shipped"
        ? " Документ проведён: остатки списаны, дата указана как «Факт отгрузки»."
        : " Отгрузка отменена без списания.";
    return (
      <p className="border-t pt-4 text-sm text-muted-foreground">
        Статус «{SHIPMENT_STATUS_RU[snapshot.status] ?? snapshot.status}». Редактирование недоступно.{note}
      </p>
    );
  }

  return (
    <div className="space-y-4 border-t pt-4">
      <form className="max-w-lg space-y-3" onSubmit={saveRecipientAndPlan}>
        <p className="text-sm font-medium text-foreground">Получатель и план (необязательно перед проведением)</p>
        <p className="text-xs text-muted-foreground">
          Плановая дата — для справки и раздела на главной «ещё не отгружено»; провести можно в любой день. На главной в
          счётчике «Сегодня» попадают только <strong className="text-foreground">уже проведённые</strong> отгрузки (по
          фактической дате).
        </p>
        <div className="space-y-2">
          <Label htmlFor="patch-recipient">Получатель</Label>
          <Input id="patch-recipient" {...patchForm.register("recipient")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="patch-plan">Плановая дата и время отгрузки</Label>
          <Input
            id="patch-plan"
            type="datetime-local"
            {...patchForm.register("planned_shipment_at", { required: true })}
          />
          {patchForm.formState.errors.planned_shipment_at && (
            <p className="text-xs text-destructive">
              {patchForm.formState.errors.planned_shipment_at.message}
            </p>
          )}
        </div>
        <Button type="submit" variant="outline" size="sm" disabled={patchSh.isPending || shipIt.isPending}>
          Сохранить получателя и план
        </Button>
      </form>

      <div className="space-y-2">
        <Button
          type="button"
          disabled={shipIt.isPending || patchSh.isPending}
          onClick={() => shipIt.mutate(shipmentId)}
        >
          Провести отгрузку (списать со склада)
        </Button>
        <p className="text-xs text-muted-foreground">
          Одно действие: списание по строкам, статус «Отгружена», фиксируется дата списания. Отдельно «подтверждать» не
          нужно.
        </p>
        {shipIt.isError && (
          <p className="text-sm text-destructive">{String(shipIt.error)}</p>
        )}
      </div>

      <div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
          disabled={patchSh.isPending || shipIt.isPending}
          onClick={() => patchSh.mutate({ id: shipmentId, body: { status: "cancelled" } })}
        >
          Отменить документ
        </Button>
        <p className="mt-1 text-xs text-muted-foreground">Без списания склада.</p>
      </div>

      {patchSh.isError && (
        <p className="text-sm text-destructive">{String(patchSh.error)}</p>
      )}
    </div>
  );
}
