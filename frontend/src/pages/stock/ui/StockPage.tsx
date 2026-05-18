import { useStockList } from "@/features/stock/api/use-stock-list";
import { Card, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { PageHeader } from "@/shared/ui/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/table";
export function StockPage() {
  const { data, isPending, isError, error } = useStockList();

  if (isPending) return <p className="text-muted-foreground">Загрузка…</p>;
  if (isError) return <p className="text-destructive">{String(error)}</p>;

  return (
    <div className="space-y-3">
      <PageHeader
        title="Остатки"
        description="Текущие количества по парам «товар × склад». Изменение количества происходит только через приёмку заказа или отгрузку."
      />

      <Card className="border-border/80">
        <CardHeader className="py-3">
          <CardTitle className="text-base">Как меняются цифры</CardTitle>
          <CardDescription>
            Количество на складе увеличивается при приёмке заказа поставщику и уменьшается при отгрузке со склада.
            Прямого редактирования остатков в интерфейсе нет — только через операции в разделах «Заказы» и «Отгрузки».
          </CardDescription>
        </CardHeader>
      </Card>

      <div className="space-y-2">
        <h2 className="text-base font-semibold">Текущие остатки ({(data ?? []).length})</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>ID</TableHead>
              <TableHead>Товар</TableHead>
              <TableHead>Склад</TableHead>
              <TableHead className="text-right tabular-nums">Кол-во</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(data ?? []).map((r) => (
              <TableRow key={r.id}>
                <TableCell>{r.id}</TableCell>
                <TableCell>{r.product_id}</TableCell>
                <TableCell>{r.warehouse_id}</TableCell>
                <TableCell className="text-right tabular-nums">{r.quantity}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {(data ?? []).length > 0 && (
          <p className="text-xs text-muted-foreground">Показано {(data ?? []).length} записей</p>
        )}
      </div>
      {(data ?? []).length === 0 && (
        <p className="text-sm text-muted-foreground">Нет строк остатков.</p>
      )}
    </div>
  );
}
