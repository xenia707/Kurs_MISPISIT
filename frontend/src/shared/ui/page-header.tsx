import { cn } from "@/shared/lib/cn";

type PageHeaderProps = {
  title: string;
  description?: string;
  className?: string;
};

export function PageHeader({ title, description, className }: PageHeaderProps) {
  return (
    <div className={cn("space-y-0.5", className)}>
      <h1 className="text-lg font-semibold tracking-tight md:text-xl">{title}</h1>
      {description ? <p className="max-w-3xl text-sm text-muted-foreground">{description}</p> : null}
    </div>
  );
}
