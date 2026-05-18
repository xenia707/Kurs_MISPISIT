import { useForm } from "react-hook-form";
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Package } from "lucide-react";
import { useCategoriesList } from "@/features/categories/api/use-categories";
import {
  useCreateProduct,
  useDeleteProduct,
  usePatchProduct,
} from "@/features/products/api/use-product-mutations";
import { useProductsLowStock } from "@/features/products/api/use-products-low-stock";
import { useProductsList } from "@/features/products/api/use-products";
import { RowEditButton } from "@/shared/ui/row-edit-button";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { EmptyState } from "@/shared/ui/empty-state";
import { FormSection } from "@/shared/ui/form-section";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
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
import { useAllowWrites, WriteGateNotice } from "@/shared/ui/write-gate";
import type { ProductRow } from "@/features/products/api/use-products";
import { formatRub } from "@/shared/lib/format-money";
import { useScrollEditPanelIntoView } from "@/shared/lib/use-scroll-edit-panel";
import { cn } from "@/shared/lib/cn";

const selectClassName = cn(
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background",
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
  "disabled:cursor-not-allowed disabled:opacity-50",
);

type CreateForm = {
  sku: string;
  name: string;
  category_id: string;
  unit: string;
  min_stock: string;
  price: string;
};

export function ProductsPage() {
  const allow = useAllowWrites();
  const { data, isPending, isError, error } = useProductsList();
  const lowStock = useProductsLowStock();
  const { data: categories } = useCategoriesList();
  const create = useCreateProduct();
  const patch = usePatchProduct();
  const del = useDeleteProduct();
  const [editId, setEditId] = useState<number | null>(null);

  useEffect(() => {
    if (!allow) setEditId(null);
  }, [allow]);

  const form = useForm<CreateForm>({
    defaultValues: {
      sku: "",
      name: "",
      category_id: "",
      unit: "pcs",
      min_stock: "0",
      price: "0",
    },
  });

  const editForm = useForm<{
    name: string;
    category_id: string;
    unit: string;
    min_stock: string;
    price: string;
    is_active: string;
  }>({
    defaultValues: {
      name: "",
      category_id: "",
      unit: "pcs",
      min_stock: "0",
      price: "0",
      is_active: "true",
    },
  });

  const rows = data ?? [];
  const editing = rows.find((p) => p.id === editId);
  const hasCategories = (categories?.length ?? 0) > 0;
  const categoryById = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of categories ?? []) m.set(c.id, c.name);
    return m;
  }, [categories]);
  const editPanelRef = useScrollEditPanelIntoView(editId);

  return (
    <div className="space-y-3">
      <PageHeader
        title="Товары"
        description="Номенклатура: создание, правка и контроль позиций с низким остатком."
      />

      <WriteGateNotice />

      {!hasCategories && (
        <p className="rounded-md border border-amber-500/40 bg-warning/10 px-3 py-2 text-sm text-foreground">
          Сначала создайте{" "}
          <Link to="/categories" className="font-medium text-primary underline-offset-2 hover:underline">
            категорию товара
          </Link>
          , иначе нельзя привязать номенклатуру.
        </p>
      )}

      <Card className="border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Новый товар</CardTitle>
          <CardDescription>Карточка номенклатуры: SKU, категория, цена и минимальный остаток для отчётов.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((v) => {
              const cid = Number(v.category_id);
              if (!cid || Number.isNaN(cid)) {
                form.setError("category_id", { message: "Выберите категорию" });
                return;
              }
              create.mutate(
                {
                  sku: v.sku.trim(),
                  name: v.name.trim(),
                  category_id: cid,
                  unit: v.unit.trim() || "pcs",
                  min_stock: Math.max(0, Math.trunc(Number(v.min_stock) || 0)),
                  price: v.price.trim() || "0",
                },
                {
                  onSuccess: () =>
                    form.reset({
                      sku: "",
                      name: "",
                      category_id: "",
                      unit: "pcs",
                      min_stock: "0",
                      price: "0",
                    }),
                },
              );
            })}
          >
            <FormSection
              title="Основное"
              hint="SKU и название видны в заказах и отчётах."
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="p-sku">SKU</Label>
                  <Input id="p-sku" disabled={!allow} placeholder="Напр. SKU-1001" {...form.register("sku", { required: "Укажите SKU" })} />
                  {form.formState.errors.sku && (
                    <p className="text-sm text-destructive">{form.formState.errors.sku.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="p-name">Название</Label>
                  <Input id="p-name" disabled={!allow} placeholder="Наименование" {...form.register("name", { required: "Укажите название" })} />
                  {form.formState.errors.name && (
                    <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
                  )}
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="p-cat">Категория</Label>
                  <select
                    id="p-cat"
                    disabled={!allow || !hasCategories}
                    className={selectClassName}
                    {...form.register("category_id", { required: true })}
                  >
                    <option value="">Выберите категорию</option>
                    {(categories ?? []).map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  {form.formState.errors.category_id && (
                    <p className="text-sm text-destructive">{form.formState.errors.category_id.message}</p>
                  )}
                </div>
              </div>
            </FormSection>

            <FormSection
              title="Учёт и цена"
              hint="Минимальный остаток используется в отчёте «низкий остаток»."
            >
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="p-unit">Ед. измерения</Label>
                  <Input id="p-unit" disabled={!allow} placeholder="pcs, kg…" {...form.register("unit")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="p-min">Мин. остаток</Label>
                  <Input id="p-min" disabled={!allow} type="number" min={0} {...form.register("min_stock")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="p-price">Цена</Label>
                  <Input id="p-price" disabled={!allow} placeholder="0.00" {...form.register("price")} />
                </div>
              </div>
            </FormSection>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={!allow || create.isPending || !hasCategories}>
                Создать
              </Button>
            </div>
          </form>
          {create.isError && <p className="text-sm text-destructive">{String(create.error)}</p>}
        </CardContent>
      </Card>

      <Card className="border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{isPending ? "Товары" : `Товары (${rows.length})`}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {isPending && (
            <div className="space-y-2 rounded-md border p-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          )}
          {isError && <p className="text-destructive">{String(error)}</p>}
          {!isPending && !isError && rows.length === 0 && (
            <EmptyState
              icon={Package}
              title="Товаров пока нет"
              description="Добавьте позицию формой выше — она появится в таблице и в отчётах по складу."
              action={hasCategories ? undefined : { to: "/categories", label: "Создать категорию" }}
            />
          )}
          {!isPending && !isError && rows.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>SKU</TableHead>
                  <TableHead>Название</TableHead>
                  <TableHead>Категория</TableHead>
                  <TableHead className="text-right tabular-nums">Цена</TableHead>
                  <TableHead className="w-[1%]" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((p: ProductRow) => (
                  <TableRow key={p.id}>
                    <TableCell>{p.id}</TableCell>
                    <TableCell>{p.sku}</TableCell>
                    <TableCell>{p.name}</TableCell>
                    <TableCell>{categoryById.get(p.category_id) ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatRub(p.price)}</TableCell>
                    <TableCell className="text-right">
                      <RowEditButton
                        disabled={!allow}
                        title="Изменить"
                        onClick={() => {
                          setEditId(p.id);
                          editForm.reset({
                            name: p.name,
                            category_id: String(p.category_id),
                            unit: p.unit,
                            min_stock: String(p.min_stock),
                            price: String(p.price),
                            is_active: p.is_active ? "true" : "false",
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
        </CardContent>
      </Card>

      <Card className="border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            {lowStock.isPending ? "Низкий остаток" : `Низкий остаток (${lowStock.data?.length ?? 0})`}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {lowStock.isPending && (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-9 w-full" />
              ))}
            </div>
          )}
          {lowStock.isError && <p className="text-sm text-destructive">{String(lowStock.error)}</p>}
          {!lowStock.isPending &&
            !lowStock.isError &&
            lowStock.data &&
            lowStock.data.length === 0 && (
              <EmptyState
                icon={Package}
                title="Позиций ниже min_stock нет"
                description="Когда остаток по товару упадёт ниже минимума, строка появится здесь и в отчётах."
              />
            )}
          {!lowStock.isPending && !lowStock.isError && lowStock.data && lowStock.data.length > 0 && (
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
                {lowStock.data.map((r) => (
                  <TableRow key={r.product_id}>
                    <TableCell>{r.sku}</TableCell>
                    <TableCell>{r.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.min_stock}</TableCell>
                    <TableCell className="text-right tabular-nums">{r.total_quantity}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {editId !== null && editing && allow && (
        <Card
          ref={editPanelRef}
          className="scroll-mt-4 border-border/80 ring-2 ring-primary/15 transition-shadow duration-300"
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Изменить #{editId}</CardTitle>
            <CardDescription>SKU не меняется; остальные поля можно обновить.</CardDescription>
          </CardHeader>
          <CardContent>
            <form
              className="max-w-xl space-y-4"
              onSubmit={editForm.handleSubmit((v) =>
                patch.mutate(
                  {
                    id: editId,
                    body: {
                      name: v.name,
                      category_id: Number(v.category_id),
                      unit: v.unit,
                      min_stock: Math.trunc(Number(v.min_stock)),
                      price: v.price,
                      is_active: v.is_active === "true",
                    },
                  },
                  { onSuccess: () => setEditId(null) },
                ),
              )}
            >
              <FormSection title="Карточка">
                <div className="space-y-2">
                  <Label>Название</Label>
                  <Input {...editForm.register("name", { required: true })} />
                </div>
                <div className="space-y-2">
                  <Label>Категория</Label>
                  <select className={selectClassName} {...editForm.register("category_id", { required: true })}>
                    {(categories ?? []).map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Ед. измерения</Label>
                    <Input {...editForm.register("unit")} />
                  </div>
                  <div className="space-y-2">
                    <Label>Мин. остаток</Label>
                    <Input type="number" {...editForm.register("min_stock")} />
                  </div>
                  <div className="space-y-2">
                    <Label>Цена</Label>
                    <Input {...editForm.register("price")} />
                  </div>
                  <div className="space-y-2">
                    <Label>Активен</Label>
                    <select className={selectClassName} {...editForm.register("is_active")}>
                      <option value="true">Да</option>
                      <option value="false">Нет</option>
                    </select>
                  </div>
                </div>
              </FormSection>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={patch.isPending}>
                  Сохранить
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    if (!confirm(`Удалить товар ${editId}?`)) return;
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
