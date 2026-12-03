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
    default: "tag-neutral",
    outline: "bg-transparent text-muted-foreground shadow-[inset_0_0_0_1px_var(--border)]",
    gold: "tag-gold",
    radiant: "tag-radiant",
    dire: "tag-dire",
  };
  return (
    <span
      className={cn(
        "tag",
        styles[variant],
        className,
      )}
      {...props}
    />
  );
}
