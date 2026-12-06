import { Crown } from "lucide-react";
import { Panel } from "@/components/broadcast/Panel";
import { Tag } from "@/components/broadcast/Tag";
import type { usePlayerSummary } from "@/lib/hooks";
import type { Player } from "@/lib/store";
import { PlayerPortrait, useParallax, useSignatureHeroBg } from "./PlayerPortrait";

/** Topo do perfil: retrato grande sobre o fundo do herói, apelido, herói da zoeira e medalha. */
export function ProfileHero({
  player,
  od,
  leader,
  children,
}: {
  player: Player;
  od: ReturnType<typeof usePlayerSummary>;
  leader: boolean;
  /** Atributos, ao lado do retrato a partir de md. */
  children: React.ReactNode;
}) {
  const heroBg = useSignatureHeroBg(player.hero);
  const parallaxRef = useParallax<HTMLElement>();
  return (
    <Panel
      as="section"
      ref={parallaxRef}
      tone="gold"
      chamfer="lg"
      aria-label={`Ficha de ${player.nickname}`}
      className="grid overflow-hidden md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
    >
      <div className="relative min-h-[22rem] sm:min-h-[26rem] md:min-h-[32rem]">
        <PlayerPortrait player={player} heroBg={heroBg} priority parallax />
        <div className="absolute inset-x-0 bottom-0 z-[1] p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            {leader && (
              <Tag tone="gold" icon={Crown}>
                Líder do ranking
              </Tag>
            )}
            {player.hero && <Tag tone="neutral">{player.hero}</Tag>}
            {od.data && od.data.medal !== "Sem medalha" && <Tag tone="gold">{od.data.medal}</Tag>}
          </div>
          <h1 className="text-glow mt-2 break-words font-display text-5xl font-extrabold uppercase leading-[0.95] tracking-wide sm:text-6xl">
            {player.nickname}
          </h1>
        </div>
      </div>

      <div className="relative z-[1] flex min-w-0 flex-col justify-end gap-4 bg-card/60 p-4 sm:p-6">
        {player.description && (
          <p className="whitespace-pre-line border-l-2 border-gold-deep pl-3 text-base">{player.description}</p>
        )}
        {children}
      </div>
    </Panel>
  );
}
