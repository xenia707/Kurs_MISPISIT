import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/table";
import { PageHeader } from "@/shared/ui/page-header";
import { ActiveEntityBadge, RoleDotBadge } from "@/shared/ui/status-badge";
import { useMe } from "@/entities/user/api/use-me";
import { useAdminUsersList } from "@/features/users/api/use-admin-users";

export function UsersPage() {
  const { data: me } = useMe();
  const { data, isPending, isError, error } = useAdminUsersList(me);

  if (me?.role !== "admin") {
    return (
      <p className="text-muted-foreground">
        Раздел только для <strong>admin</strong>.
      </p>
    );
  }

  if (isPending) return <p className="text-muted-foreground">Загрузка…</p>;
  if (isError) return <p className="text-destructive">{String(error)}</p>;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Пользователи"
        description="Список учётных записей WMS. Управление ролями и блокировками — через администрирование на бэкенде."
      />
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>ID</TableHead>
            <TableHead>Логин</TableHead>
            <TableHead>Email</TableHead>
            <TableHead>Роль</TableHead>
            <TableHead>Статус</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(data ?? []).map((u) => (
            <TableRow key={u.id}>
              <TableCell>{u.id}</TableCell>
              <TableCell>{u.username}</TableCell>
              <TableCell>{u.email}</TableCell>
              <TableCell>
                <RoleDotBadge role={u.role} />
              </TableCell>
              <TableCell>
                <ActiveEntityBadge active={u.is_active} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="text-xs text-muted-foreground">Показано {(data ?? []).length} записей</p>
    </div>
  );
}
