import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Button } from "@/shared/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/ui/card";
import { Input } from "@/shared/ui/input";
import { Label } from "@/shared/ui/label";
import { useLogin } from "@/features/auth/api/use-login";
import {
  loginSchema,
  registerSchema,
  type LoginForm,
  type RegisterForm,
} from "@/features/auth/model/login-schema";
import { registerRequest } from "@/shared/api/client";
import { qk } from "@/shared/api/query-keys";
import { useAuthStore } from "@/features/auth/model/auth-store";

export function LoginPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const login = useLogin();
  const qc = useQueryClient();
  const nav = useNavigate();
  const setToken = useAuthStore((s) => s.setToken);

  const lf = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  const rf = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema),
    defaultValues: { username: "", email: "", password: "" },
  });

  const reg = useMutation({
    mutationFn: (b: RegisterForm) => registerRequest(b.username, b.email, b.password),
    onSuccess: async (data) => {
      setToken(data.access_token);
      await qc.invalidateQueries({ queryKey: qk.me });
      await nav({ to: "/" });
    },
  });

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="text-center text-2xl">Xenia WMS</CardTitle>
          <CardDescription className="text-center">
            React + TanStack Query/Router · JWT через прокси Vite на{" "}
            <code className="rounded bg-muted px-1">/api</code>
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2 rounded-md bg-muted p-1">
            <Button
              type="button"
              variant={mode === "login" ? "default" : "ghost"}
              className="flex-1"
              onClick={() => setMode("login")}
            >
              Вход
            </Button>
            <Button
              type="button"
              variant={mode === "register" ? "default" : "ghost"}
              className="flex-1"
              onClick={() => setMode("register")}
            >
              Регистрация
            </Button>
          </div>

          {mode === "login" ? (
            <form
              className="space-y-4"
              onSubmit={lf.handleSubmit((v) => login.mutate(v))}
            >
              <div className="space-y-2">
                <Label htmlFor="u">Логин</Label>
                <Input id="u" autoComplete="username" {...lf.register("username")} />
                {lf.formState.errors.username && (
                  <p className="text-sm text-destructive">
                    {lf.formState.errors.username.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="p">Пароль</Label>
                <Input
                  id="p"
                  type="password"
                  autoComplete="current-password"
                  {...lf.register("password")}
                />
                {lf.formState.errors.password && (
                  <p className="text-sm text-destructive">
                    {lf.formState.errors.password.message}
                  </p>
                )}
              </div>
              {login.isError && (
                <p className="text-sm text-destructive">{String(login.error)}</p>
              )}
              <Button type="submit" className="w-full" disabled={login.isPending}>
                {login.isPending ? "…" : "Войти"}
              </Button>
            </form>
          ) : (
            <form
              className="space-y-4"
              onSubmit={rf.handleSubmit((v) => reg.mutate(v))}
            >
              <div className="space-y-2">
                <Label>Логин</Label>
                <Input {...rf.register("username")} />
                {rf.formState.errors.username && (
                  <p className="text-sm text-destructive">
                    {rf.formState.errors.username.message}
                  </p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input type="email" {...rf.register("email")} />
                {rf.formState.errors.email && (
                  <p className="text-sm text-destructive">{rf.formState.errors.email.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label>Пароль</Label>
                <Input type="password" {...rf.register("password")} />
                {rf.formState.errors.password && (
                  <p className="text-sm text-destructive">
                    {rf.formState.errors.password.message}
                  </p>
                )}
              </div>
              {reg.isError && (
                <p className="text-sm text-destructive">{String(reg.error)}</p>
              )}
              <Button type="submit" className="w-full" disabled={reg.isPending}>
                {reg.isPending ? "…" : "Создать и войти"}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Роль по умолчанию <strong>viewer</strong>; admin — через bootstrap в .env или SQL.
              </p>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
