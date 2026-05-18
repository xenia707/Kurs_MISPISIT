import { Pencil } from "lucide-react";
import * as React from "react";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/lib/cn";

export const RowEditButton = React.forwardRef<
  HTMLButtonElement,
  React.ComponentProps<typeof Button>
>(({ className, ...props }, ref) => (
  <Button
    ref={ref}
    type="button"
    variant="ghost"
    size="icon"
    className={cn(
      "h-8 w-8 shrink-0 text-muted-foreground opacity-0 transition-opacity hover:bg-muted/80 hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100",
      className,
    )}
    aria-label="Изменить"
    {...props}
  >
    <Pencil className="h-4 w-4" aria-hidden />
  </Button>
));
RowEditButton.displayName = "RowEditButton";
