import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SectionHeadingProps {
  title: string;
  kicker?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  level?: 1 | 2;
  className?: string;
  id?: string;
}

export function SectionHeading({ title, kicker, icon: Icon, action, level = 2, className, id }: SectionHeadingProps) {
  const H = level === 1 ? "h1" : "h2";
  return (
    <header className={cn("mb-5", className)}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          {kicker && <p className="label-caps text-gold">{kicker}</p>}
          <H
            id={id}
            className={cn(
              "flex min-w-0 items-center gap-2.5 font-display font-bold uppercase leading-none tracking-wide text-foreground",
              level === 1 ? "text-4xl sm:text-5xl" : "text-2xl sm:text-3xl",
            )}
          >
            {Icon && <Icon aria-hidden className="size-[0.8em] shrink-0 text-gold" />}
            <span className="min-w-0 break-words">{title}</span>
          </H>
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      <div aria-hidden className="rule-gold mt-3" />
    </header>
  );
}
