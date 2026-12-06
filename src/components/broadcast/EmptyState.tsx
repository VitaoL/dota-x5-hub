import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { Panel } from "./Panel";

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  tone?: "neutral" | "gold";
  className?: string;
}

export function EmptyState({ icon: Icon, title, children, action, tone = "neutral", className }: EmptyStateProps) {
  return (
    <Panel
      tone={tone === "gold" ? "gold" : "default"}
      className={cn("flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:p-6", className)}
    >
      {Icon && (
        <span
          aria-hidden
          className={cn(
            "chamfer-sm grid size-12 shrink-0 place-items-center bg-secondary",
            tone === "gold" ? "text-gold" : "text-muted-foreground",
          )}
        >
          <Icon className="size-6" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="font-display text-xl font-bold uppercase tracking-wide text-foreground">{title}</p>
        {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </Panel>
  );
}
