import { m } from "motion/react";
import { PlayerPhoto } from "@/components/bits";
import { cn } from "@/lib/utils";
import type { Player } from "@/lib/store";

type Member = Player & { forca: number };

/** Coluna de um time no sorteio. Cada jogador entra na vez dele (Radiant, Dire, Radiant...), como num draft. */
export function TeamColumn({
  side,
  members,
  total,
  animate,
  stepMs = 220,
}: {
  side: "radiant" | "dire";
  members: Member[];
  total: number;
  animate: boolean;
  stepMs?: number;
}) {
  const radiant = side === "radiant";
  return (
    <section
      aria-label={radiant ? "Time Radiant" : "Time Dire"}
      className={cn("chamfer min-w-0 p-4", radiant ? "bg-team-radiant" : "bg-team-dire")}
    >
      <header className="flex items-baseline justify-between gap-3">
        <h3 className={cn("font-display text-2xl font-extrabold uppercase tracking-wide", radiant ? "text-radiant" : "text-dire")}>
          {radiant ? "Radiant" : "Dire"}
        </h3>
        <p className="text-sm text-muted-foreground">
          Força <span className="num text-2xl font-bold text-foreground">{total}</span>
        </p>
      </header>
      <ol className="mt-3 space-y-2">
        {members.map((p, i) => (
          <m.li
            key={p.id}
            initial={animate ? { opacity: 0, x: radiant ? -18 : 18 } : false}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.28, delay: (i * 2 + (radiant ? 0 : 1)) * (stepMs / 1000), ease: "easeOut" }}
            className="chamfer-sm flex min-w-0 items-center gap-3 bg-background/60 p-2 pr-3"
          >
            <PlayerPhoto player={p} className="chamfer-sm size-11 shrink-0 text-base" />
            <span className="min-w-0 flex-1 truncate font-semibold text-foreground">{p.nickname}</span>
            <span className="num shrink-0 text-xl font-bold text-foreground">{p.forca}</span>
          </m.li>
        ))}
      </ol>
    </section>
  );
}
