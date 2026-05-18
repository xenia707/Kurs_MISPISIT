import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useNavigate } from "@tanstack/react-router";
import { CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/shared/ui/card";
import { FormSection } from "@/shared/ui/form-section";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { PageHeader } from "@/shared/ui/page-header";
import { Skeleton } from "@/shared/ui/skeleton";
import { ActiveEntityBadge, RoleDotBadge } from "@/shared/ui/status-badge";
import { useMe } from "@/entities/user/api/use-me";
import { usePatchMe } from "@/entities/user/api/use-patch-me";
import { useAuthStore } from "@/features/auth/model/auth-store";
import { qk } from "@/shared/api/query-keys";

async function fetchHealth(): Promise<{ status: string }> {
  const r = await fetch("/api/health");
  if (!r.ok) throw new Error(r.statusText);
  return (await r.json()) as { status: string };
}

type ProfileForm = {
  username: string;
  email: string;
  new_password: string;
  new_password_confirm: string;
  current_password: string;
};

export function ProfilePage() {
  const { data: me, isPending, isError, error } = useMe();
  const clear = useAuthStore((s) => s.clear);
  const nav = useNavigate();
  const health = useQuery({ queryKey: qk.health, queryFn: fetchHealth });
  const patch = usePatchMe();

  const form = useForm<ProfileForm>({
    values: me
      ? {
          username: me.username,
          email: me.email,
          new_password: "",
          new_password_confirm: "",
          current_password: "",
        }
      : undefined,
  });

  const logout = () => {
    clear();
    void nav({ to: "/login" });
  };

  if (isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full max-w-lg" />
      </div>
    );
  }
  if (isError || !me) return <p className="text-destructive">{String(error)}</p>;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Профиль"
        description="Логин, почта и пароль сохраняются на сервере. Для любых изменений укажите текущий пароль."
      />

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Card className="border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Текущая учётная запись</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex flex-col gap-1">
              <span className="text-muted-foreground">Роль</span>
              <RoleDotBadge role={me.role} className="w-fit" />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-muted-foreground">Статус</span>
              <ActiveEntityBadge active={me.is_active} className="w-fit" />
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/80">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Сервис</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {health.isPending && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                Проверка…
              </div>
            )}
            {health.isError && <p className="text-sm text-destructive">{String(health.error)}</p>}
            {health.data && (
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
                  {health.data.status === "ok" ? "Всё работает" : `Статус: ${health.data.status}`}
                </div>
                <p className="text-xs text-muted-foreground">
                  Последняя проверка:{" "}
                  {health.dataUpdatedAt
                    ? new Date(health.dataUpdatedAt).toLocaleString("ru-RU", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "только что"}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="max-w-2xl border-border/80">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Редактирование</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((v) => {
              const pwd = v.new_password.trim();
              if (pwd) {
                if (pwd !== v.new_password_confirm.trim()) {
                  form.setError("new_password_confirm", { message: "Пароли не совпадают" });
                  return;
                }
              }
              const hasChanges =
                v.username.trim() !== me.username ||
                v.email.trim() !== me.email ||
                pwd.length > 0;
              if (!hasChanges) {
                form.setError("current_password", {
                  message: "Нет изменений — отредактируйте логин, почту или новый пароль",
                });
                return;
              }
              const body: {
                current_password: string;
                username?: string | null;
                email?: string | null;
                new_password?: string | null;
              } = { current_password: v.current_password };
              if (v.username.trim() !== me.username) body.username = v.username.trim();
              if (v.email.trim() !== me.email) body.email = v.email.trim();
              if (pwd) body.new_password = pwd;
              patch.mutate(body, {
                onSuccess: () => {
                  form.setValue("current_password", "");
                  form.setValue("new_password", "");
                  form.setValue("new_password_confirm", "");
                },
              });
            })}
          >
            <FormSection title="Логин и почта" hint="Оставьте без изменений поля, которые не нужно трогать.">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="pf-user">Логин</Label>
                  <Input id="pf-user" autoComplete="username" {...form.register("username", { required: true })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pf-email">Email</Label>
                  <Input id="pf-email" type="email" autoComplete="email" {...form.register("email", { required: true })} />
                </div>
              </div>
            </FormSection>

            <FormSection title="Новый пароль" hint="Необязательно. Минимум 8 символов, как при регистрации.">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="pf-np">Новый пароль</Label>
                  <Input id="pf-np" type="password" autoComplete="new-password" {...form.register("new_password")} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pf-np2">Повтор пароля</Label>
                  <Input id="pf-np2" type="password" autoComplete="new-password" {...form.register("new_password_confirm")} />
                  {form.formState.errors.new_password_confirm && (
                    <p className="text-sm text-destructive">{form.formState.errors.new_password_confirm.message}</p>
                  )}
                </div>
              </div>
            </FormSection>

            <FormSection title="Подтверждение" hint="Текущий пароль обязателен для сохранения изменений.">
              <div className="space-y-2 sm:max-w-sm">
                <Label htmlFor="pf-cur">Текущий пароль</Label>
                <Input
                  id="pf-cur"
                  type="password"
                  autoComplete="current-password"
                  {...form.register("current_password", { required: "Введите текущий пароль" })}
                />
                {form.formState.errors.current_password && (
                  <p className="text-sm text-destructive">{form.formState.errors.current_password.message}</p>
                )}
              </div>
            </FormSection>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={patch.isPending}>
                Сохранить
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Button variant="outline" onClick={logout}>
        Выйти
      </Button>
    </div>
  );
}
