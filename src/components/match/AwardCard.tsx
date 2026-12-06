import { useEffect, useRef, useState } from "react";
import { m } from "motion/react";
import { AwardBadge, awardTone, Panel } from "@/components/broadcast";
import { HeroCutoutCard, HeroIcon, PlayerPhoto } from "@/components/bits";
import { useInView, usePrefersReducedMotion } from "@/lib/fx";
import type { Award } from "@/lib/partida";
import type { Player } from "@/lib/store";
import { cn } from "@/lib/utils";

const TEXT = { gold: "text-gold", radiant: "text-radiant", dire: "text-dire" } as const;

/** Prêmio da partida como carta colecionável: sobe e vira ao entrar na tela (parada com movimento reduzido). */
export function AwardCard({
  award,
  player,
  heroId,
  index,
  className,
}: {
  award: Award;
  player: Player | undefined;
  heroId: number | undefined;
  index: number;
  className?: string;
}) {
  const reduced = usePrefersReducedMotion();
  const ref = useRef<HTMLLIElement>(null);
  const inView = useInView(ref);
  const [forced, setForced] = useState(false);
  useEffect(() => {
    if (reduced) return;
    const id = window.setTimeout(() => setForced(true), 1200);
    return () => window.clearTimeout(id);
  }, [reduced]);

  const mvp = award.key === "mvp";
  const tone = awardTone(award.key);
  const who = player ?? { nickname: "?", photo: null };

  const card = (
    <Panel
      as="article"
      tone={mvp ? "gold" : tone === "gold" ? "default" : tone}
      light={mvp}
      chamfer={mvp ? "lg" : "md"}
      className={cn("flex h-full flex-col gap-3 p-4", mvp && "bg-arena p-5 shadow-glow-gold")}
    >
      <div className="flex items-center gap-3">
        <AwardBadge award={award.key} size={mvp ? "lg" : "md"} />
        <p className={cn("label-caps", mvp ? "text-base text-gold" : cn("text-sm", TEXT[tone]))}>{award.label}</p>
        {heroId !== undefined && <HeroIcon heroId={heroId} className="ml-auto w-14" />}
      </div>

      <a
        href={`#/jogador/${award.playerId}`}
        className={cn("flex min-w-0 items-center gap-3 hover:text-gold", mvp && "sm:gap-5")}
      >
        {mvp && heroId !== undefined ? (
          <HeroCutoutCard player={who} heroId={heroId} caption={award.fato} className="w-28 shrink-0 sm:w-36" />
        ) : (
          <PlayerPhoto player={who} className="chamfer-sm size-14 shrink-0 text-lg" />
        )}
        <div className="min-w-0">
          <p
            className={cn(
              "truncate font-display font-extrabold uppercase leading-none",
              mvp ? "text-4xl text-glow sm:text-5xl" : "text-2xl",
            )}
          >
            {who.nickname}
          </p>
          <p className="mt-1.5 text-sm font-semibold text-foreground">{award.fato}</p>
        </div>
      </a>

      <p className="text-sm leading-snug text-muted-foreground">{award.frase}</p>
    </Panel>
  );

  if (reduced) return <li className={className}>{card}</li>;

  const shown = inView || forced;
  return (
    <m.li
      ref={ref}
      className={className}
      style={{ perspective: 900, transformOrigin: "50% 100%" }}
      initial={{ opacity: 0, y: 28, rotateX: -35 }}
      animate={shown ? { opacity: 1, y: 0, rotateX: 0 } : { opacity: 0, y: 28, rotateX: -35 }}
      transition={{ duration: 0.6, delay: Math.min(index, 6) * 0.08, ease: [0.22, 1, 0.36, 1] }}
    >
      {card}
    </m.li>
  );
}
