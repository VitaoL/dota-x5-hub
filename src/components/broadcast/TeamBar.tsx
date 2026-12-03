import { cn } from "@/lib/utils";

export interface TeamBarProps {
  radiant: number;
  dire: number;
  format?: (n: number) => string;
  size?: "sm" | "md" | "lg";
  /** Destaca o lado vencedor. */
  winner?: "radiant" | "dire";
  /** Rótulo do que está sendo comparado (ex.: "Abates"), só pra leitor de tela. */
  label?: string;
  className?: string;
}

const H = { sm: "h-2", md: "h-3", lg: "h-4" } as const;

export function TeamBar({ radiant, dire, format, size = "md", winner, label, className }: TeamBarProps) {
  const fmt = format ?? ((n: number) => String(n));
  const total = radiant + dire;
  const pct = total > 0 ? (radiant / total) * 100 : 50;
  const neutral = total <= 0;
  const aria = `${label ? `${label}: ` : ""}Radiant ${fmt(radiant)} x ${fmt(dire)} Dire`;
  return (
    <div
      role="img"
      aria-label={aria}
      data-neutral={neutral || undefined}
      className={cn("relative flex w-full gap-px overflow-hidden bg-line-strong", H[size], className)}
    >
      <div
        className={cn(
          "h-full transition-[width] duration-700 ease-out",
          neutral ? "bg-line-strong" : "bg-radiant",
          winner === "dire" && "opacity-60",
        )}
        style={{ width: `${pct}%` }}
      />
      <div
        className={cn(
          "h-full flex-1",
          neutral ? "bg-line-strong" : "bg-dire",
          winner === "radiant" && "opacity-60",
        )}
      />
      <span
        aria-hidden
        className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-gold"
        style={{ left: `${pct}%` }}
      />
    </div>
  );
}

export interface StatBarProps {
  value: number;
  max: number;
  tone?: "gold" | "radiant" | "dire";
  className?: string;
}

const STAT_TONE = { gold: "bg-gold", radiant: "bg-radiant", dire: "bg-dire" } as const;

/** Barra fina de 0 a max; decorativa (o número vive no texto ao lado). */
export function StatBar({ value, max, tone = "gold", className }: StatBarProps) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  return (
    <div aria-hidden className={cn("h-1.5 w-full bg-line-strong", className)}>
      <div className={cn("h-full", STAT_TONE[tone])} style={{ width: `${pct}%` }} />
    </div>
  );
}
