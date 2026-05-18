/**
 * Ограничение мутаций по роли: на бэкенде ``WriteUser`` разрешён только ``admin`` и ``manager``;
 * ``viewer`` получает 403 на POST/PATCH/DELETE.
 *
 * ``useAllowWrites`` — компактная проверка для отключения кнопок.
 * ``WriteGateNotice`` — поясняющий баннер (не дублируйте длинный текст на каждой странице — подключайте здесь).
 */
import { useMe } from "@/entities/user/api/use-me";
import { canWrite } from "@/entities/user/model/types";
import { Card, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";

export function useAllowWrites(): boolean {
  const { data: me } = useMe();
  return me != null && canWrite(me.role);
}

/** Баннер для роли ``viewer``: мутации в API запрещены ``require_writer`` на FastAPI. */
export function WriteGateNotice() {
  const { data: me } = useMe();
  if (!me || canWrite(me.role)) return null;
  return (
    <Card className="border-destructive/40 bg-destructive/5">
      <CardHeader className="pb-2">
        <CardTitle className="text-base text-destructive">Только просмотр</CardTitle>
        <CardDescription>
          Роль <strong>{me.role}</strong>: POST/PATCH/DELETE доступны только <strong>admin</strong> и{" "}
          <strong>manager</strong>. Войдите под bootstrap-учёткой из <code className="rounded bg-muted px-1">.env</code>{" "}
          или задайте <code className="rounded bg-muted px-1">WMS_REGISTER_DEFAULT_ROLE=manager</code> для новых
          регистраций.
        </CardDescription>
      </CardHeader>
    </Card>
  );
}
