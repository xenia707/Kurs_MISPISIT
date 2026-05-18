import { cn } from "@/shared/lib/cn";

export type StatusBadgeKind = "purchase" | "shipment" | "neutral";

const purchase: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  sent: "bg-sky-500/15 text-sky-900 dark:text-sky-100",
  received: "bg-emerald-500/15 text-emerald-900 dark:text-emerald-100",
  cancelled: "bg-destructive/15 text-destructive",
};

const shipment: Record<string, string> = {
  draft: "bg-muted text-muted-foreground",
  confirmed: "bg-amber-500/15 text-amber-950 dark:text-amber-100",
  shipped: "bg-emerald-500/15 text-emerald-900 dark:text-emerald-100",
  cancelled: "bg-destructive/15 text-destructive",
};

type StatusBadgeProps = {
  status: string;
  kind?: StatusBadgeKind;
  className?: string;
  /** Переопределение текста (например, русские подписи для статусов). */
  label?: string;
};

export function StatusBadge({ status, kind = "neutral", className, label }: StatusBadgeProps) {
  const tone =
    kind === "purchase"
      ? (purchase[status] ?? "bg-muted text-muted-foreground")
      : kind === "shipment"
        ? (shipment[status] ?? "bg-muted text-muted-foreground")
        : "bg-primary/12 text-primary";

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium",
        !label && "capitalize",
        tone,
        className,
      )}
    >
      {label ?? status}
    </span>
  );
}

const dotBase = "h-1.5 w-1.5 shrink-0 rounded-full";

/** Активен / заблокирован — для пользователей и поставщиков. */
export function ActiveEntityBadge({ active, className }: { active: boolean; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
        active
          ? "bg-emerald-500/15 text-emerald-950 dark:text-emerald-50"
          : "bg-red-500/15 text-red-950 dark:text-red-50",
        className,
      )}
    >
      <span className={cn(dotBase, active ? "bg-emerald-500" : "bg-red-500")} aria-hidden />
      {active ? "Активен" : "Заблокирован"}
    </span>
  );
}

/** Роль учётной записи: admin / manager / viewer. */
export function RoleDotBadge({ role, className }: { role: string; className?: string }) {
  const r = role.toLowerCase();
  const tone =
    r === "admin"
      ? "bg-emerald-500/15 text-emerald-950 dark:text-emerald-50"
      : r === "viewer"
        ? "bg-muted text-muted-foreground"
        : "bg-sky-500/15 text-sky-950 dark:text-sky-50";
  const dot =
    r === "admin" ? "bg-emerald-500" : r === "viewer" ? "bg-muted-foreground/70" : "bg-sky-500";
  const label =
    r === "admin" ? "Администратор" : r === "viewer" ? "Наблюдатель" : r === "manager" ? "Менеджер" : role;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium", tone, className)}>
      <span className={cn(dotBase, dot)} aria-hidden />
      {label}
    </span>
  );
}
