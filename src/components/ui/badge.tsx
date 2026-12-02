import * as React from "react";
import { cn } from "@/lib/utils";

export function Badge({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & {
  variant?: "default" | "outline" | "gold" | "radiant" | "dire";
}) {
  const styles = {
    default: "bg-secondary text-secondary-foreground border-transparent",
    outline: "border-border text-muted-foreground bg-background/50",
    gold: "border-gold/40 bg-gold/15 text-gold",
    radiant: "border-radiant/40 bg-radiant/15 text-radiant",
    dire: "border-dire/40 bg-dire/15 text-dire",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        styles[variant],
        className,
      )}
      {...props}
    />
  );
}
