import {
  Link,
  Outlet,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import {
  BarChart3,
  Boxes,
  ClipboardList,
  FolderTree,
  Home,
  Menu,
  Package,
  Ship,
  Truck,
  User,
  Users,
  Warehouse,
} from "lucide-react";
import { useState, type ComponentType } from "react";
import { Button } from "@/shared/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/shared/ui/sheet";
import { useMe } from "@/entities/user/api/use-me";
import { useAuthStore } from "@/features/auth/model/auth-store";
import { cn } from "@/shared/lib/cn";

function LogoutButton({
  className,
  onDone,
}: {
  className?: string;
  onDone?: () => void;
}) {
  const clear = useAuthStore((s) => s.clear);
  const nav = useNavigate();
  return (
    <Button
      variant="outline"
      size="sm"
      className={className}
      onClick={() => {
        clear();
        void nav({ to: "/login" });
        onDone?.();
      }}
    >
      Выйти
    </Button>
  );
}

type NavItem = { to: string; label: string; icon: ComponentType<{ className?: string }>; adminOnly?: boolean };
type NavGroup = { label: string; items: NavItem[] };

const navGroups: NavGroup[] = [
  {
    label: "Рабочий стол",
    items: [
      { to: "/", label: "Обзор", icon: Home },
      { to: "/profile", label: "Профиль", icon: User },
    ],
  },
  {
    label: "Справочники",
    items: [
      { to: "/categories", label: "Категории", icon: FolderTree },
      { to: "/products", label: "Товары", icon: Package },
      { to: "/warehouses", label: "Склады", icon: Warehouse },
      { to: "/suppliers", label: "Поставщики", icon: Truck },
    ],
  },
  {
    label: "Операции",
    items: [
      { to: "/stock", label: "Остатки", icon: Boxes },
      { to: "/purchase-orders", label: "Заказы", icon: ClipboardList },
      { to: "/shipments", label: "Отгрузки", icon: Ship },
    ],
  },
  {
    label: "Аналитика",
    items: [{ to: "/reports", label: "Отчёты", icon: BarChart3 }],
  },
  {
    label: "Администрирование",
    items: [{ to: "/users", label: "Пользователи", icon: Users, adminOnly: true }],
  },
];

function isActive(pathname: string, to: string): boolean {
  if (to === "/") return pathname === "/" || pathname === "";
  return pathname === to || pathname.startsWith(`${to}/`);
}

function linkClass(active: boolean): string {
  return cn(
    "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-all duration-200",
    "hover:bg-primary/8 hover:text-foreground",
    active &&
      "bg-primary/12 font-medium text-primary shadow-sm ring-1 ring-primary/20 dark:bg-primary/15 dark:ring-primary/25",
  );
}

function NavGroups({ onPick }: { onPick?: () => void }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: me } = useMe();

  return (
    <div className="flex flex-col gap-3.5">
      {navGroups.map((g) => {
        const items = g.items.filter((x) => !x.adminOnly || me?.role === "admin");
        if (items.length === 0) return null;
        return (
          <div key={g.label}>
            <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/90">
              {g.label}
            </div>
            <nav className="flex flex-col gap-0.5">
              {items.map((x) => {
                const active = isActive(pathname, x.to);
                const Icon = x.icon;
                return (
                  <Link key={x.to} to={x.to} className={linkClass(active)} onClick={onPick}>
                    <Icon
                      className={cn(
                        "h-4 w-4 shrink-0 transition-opacity",
                        active ? "opacity-100" : "opacity-70",
                      )}
                      aria-hidden
                    />
                    <span className="truncate">{x.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        );
      })}
    </div>
  );
}

export function AppShell() {
  const [open, setOpen] = useState(false);
  const meQuery = useMe();
  const me = meQuery.data;
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div className="min-h-dvh">
      {/* Десктоп: фиксированная колонка — не уезжает при прокрутке контента */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden w-[15.5rem] flex-col border-r border-border/60",
          "bg-gradient-to-b from-card via-card to-muted/30 shadow-[6px_0_32px_-18px_rgba(15,23,42,0.35)]",
          "dark:from-card dark:via-card dark:to-background/80 dark:shadow-[6px_0_40px_-12px_rgba(0,0,0,0.55)]",
          "md:flex",
        )}
      >
        <div className="shrink-0 border-b border-border/60 bg-primary/[0.06] px-3 py-3 dark:bg-primary/10">
          <div className="text-sm font-semibold tracking-tight text-foreground">Xenia WMS</div>
          <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">Склад и закупки</p>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2.5">
          <NavGroups />
        </div>
        <div className="shrink-0 border-t border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground dark:bg-muted/10">
          {me ? (
            <>
              <div className="truncate font-medium text-foreground">{me.username}</div>
              <div className="mt-0.5 inline-flex rounded-md bg-primary/12 px-1.5 py-0.5 text-primary">{me.role}</div>
            </>
          ) : null}
          {meQuery.isPending && !me ? (
            <p className="text-[11px] text-muted-foreground">Загрузка профиля…</p>
          ) : null}
          {meQuery.isError ? (
            <p className="mb-2 text-[11px] leading-snug text-destructive">
              Сессия недействительна или сеть недоступна — нажмите «Выйти» и войдите снова.
            </p>
          ) : null}
          <LogoutButton className="mt-3 w-full" />
        </div>
      </aside>

      {/* Прокрутка — у окна (body): внутренний overflow-y-auto на main ломал колесо мыши */}
      <div className="flex min-h-dvh flex-col md:pl-[15.5rem]">
        <header className="sticky top-0 z-30 flex shrink-0 items-center gap-2 border-b border-border/80 bg-background/95 px-3 py-2 backdrop-blur-md md:hidden">
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Меню">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex h-full max-h-screen flex-col gap-4">
              <div>
                <div className="font-semibold">Xenia WMS</div>
                <p className="text-xs text-muted-foreground">Склад и закупки</p>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                <NavGroups onPick={() => setOpen(false)} />
              </div>
              <div className="border-t pt-3 text-xs text-muted-foreground">
                {me ? (
                  <>
                    <div className="font-medium text-foreground">{me.username}</div>
                    <div className="mt-0.5 text-primary">{me.role}</div>
                  </>
                ) : null}
                {meQuery.isPending && !me ? (
                  <p className="text-[11px] text-muted-foreground">Загрузка профиля…</p>
                ) : null}
                {meQuery.isError ? (
                  <p className="mb-2 text-[11px] leading-snug text-destructive">
                    Сессия недействительна — нажмите «Выйти».
                  </p>
                ) : null}
                <LogoutButton
                  className="mt-3 w-full"
                  onDone={() => setOpen(false)}
                />
              </div>
            </SheetContent>
          </Sheet>
          <span className="text-sm font-medium">Меню</span>
        </header>

        <main className="min-w-0 flex-1 md:pb-2">
          <div className="mx-auto w-full max-w-7xl px-3 py-3 md:px-4 md:py-4">
            <div key={pathname} className="animate-[page-enter_0.22s_ease-out_both]">
              <Outlet />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
