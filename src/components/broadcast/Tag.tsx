import type { HTMLAttributes, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type TagTone = "gold" | "radiant" | "dire" | "neutral" | "live";

const TONE: Record<TagTone, string> = {
  gold: "tag-gold",
  radiant: "tag-radiant",
  dire: "tag-dire",
  neutral: "tag-neutral",
  live: "tag-live",
};

export interface TagProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  tone?: TagTone;
  icon?: LucideIcon;
  children: ReactNode;
}

export function Tag({ tone = "neutral", icon: Icon, className, children, ...rest }: TagProps) {
  return (
    <span className={cn("tag", TONE[tone], className)} {...rest}>
      {Icon && <Icon aria-hidden className="size-3.5 shrink-0" />}
      {children}
    </span>
  );
}
