import { Flame, Skull } from "lucide-react";
import { cn } from "@/lib/utils";

export interface ResultPipsProps {
  /** Mais antigo primeiro, mais novo por último. */
  results: boolean[];
  max?: number;
  className?: string;
}

export function ResultPips({ results, max = 5, className }: ResultPipsProps) {
  const shown = results.slice(-max);
  const empty = Math.max(0, max - shown.length);
  const wins = shown.filter(Boolean).length;
  const text = shown.length
    ? `Últimas ${shown.length}: ${wins} vitórias, ${shown.length - wins} derrotas`
    : "Sem partidas ainda";
  return (
    <span className={cn("inline-flex items-center gap-1", className)}>
      {Array.from({ length: empty }, (_, i) => (
        <span key={`e${i}`} aria-hidden className="chamfer-sm size-5 bg-secondary" />
      ))}
      {shown.map((won, i) => (
        <span
          key={i}
          aria-hidden
          className={cn(
            "chamfer-sm grid size-5 place-items-center font-display text-xs font-bold leading-none",
            won ? "bg-radiant text-radiant-foreground" : "bg-dire-strong text-white",
          )}
        >
          {won ? "V" : "D"}
        </span>
      ))}
      <span className="sr-only">{text}</span>
    </span>
  );
}

export interface StreakProps {
  kind: "win" | "loss";
  count: number;
  className?: string;
}

/** Sequência: 2+ vitórias (chama) ou 3+ derrotas (caveira). Abaixo disso, nada. */
export function Streak({ kind, count, className }: StreakProps) {
  if (kind === "win" && count >= 2) {
    return (
      <span className={cn("inline-flex items-center gap-1 label-caps text-radiant", className)}>
        <Flame aria-hidden className="size-4" />
        {count} vitórias seguidas
      </span>
    );
  }
  if (kind === "loss" && count >= 3) {
    return (
      <span className={cn("inline-flex items-center gap-1 label-caps text-dire", className)}>
        <Skull aria-hidden className="size-4" />
        {count} derrotas seguidas
      </span>
    );
  }
  return null;
}
