import type { ReactNode } from "react";
import { cn } from "@/shared/lib/cn";

type FormSectionProps = {
  title: string;
  hint?: string;
  children: ReactNode;
  className?: string;
};

export function FormSection({ title, hint, children, className }: FormSectionProps) {
  return (
    <section className={cn("space-y-3 rounded-lg border border-border/80 bg-muted/15 p-4", className)}>
      <div>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <div className="space-y-3">{children}</div>
    </section>
  );
}
