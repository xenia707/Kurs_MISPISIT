import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useEffect, useState } from "react";
import { useScrollEditPanelIntoView } from "@/shared/lib/use-scroll-edit-panel";
import { FolderTree } from "lucide-react";
import {
  useCategoriesList,
  useCreateCategory,
  useDeleteCategory,
  usePatchCategory,
} from "@/features/categories/api/use-categories";
import { categoryCreateSchema, type CategoryCreate } from "@/features/categories/model/schemas";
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
import type { Category } from "@/entities/category/model/types";
import { useAllowWrites, WriteGateNotice } from "@/shared/ui/write-gate";

export function CategoriesPage() {
  const allowMutations = useAllowWrites();
  const { data, isPending, isError, error } = useCategoriesList();

  useEffect(() => {
    if (!allowMutations) setEditId(null);
  }, [allowMutations]);
  const create = useCreateCategory();
  const patch = usePatchCategory();
  const del = useDeleteCategory();
  const [editId, setEditId] = useState<number | null>(null);

  const form = useForm<CategoryCreate>({
    resolver: zodResolver(categoryCreateSchema),
    defaultValues: { name: "", description: "" },
  });

  const editForm = useForm<{ name: string; description: string }>({
    defaultValues: { name: "", description: "" },
  });

  const rows = data ?? [];
  const editing = rows.find((c) => c.id === editId);
  const editPanelRef = useScrollEditPanelIntoView(editId);

  return (
    <div className="space-y-3">
      <PageHeader
        title="Категории товаров"
        description="Группы для номенклатуры. Создавайте категории до заведения товаров."
      />

      <WriteGateNotice />

      <Card className="border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Новая категория</CardTitle>
          <CardDescription>Имя обязательно; описание по желанию — для группировки товаров в справочнике.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((v) =>
              create.mutate(
                { name: v.name, description: v.description || null },
                {
                  onSuccess: () => {
                    form.reset();
                  },
                },
              ),
            )}
          >
            <FormSection title="Название и описание" hint="Имя обязательно; описание — по желанию.">
              <div className="grid max-w-2xl gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="cn">Имя</Label>
                  <Input id="cn" disabled={!allowMutations} placeholder="Напр. Расходники" {...form.register("name")} />
                  {form.formState.errors.name && (
                    <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cd">Описание</Label>
                  <Input id="cd" disabled={!allowMutations} placeholder="Кратко для коллег" {...form.register("description")} />
                </div>
              </div>
            </FormSection>
            <Button type="submit" disabled={create.isPending || !allowMutations}>
              Создать
            </Button>
          </form>
          {create.isError && <p className="mt-2 text-sm text-destructive">{String(create.error)}</p>}
        </CardContent>
      </Card>

      <Card className="border-border/80">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{isPending ? "Категории" : `Категории (${rows.length})`}</CardTitle>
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
              icon={FolderTree}
              title="Категорий пока нет"
              description="Создайте первую категорию в форме выше — затем можно добавлять товары."
            />
          )}
          {!isPending && !isError && rows.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Название</TableHead>
                  <TableHead>Описание</TableHead>
                  <TableHead className="w-[1%] whitespace-nowrap" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((c: Category) => (
                  <TableRow key={c.id}>
                    <TableCell>{c.id}</TableCell>
                    <TableCell>{c.name}</TableCell>
                    <TableCell className="max-w-[12rem] truncate text-muted-foreground">
                      {c.description ?? "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <RowEditButton
                        disabled={!allowMutations}
                        title={!allowMutations ? "Нужна роль admin или manager" : "Изменить"}
                        onClick={() => {
                          setEditId(c.id);
                          editForm.reset({
                            name: c.name,
                            description: c.description ?? "",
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

      {editId !== null && editing && allowMutations && (
        <Card
          ref={editPanelRef}
          className="scroll-mt-4 border-border/80 ring-2 ring-primary/15 transition-shadow duration-300"
        >
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Изменить #{editId}</CardTitle>
            <CardDescription>Обновите название или описание группы товаров.</CardDescription>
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
                      description: v.description.trim() === "" ? null : v.description,
                    },
                  },
                  {
                    onSuccess: () => setEditId(null),
                  },
                ),
              )}
            >
              <div className="space-y-2">
                <Label>Имя</Label>
                <Input {...editForm.register("name", { required: true })} />
              </div>
              <div className="space-y-2">
                <Label>Описание</Label>
                <Input {...editForm.register("description")} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" disabled={patch.isPending}>
                  Сохранить
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  onClick={() => {
                    if (!confirm(`Удалить категорию ${editId}?`)) return;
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
