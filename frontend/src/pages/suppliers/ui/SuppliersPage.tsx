import { useForm } from "react-hook-form";
import { useEffect, useMemo, useState } from "react";
import { useCategoriesList } from "@/features/categories/api/use-categories";
import {
  useCreateSupplier,
  useDeleteSupplier,
  usePatchSupplier,
} from "@/features/suppliers/api/use-supplier-mutations";
import { useSuppliersList } from "@/features/suppliers/api/use-suppliers-list";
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
import type { SupplierRow } from "@/features/suppliers/api/use-suppliers-list";
import { ActiveEntityBadge } from "@/shared/ui/status-badge";
import { useScrollEditPanelIntoView } from "@/shared/lib/use-scroll-edit-panel";

type CreateForm = {
  name: string;
  contact_name: string;
  email: string;
  phone: string;
  address: string;
  service_cities_line: string;
};

export function SuppliersPage() {
  const allow = useAllowWrites();
  const { data, isPending, isError, error } = useSuppliersList();
  const { data: categories } = useCategoriesList();
  const create = useCreateSupplier();
  const patch = usePatchSupplier();
  const del = useDeleteSupplier();
  const [editId, setEditId] = useState<number | null>(null);
  const [createCategoryIds, setCreateCategoryIds] = useState<number[]>([]);
  const [editCategoryIds, setEditCategoryIds] = useState<number[]>([]);

  useEffect(() => {
    if (!allow) setEditId(null);
  }, [allow]);

  const form = useForm<CreateForm>({
    defaultValues: {
      name: "",
      contact_name: "",
      email: "",
      phone: "",
      address: "",
      service_cities_line: "",
    },
  });

  const editForm = useForm<CreateForm & { is_active: string }>({
    defaultValues: {
      name: "",
      contact_name: "",
      email: "",
      phone: "",
      address: "",
      service_cities_line: "",
      is_active: "true",
    },
  });

  const rows = data ?? [];
  const catNameById = useMemo(() => {
    const m: Record<number, string> = {};
    for (const c of categories ?? []) m[c.id] = c.name;
    return m;
  }, [categories]);

  const editing = rows.find((s) => s.id === editId);
  const editPanelRef = useScrollEditPanelIntoView(editId);

  return (
    <div className="space-y-3">
      <PageHeader
        title="Поставщики"
        description="Контрагенты для закупок: города обслуживания (сопоставление со складом) и категории номенклатуры."
      />

      <WriteGateNotice />

      <Card className="border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Новый поставщик</CardTitle>
          <CardDescription>Контрагент для заказов поставщику: название и контакты.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid max-w-4xl gap-3 sm:grid-cols-2"
            onSubmit={form.handleSubmit((v) => {
              const cities = v.service_cities_line
                .split(/[,;\n]+/)
                .map((x) => x.trim())
                .filter(Boolean);
              create.mutate(
                {
                  name: v.name.trim(),
                  contact_name: v.contact_name.trim() || null,
                  email: v.email.trim() || null,
                  phone: v.phone.trim() || null,
                  address: v.address.trim() || null,
                  category_ids: createCategoryIds,
                  service_cities: cities,
                },
                {
                  onSuccess: () => {
                    form.reset();
                    setCreateCategoryIds([]);
                  },
                },
              );
            })}
          >
            <div className="space-y-2 sm:col-span-2">
              <Label>Название</Label>
              <Input disabled={!allow} {...form.register("name", { required: true })} />
            </div>
            <div className="space-y-2">
              <Label>Контакт</Label>
              <Input disabled={!allow} {...form.register("contact_name")} />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input disabled={!allow} {...form.register("email")} />
            </div>
            <div className="space-y-2">
              <Label>Телефон</Label>
              <Input disabled={!allow} {...form.register("phone")} />
            </div>
            <div className="space-y-2">
              <Label>Адрес</Label>
              <Input disabled={!allow} {...form.register("address")} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Города обслуживания</Label>
              <Input
                disabled={!allow}
                placeholder="Через запятую, например: Москва, Казань"
                {...form.register("service_cities_line")}
              />
              <p className="text-xs text-muted-foreground">
                Если задано, закупка возможна только на склады с совпадающим полем «Город».
              </p>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Категории товаров</Label>
              <div className="max-h-36 overflow-y-auto rounded-md border border-input px-2 py-2">
                {(categories ?? []).length === 0 ? (
                  <p className="text-xs text-muted-foreground">Нет категорий в справочнике.</p>
                ) : (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(categories ?? []).map((c) => (
                      <label key={c.id} className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          className="rounded border-input"
                          disabled={!allow}
                          checked={createCategoryIds.includes(c.id)}
                          onChange={() =>
                            setCreateCategoryIds((prev) =>
                              prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id],
                            )
                          }
                        />
                        <span className="line-clamp-2">{c.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Пусто — без ограничения по категориям (как раньше). Иначе закупка только по этим категориям.
              </p>
            </div>
            <div className="flex items-end">
              <Button type="submit" disabled={!allow || create.isPending}>
                Создать
              </Button>
            </div>
          </form>
          {create.isError && (
            <p className="mt-2 text-sm text-destructive">{String(create.error)}</p>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{isPending ? "Поставщики" : `Поставщики (${rows.length})`}</CardTitle>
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
                  <TableHead>Контакт</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead className="max-w-[10rem]">Города</TableHead>
                  <TableHead className="max-w-[12rem]">Категории</TableHead>
                  <TableHead>Статус</TableHead>
                  <TableHead className="w-[1%]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((s: SupplierRow) => (
                  <TableRow key={s.id}>
                    <TableCell>{s.id}</TableCell>
                    <TableCell>{s.name}</TableCell>
                    <TableCell>{s.contact_name ?? "—"}</TableCell>
                    <TableCell>{s.email ?? "—"}</TableCell>
                    <TableCell className="max-w-[10rem] text-xs text-muted-foreground">
                      {(s.service_cities ?? []).length > 0
                        ? (s.service_cities ?? []).join(", ")
                        : "—"}
                    </TableCell>
                    <TableCell className="max-w-[12rem] text-xs text-muted-foreground">
                      {(s.category_ids ?? []).length > 0
                        ? (s.category_ids ?? [])
                            .map((id) => catNameById[id] ?? `#${id}`)
                            .join(", ")
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <ActiveEntityBadge active={s.is_active} />
                    </TableCell>
                    <TableCell className="text-right">
                      <RowEditButton
                        disabled={!allow}
                        title="Изменить"
                        onClick={() => {
                          setEditId(s.id);
                          setEditCategoryIds(s.category_ids ?? []);
                          editForm.reset({
                            name: s.name,
                            contact_name: s.contact_name ?? "",
                            email: s.email ?? "",
                            phone: s.phone ?? "",
                            address: s.address ?? "",
                            service_cities_line: (s.service_cities ?? []).join(", "),
                            is_active: s.is_active ? "true" : "false",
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
            <p className="text-sm text-muted-foreground">Поставщиков нет.</p>
          )}
        </CardContent>
      </Card>

      {editId !== null && editing && allow && (
        <Card
          ref={editPanelRef}
          className="scroll-mt-4 border-border/80 ring-2 ring-primary/15 transition-shadow duration-300"
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Поставщик #{editId}</CardTitle>
            <CardDescription>Измените реквизиты или статус контрагента.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="grid max-w-2xl gap-3 sm:grid-cols-2"
              onSubmit={editForm.handleSubmit((v) => {
                const cities = v.service_cities_line
                  .split(/[,;\n]+/)
                  .map((x) => x.trim())
                  .filter(Boolean);
                patch.mutate(
                  {
                    id: editId,
                    body: {
                      name: v.name,
                      contact_name: v.contact_name.trim() || null,
                      email: v.email.trim() || null,
                      phone: v.phone.trim() || null,
                      address: v.address.trim() || null,
                      is_active: v.is_active === "true",
                      category_ids: editCategoryIds,
                      service_cities: cities,
                    },
                  },
                  { onSuccess: () => setEditId(null) },
                );
              })}
            >
              <div className="space-y-2 sm:col-span-2">
                <Label>Название</Label>
                <Input {...editForm.register("name", { required: true })} />
              </div>
              <div className="space-y-2">
                <Label>Контакт</Label>
                <Input {...editForm.register("contact_name")} />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input {...editForm.register("email")} />
              </div>
              <div className="space-y-2">
                <Label>Телефон</Label>
                <Input {...editForm.register("phone")} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Адрес</Label>
                <Input {...editForm.register("address")} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Города обслуживания</Label>
                <Input {...editForm.register("service_cities_line")} placeholder="Через запятую" />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label>Категории товаров</Label>
                <div className="max-h-36 overflow-y-auto rounded-md border border-input px-2 py-2">
                  {(categories ?? []).length === 0 ? (
                    <p className="text-xs text-muted-foreground">Нет категорий в справочнике.</p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {(categories ?? []).map((c) => (
                        <label key={c.id} className="flex cursor-pointer items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            className="rounded border-input"
                            checked={editCategoryIds.includes(c.id)}
                            onChange={() =>
                              setEditCategoryIds((prev) =>
                                prev.includes(c.id) ? prev.filter((x) => x !== c.id) : [...prev, c.id],
                              )
                            }
                          />
                          <span className="line-clamp-2">{c.name}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Активен</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3"
                  {...editForm.register("is_active")}
                >
                  <option value="true">да</option>
                  <option value="false">нет</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <Button type="submit" disabled={patch.isPending}>
                  Сохранить
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    if (!confirm(`Удалить поставщика ${editId}?`)) return;
                    del.mutate(editId, { onSuccess: () => setEditId(null) });
                  }}
                >
                  Удалить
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
