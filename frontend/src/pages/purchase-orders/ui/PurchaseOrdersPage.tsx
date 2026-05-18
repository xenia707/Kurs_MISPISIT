/**
 * Страница заказов поставщику: список, создание (одна позиция), деталь GET, PATCH статуса, POST receive.
 *
 * Блок детали с ``key={orderId + dataUpdatedAt}`` пересоздаётся после refetch без ``useEffect``.
 * refetch TanStack Query формы пересоздавались без ``useEffect`` и без ``eslint-disable``.
 */
import { ClipboardList } from "lucide-react";
import { useForm } from "react-hook-form";
import { useEffect, useMemo, useState } from "react";
import { useProductsList } from "@/features/products/api/use-products";
import type { PurchaseOrderDetail } from "@/features/purchase-orders/api/use-purchase-order-detail";
import { usePurchaseOrderDetail } from "@/features/purchase-orders/api/use-purchase-order-detail";
import {
  useCreatePurchaseOrder,
  usePatchPurchaseOrder,
  useReceivePurchaseOrder,
} from "@/features/purchase-orders/api/use-purchase-order-mutations";
import { usePurchaseOrdersList } from "@/features/purchase-orders/api/use-purchase-orders-list";
import { useSuppliersList } from "@/features/suppliers/api/use-suppliers-list";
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
import type { PurchaseOrderRow } from "@/features/purchase-orders/api/use-purchase-orders-list";
import { useScrollEditPanelIntoView } from "@/shared/lib/use-scroll-edit-panel";
import { normCityKey } from "@/shared/lib/city-key";
import { purchaseOrderProgressLabel } from "@/features/purchase-orders/lib/purchase-order-status-ru";

type CreateForm = {
  supplier_id: string;
  warehouse_id: string;
  product_id: string;
  quantity: string;
  unit_price: string;
};

export function PurchaseOrdersPage() {
  const allow = useAllowWrites();
  const { data, isPending, isError, error } = usePurchaseOrdersList();
  const { data: suppliers } = useSuppliersList();
  const { data: warehouses } = useWarehousesList();
  const { data: products } = useProductsList();
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const detail = usePurchaseOrderDetail(selectedId);
  const create = useCreatePurchaseOrder();

  const form = useForm<CreateForm>({
    defaultValues: {
      supplier_id: "",
      warehouse_id: "",
      product_id: "",
      quantity: "1",
      unit_price: "0",
    },
  });

  const supplierWatch = form.watch("supplier_id");
  const warehouseWatch = form.watch("warehouse_id");
  const productWatch = form.watch("product_id");
  const supplierIdNum = Number(supplierWatch) || 0;
  const warehouseIdNum = Number(warehouseWatch) || 0;
  const productIdNum = Number(productWatch) || 0;

  const selectedSupplier = useMemo(
    () => suppliers?.find((s) => s.id === supplierIdNum),
    [suppliers, supplierIdNum],
  );
  const selectedProduct = useMemo(
    () => products?.find((p) => p.id === productIdNum),
    [products, productIdNum],
  );

  const supplierOptions = useMemo(() => {
    if (!suppliers) return [];
    const catId = selectedProduct?.category_id;
    if (!catId) return suppliers;
    return suppliers.filter(
      (s) => !s.category_ids?.length || s.category_ids.includes(catId),
    );
  }, [suppliers, selectedProduct?.category_id]);

  const productOptions = useMemo(() => {
    if (!products) return [];
    if (!supplierIdNum || !selectedSupplier?.category_ids?.length) return products;
    const allowed = new Set(selectedSupplier.category_ids);
    return products.filter((p) => allowed.has(p.category_id));
  }, [products, supplierIdNum, selectedSupplier]);

  const warehouseOptions = useMemo(() => {
    if (!warehouses) return [];
    if (!supplierIdNum || !selectedSupplier?.service_cities?.length) return warehouses;
    const keys = new Set(selectedSupplier.service_cities.map((c) => normCityKey(c)));
    return warehouses.filter((w) => {
      const c = w.city?.trim();
      if (!c) return false;
      return keys.has(normCityKey(c));
    });
  }, [warehouses, supplierIdNum, selectedSupplier]);

  useEffect(() => {
    if (!supplierIdNum) return;
    if (!supplierOptions.some((s) => s.id === supplierIdNum)) {
      form.setValue("supplier_id", "");
    }
  }, [supplierOptions, supplierIdNum, form]);

  useEffect(() => {
    if (!productIdNum) return;
    if (!productOptions.some((p) => p.id === productIdNum)) {
      form.setValue("product_id", "");
    }
  }, [productOptions, productIdNum, form]);

  useEffect(() => {
    if (!warehouseIdNum) return;
    if (!warehouseOptions.some((w) => w.id === warehouseIdNum)) {
      form.setValue("warehouse_id", "");
    }
  }, [warehouseOptions, warehouseIdNum, form]);

  const rows = data ?? [];
  const supplierNameById = useMemo(
    () => Object.fromEntries((suppliers ?? []).map((s) => [s.id, s.name] as const)),
    [suppliers],
  );
  const warehouseLabelById = useMemo(
    () =>
      Object.fromEntries(
        (warehouses ?? []).map((w) => {
          const extra = w.city ? ` · ${w.city}` : "";
          return [w.id, `${w.name}${extra}`] as const;
        }),
      ),
    [warehouses],
  );
  const productNameById = useMemo(
    () => Object.fromEntries((products ?? []).map((p) => [p.id, p.name] as const)),
    [products],
  );
  const detailPanelRef = useScrollEditPanelIntoView(selectedId);

  return (
    <div className="space-y-3">
      <PageHeader
        title="Заказы поставщикам"
        description="Создание заказа, смена статуса и приёмка на склад."
      />

      <WriteGateNotice />

      <Card>
        <CardHeader>
          <CardTitle>Новый заказ (одна позиция)</CardTitle>
          <CardDescription>
            Укажите поставщика, склад и товар из справочников (или оставьте подсказки по умолчанию, если они есть).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid max-w-4xl gap-3 sm:grid-cols-2 lg:grid-cols-3"
            onSubmit={form.handleSubmit((v) => {
              const sid = Number(v.supplier_id);
              const wid = Number(v.warehouse_id);
              const pid = Number(v.product_id);
              if (!sid || !wid || !pid) {
                form.setError("supplier_id", {
                  message: "Выберите поставщика, склад и товар",
                });
                return;
              }
              create.mutate(
                {
                  supplier_id: sid,
                  warehouse_id: wid,
                  items: [
                    {
                      product_id: pid,
                      quantity: Math.max(1, Math.trunc(Number(v.quantity) || 1)),
                      unit_price: v.unit_price.trim() || "0",
                    },
                  ],
                },
                {
                  onSuccess: (d) => {
                    form.reset();
                    setSelectedId(d.id);
                  },
                },
              );
            })}
          >
            <div className="space-y-2">
              <Label>Поставщик</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                disabled={!allow}
                {...form.register("supplier_id", { required: true })}
              >
                <option value="">— выберите —</option>
                {supplierOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Склад</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                disabled={!allow}
                {...form.register("warehouse_id", { required: true })}
              >
                <option value="">— выберите —</option>
                {warehouseOptions.map((w) => {
                  const extra = w.city ? ` (${w.city})` : "";
                  return (
                    <option key={w.id} value={w.id}>
                      {w.name}
                      {extra}
                    </option>
                  );
                })}
              </select>
              {Boolean(selectedSupplier?.service_cities?.length) && (
                <p className="text-xs text-muted-foreground">
                  Для этого поставщика показаны склады с городом из списка обслуживания.
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Товар</Label>
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                disabled={!allow}
                {...form.register("product_id", { required: true })}
              >
                <option value="">— выберите —</option>
                {productOptions.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </select>
              {Boolean(selectedSupplier?.category_ids?.length) && (
                <p className="text-xs text-muted-foreground">
                  Учтены только категории, с которыми работает выбранный поставщик.
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Количество</Label>
              <Input disabled={!allow} type="number" {...form.register("quantity")} />
            </div>
            <div className="space-y-2">
              <Label>Цена за единицу</Label>
              <Input disabled={!allow} {...form.register("unit_price")} />
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={!allow || create.isPending}>
                Создать
              </Button>
            </div>
          </form>
          {form.formState.errors.supplier_id && (
            <p className="mt-2 text-sm text-destructive">
              {form.formState.errors.supplier_id.message}
            </p>
          )}
          {create.isError && (
            <p className="mt-2 text-sm text-destructive">{String(create.error)}</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{isPending ? "Заказы поставщикам" : `Заказы поставщикам (${rows.length})`}</CardTitle>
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
              icon={ClipboardList}
              title="Заказов пока нет"
              description="Создайте первый заказ формой выше или выберите поставщика, склад и товар."
            />
          )}
          {!isPending && !isError && rows.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Поставщик</TableHead>
                  <TableHead>Склад</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead>Приёмка</TableHead>
                  <TableHead className="w-[1%]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((o: PurchaseOrderRow) => (
                  <TableRow key={o.id}>
                    <TableCell>{o.id}</TableCell>
                    <TableCell>{supplierNameById[o.supplier_id] ?? o.supplier_id}</TableCell>
                    <TableCell>{warehouseLabelById[o.warehouse_id] ?? o.warehouse_id}</TableCell>
                    <TableCell>
                      <StatusBadge
                        status={o.status}
                        kind="purchase"
                        label={purchaseOrderProgressLabel({
                          status: o.status,
                          orderedUnits: o.ordered_units ?? 0,
                          receivedUnits: o.received_units ?? 0,
                        })}
                      />
                    </TableCell>
                    <TableCell>{o.received_at ?? "—"}</TableCell>
                    <TableCell className="text-right">
                      <Button
                        type="button"
                        variant={selectedId === o.id ? "default" : "outline"}
                        size="sm"
                        onClick={() => setSelectedId(o.id)}
                      >
                        Деталь
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {!isPending && !isError && rows.length > 0 && (
            <p className="text-xs text-muted-foreground">Показано {rows.length} записей</p>
          )}
        </CardContent>
      </Card>

      {selectedId != null && (
        <Card
          ref={detailPanelRef}
          className="scroll-mt-4 ring-2 ring-primary/15 transition-shadow duration-300"
        >
          <CardHeader>
            <CardTitle>Заказ #{selectedId}</CardTitle>
            <CardDescription>
              Позиции заказа и приёмка на склад. Полностью принятый заказ нельзя изменить.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {detail.isPending && <p className="text-muted-foreground">Загрузка детали…</p>}
            {detail.isError && (
              <p className="text-destructive">{String(detail.error)}</p>
            )}
            {detail.data && (
              <PurchaseOrderDetailBody
                key={`${selectedId}-${detail.dataUpdatedAt}`}
                orderId={selectedId}
                snapshot={detail.data}
                allow={allow}
                productNameById={productNameById}
              />
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

/** Таблица позиций и приёмка: после полного прихода статус «Принят на склад», правки блокируются. */
function PurchaseOrderDetailBody({
  orderId,
  snapshot,
  allow,
  productNameById,
}: {
  orderId: number;
  snapshot: PurchaseOrderDetail;
  allow: boolean;
  productNameById: Record<number, string>;
}) {
  const patchPo = usePatchPurchaseOrder();
  const receive = useReceivePurchaseOrder();

  const [accepted, setAccepted] = useState<Record<number, number>>(() =>
    Object.fromEntries(snapshot.items.map((i) => [i.id, i.received_quantity])),
  );

  const editable = allow && snapshot.status !== "received" && snapshot.status !== "cancelled";

  const buildReceivePayload = () =>
    snapshot.items.map((it) => {
      const raw = accepted[it.id];
      const n =
        typeof raw === "number" && !Number.isNaN(raw)
          ? raw
          : Math.trunc(Number(raw) || 0);
      const clamped = Math.min(it.quantity, Math.max(it.received_quantity, n));
      return { purchase_item_id: it.id, received_quantity: clamped };
    });

  const submitReceive = () => {
    receive.mutate({ id: orderId, items: buildReceivePayload() });
  };

  const fillAllOrdered = () => {
    setAccepted((prev) => {
      const next = { ...prev };
      for (const it of snapshot.items) next[it.id] = it.quantity;
      return next;
    });
  };

  const orderedSum =
    snapshot.ordered_units ?? snapshot.items.reduce((a, i) => a + i.quantity, 0);
  const receivedSum =
    snapshot.received_units ?? snapshot.items.reduce((a, i) => a + i.received_quantity, 0);
  const hasAnyReceipt = snapshot.items.some((i) => i.received_quantity > 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm text-muted-foreground">Статус заказа:</span>
        <StatusBadge
          status={snapshot.status}
          kind="purchase"
          label={purchaseOrderProgressLabel({
            status: snapshot.status,
            orderedUnits: orderedSum,
            receivedUnits: receivedSum,
          })}
        />
      </div>

      {snapshot.status === "received" && (
        <p className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-950 dark:text-emerald-50">
          Заказ полностью принят на склад ({receivedSum} из {orderedSum} шт.). Изменить заказ или приёмку
          нельзя.
        </p>
      )}
      {snapshot.status === "cancelled" && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm">
          Заказ отменён. Приёмка недоступна.
        </p>
      )}
      {snapshot.status === "sent" && hasAnyReceipt && receivedSum < orderedSum && (
        <p className="rounded-md border border-sky-500/25 bg-sky-500/10 px-3 py-2 text-sm">
          Принято на склад {receivedSum} из {orderedSum} шт. Дозаполните количества и зафиксируйте приёмку
          ещё раз — на склад уйдёт только прирост к уже принятому.
        </p>
      )}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-24">Строка</TableHead>
            <TableHead>Товар</TableHead>
            <TableHead className="w-28 text-right">Заказано</TableHead>
            <TableHead className="min-w-[9rem] text-right">Принято на склад</TableHead>
            <TableHead className="w-28 text-right">Цена за ед.</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {snapshot.items.map((it) => {
            const name = productNameById[it.product_id] ?? `Товар №${it.product_id}`;
            return (
              <TableRow key={it.id}>
                <TableCell className="text-muted-foreground">№{it.id}</TableCell>
                <TableCell>
                  <span className="font-medium">{name}</span>
                </TableCell>
                <TableCell className="text-right tabular-nums">{it.quantity}</TableCell>
                <TableCell className="text-right">
                  {editable ? (
                    <Input
                      className="ml-auto w-24 text-right tabular-nums"
                      type="number"
                      min={it.received_quantity}
                      max={it.quantity}
                      disabled={receive.isPending}
                      value={accepted[it.id] ?? it.received_quantity}
                      onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === "") {
                          setAccepted((prev) => ({ ...prev, [it.id]: it.received_quantity }));
                          return;
                        }
                        setAccepted((prev) => ({ ...prev, [it.id]: Math.trunc(Number(raw)) }));
                      }}
                    />
                  ) : (
                    <span className="tabular-nums">{it.received_quantity}</span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums">{it.unit_price}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {editable && (
        <div className="space-y-3 border-t pt-4">
          <p className="text-sm text-muted-foreground">
            В колонке «Принято на склад» укажите накопленное количество по каждой строке — не ниже уже
            зафиксированного на сервере и не выше заказанного. Нажмите «Зафиксировать приёмку на складе»: на
            остатки и в журнал попадёт только прирост. Когда по всем строкам будет принято полностью, статус
            станет «Принят на склад».
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" disabled={receive.isPending} onClick={fillAllOrdered}>
              Подставить заказанные количества
            </Button>
            <span className="text-xs text-muted-foreground">
              Заполняет поля «Принято» значениями из «Заказано»; сохранение — кнопкой справа.
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={receive.isPending} onClick={submitReceive}>
              Зафиксировать приёмку на складе
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={patchPo.isPending || receive.isPending || hasAnyReceipt}
              title={
                hasAnyReceipt
                  ? "Отмена возможна только пока товар ещё не принимали на склад"
                  : undefined
              }
              onClick={() => patchPo.mutate({ id: orderId, body: { status: "cancelled" } })}
            >
              Отменить заказ
            </Button>
          </div>
          {receive.isError && (
            <p className="text-sm text-destructive">{String(receive.error)}</p>
          )}
          {patchPo.isError && (
            <p className="text-sm text-destructive">{String(patchPo.error)}</p>
          )}
        </div>
      )}
    </div>
  );
}
