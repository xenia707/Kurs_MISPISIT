import { useForm } from "react-hook-form";
import { useEffect, useState } from "react";
import {
  useCreateWarehouse,
  usePatchWarehouse,
} from "@/features/warehouses/api/use-warehouse-mutations";
import { useWarehousesList } from "@/features/warehouses/api/use-warehouses-list";
import { RowEditButton } from "@/shared/ui/row-edit-button";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { PageHeader } from "@/shared/ui/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/table";
import { useAllowWrites, WriteGateNotice } from "@/shared/ui/write-gate";
import type { WarehouseRow } from "@/features/warehouses/api/use-warehouses-list";
import { useScrollEditPanelIntoView } from "@/shared/lib/use-scroll-edit-panel";

type CreateForm = { name: string; address: string; city: string; capacity: string };

export function WarehousesPage() {
  const allow = useAllowWrites();
  const { data, isPending, isError, error } = useWarehousesList();
  const create = useCreateWarehouse();
  const patch = usePatchWarehouse();
  const [editId, setEditId] = useState<number | null>(null);

  useEffect(() => {
    if (!allow) setEditId(null);
  }, [allow]);

  const form = useForm<CreateForm>({
    defaultValues: { name: "", address: "", city: "", capacity: "" },
  });

  const editForm = useForm<{ name: string; address: string; city: string; capacity: string }>({
    defaultValues: { name: "", address: "", city: "", capacity: "" },
  });

  const rows = data ?? [];
  const editing = rows.find((w) => w.id === editId);
  const editPanelRef = useScrollEditPanelIntoView(editId);

  return (
    <div className="space-y-3">
      <PageHeader
        title="Склады"
        description="Справочник складов. Остатки по каждому складу смотрите в разделе «Остатки» и в отчётах."
      />

      <WriteGateNotice />

      <Card className="border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Новый склад</CardTitle>
          <CardDescription>Название, адрес и вместимость для планирования и отчётов по площадкам.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="flex max-w-2xl flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end"
            onSubmit={form.handleSubmit((v) =>
              create.mutate(
                {
                  name: v.name.trim(),
                  address: v.address.trim() === "" ? null : v.address.trim(),
                  city: v.city.trim() === "" ? null : v.city.trim(),
                  capacity: v.capacity.trim() === "" ? null : Math.trunc(Number(v.capacity)),
                },
                { onSuccess: () => form.reset() },
              ),
            )}
          >
            <div className="min-w-[10rem] flex-1 space-y-2">
              <Label>Название</Label>
              <Input disabled={!allow} {...form.register("name", { required: true })} />
            </div>
            <div className="min-w-[10rem] flex-1 space-y-2">
              <Label>Адрес</Label>
              <Input disabled={!allow} {...form.register("address")} />
            </div>
            <div className="min-w-[8rem] flex-1 space-y-2">
              <Label>Город</Label>
              <Input disabled={!allow} placeholder="Для сопоставления с поставщиком" {...form.register("city")} />
            </div>
            <div className="w-28 space-y-2">
              <Label>Вместимость</Label>
              <Input disabled={!allow} type="number" {...form.register("capacity")} />
            </div>
            <Button type="submit" disabled={!allow || create.isPending}>
              Создать
            </Button>
          </form>
          {create.isError && <p className="mt-2 text-sm text-destructive">{String(create.error)}</p>}
        </CardContent>
      </Card>

      <Card className="border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{isPending ? "Склады" : `Склады (${rows.length})`}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isPending && <p className="text-muted-foreground">Загрузка…</p>}
          {isError && <p className="text-destructive">{String(error)}</p>}
          {!isPending && !isError && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Название</TableHead>
                  <TableHead>Адрес</TableHead>
                  <TableHead>Город</TableHead>
                  <TableHead className="text-right tabular-nums">Вместимость</TableHead>
                  <TableHead className="w-[1%]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((w: WarehouseRow) => (
                  <TableRow key={w.id}>
                    <TableCell>{w.id}</TableCell>
                    <TableCell>{w.name}</TableCell>
                    <TableCell>{w.address ?? "—"}</TableCell>
                    <TableCell>{w.city ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{w.capacity ?? "—"}</TableCell>
                    <TableCell className="text-right">
                      <RowEditButton
                        disabled={!allow}
                        title="Изменить"
                        onClick={() => {
                          setEditId(w.id);
                          editForm.reset({
                            name: w.name,
                            address: w.address ?? "",
                            city: w.city ?? "",
                            capacity: w.capacity != null ? String(w.capacity) : "",
                          });
                        }}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {!isPending && !isError && rows.length > 0 && (
            <p className="text-xs text-muted-foreground">Показано {rows.length} записей</p>
          )}
          {rows.length === 0 && !isPending && (
            <p className="text-sm text-muted-foreground">Складов нет.</p>
          )}
        </CardContent>
      </Card>

      {editId !== null && editing && allow && (
        <Card
          ref={editPanelRef}
          className="scroll-mt-4 border-border/80 ring-2 ring-primary/15 transition-shadow duration-300"
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Склад #{editId}</CardTitle>
            <CardDescription>Обновите реквизиты площадки.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="max-w-xl space-y-3"
              onSubmit={editForm.handleSubmit((v) =>
                patch.mutate(
                  {
                    id: editId,
                    body: {
                      name: v.name,
                      address: v.address.trim() === "" ? null : v.address,
                      city: v.city.trim() === "" ? null : v.city.trim(),
                      capacity: v.capacity.trim() === "" ? null : Math.trunc(Number(v.capacity)),
                    },
                  },
                  { onSuccess: () => setEditId(null) },
                ),
              )}
            >
              <div className="space-y-2">
                <Label>Название</Label>
                <Input {...editForm.register("name", { required: true })} />
              </div>
              <div className="space-y-2">
                <Label>Адрес</Label>
                <Input {...editForm.register("address")} />
              </div>
              <div className="space-y-2">
                <Label>Город</Label>
                <Input {...editForm.register("city")} placeholder="Для сопоставления с поставщиком" />
              </div>
              <div className="space-y-2">
                <Label>Вместимость</Label>
                <Input type="number" {...editForm.register("capacity")} />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={patch.isPending}>
                  Сохранить
                </Button>
                <Button type="button" variant="ghost" onClick={() => setEditId(null)}>
                  Отмена
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
