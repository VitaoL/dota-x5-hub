import { Camera, Castle, Coins, Crown, HandPlatter, Skull, Sparkles, TreePine, type LucideIcon } from "lucide-react";
import type { Award } from "@/lib/partida";
import { cn } from "@/lib/utils";

type AwardKey = Award["key"];

export const AWARD_ICON: Partial<Record<AwardKey, LucideIcon>> = {
  mvp: Crown,
  farm: Coins,
  garcom: HandPlatter,
  torre: Castle,
  feeder: Skull,
  turista: Camera,
  arvore: TreePine,
};

export type AwardTone = "gold" | "radiant" | "dire";

const TONES: Partial<Record<AwardKey, AwardTone>> = {
  mvp: "gold",
  farm: "gold",
  garcom: "radiant",
  torre: "radiant",
  feeder: "dire",
  turista: "dire",
  arvore: "dire",
};

export const awardTone = (key: AwardKey): AwardTone => TONES[key] ?? "gold";
export const awardIcon = (key: AwardKey): LucideIcon => AWARD_ICON[key] ?? Sparkles;

const TONE_CLASS: Record<AwardTone, string> = {
  gold: "bg-gold text-gold-foreground",
  radiant: "bg-radiant text-radiant-foreground",
  dire: "bg-dire-strong text-white",
};
const SIZE = {
  sm: { box: "size-7", icon: "size-4" },
  md: { box: "size-10", icon: "size-5" },
  lg: { box: "size-14", icon: "size-7" },
} as const;

export interface AwardBadgeProps {
  award: AwardKey;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/** Selo chanfrado com o ícone do prêmio (decorativo: o nome do prêmio fica no texto ao lado). */
export function AwardBadge({ award, size = "md", className }: AwardBadgeProps) {
  const Icon = awardIcon(award);
  const s = SIZE[size];
  return (
    <span
      aria-hidden
      className={cn("chamfer-sm inline-grid shrink-0 place-items-center", s.box, TONE_CLASS[awardTone(award)], className)}
    >
      <Icon className={s.icon} />
    </span>
  );
}
