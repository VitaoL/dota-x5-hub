import { useState } from "react";
import { ArrowRight, Crown, Swords, Users } from "lucide-react";
import { AegisScene } from "@/components/aegis/AegisScene";
import { PlayerPhoto } from "@/components/bits";
import { Tag } from "@/components/broadcast";
import { Button } from "@/components/ui/button";
import { SEASON } from "@/config";
import { useHeroes } from "@/lib/hooks";
import { cutoutUrl, heroBackgroundUrl } from "@/lib/images";
import { heroOf } from "@/lib/opendota";
import type { Standing } from "@/lib/ranking";
import type { Player } from "@/lib/store";

export interface Champion {
  player: Player;
  heroId: number;
  standing?: Standing;
}

function Ctas() {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Button asChild size="lg" className="w-full sm:w-auto">
        <a href="#/jogar">
          <Swords className="size-5" /> Jogar <ArrowRight className="size-5" />
        </a>
      </Button>
      <Button asChild size="lg" variant="outline" className="w-full sm:w-auto">
        <a href="#/times">
          <Users className="size-5" /> Montar times
        </a>
      </Button>
    </div>
  );
}

/** Portador da Aegis: o campeão da última partida em pé sobre a arte do herói, com a Aegis ao lado. */
export function AegisHero({
  champion,
  matchCount,
  playerCount,
}: {
  champion: Champion | null;
  matchCount: number;
  playerCount: number;
}) {
  const { data: heroes } = useHeroes();
  const [cutoutBroken, setCutoutBroken] = useState(false);
  const hero = champion ? heroOf(heroes, champion.heroId) : null;
  const art = hero ? (heroBackgroundUrl(hero) ?? hero.img) : null;
  const artIsLocal = hero ? Boolean(heroBackgroundUrl(hero)) : false;
  const cutout = champion && !cutoutBroken ? cutoutUrl(champion.player.photo) : null;
  const st = champion?.standing;

  return (
    <section
      aria-label="Portador da Aegis"
      className="relative isolate overflow-hidden border-b border-line-strong bg-arena"
    >
      {/* Arte do herói de assinatura, bem escurecida pra o texto sempre ler */}
      {art && (
        <img
          src={art}
          alt=""
          aria-hidden
          className={
            artIsLocal
              ? "absolute inset-0 -z-20 size-full object-cover object-top opacity-40"
              : "absolute inset-0 -z-20 size-full scale-125 object-cover opacity-25 blur-[2px]"
          }
        />
      )}
      <div
        aria-hidden
        className="absolute inset-0 -z-10 bg-gradient-to-r from-background via-background/90 to-background/30 lg:to-transparent"
      />
      <div
        aria-hidden
        className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-t from-background to-transparent"
      />
      {/* Brilho de brasa atrás do campeão */}
      <div
        aria-hidden
        className="absolute -z-10 aspect-square w-[34rem] max-w-none rounded-full bg-gold/20 blur-3xl max-lg:left-1/2 max-lg:top-1/3 max-lg:-translate-x-1/2 lg:right-[8%] lg:top-1/4"
      />
      <AegisScene
        align="right"
        className={`absolute inset-x-0 bottom-0 -z-10 h-80 sm:h-96 lg:inset-y-0 lg:h-auto ${
          champion ? "opacity-70 max-lg:opacity-60" : "h-[22rem] opacity-90 sm:h-[26rem]"
        }`}
      />

      <div className="shell relative grid items-end gap-0 pt-8 lg:min-h-[clamp(34rem,72vh,42rem)] lg:grid-cols-12 lg:pt-14">
        <div className="relative z-10 pb-6 lg:col-span-6 lg:pb-16">
          <div className="flex flex-wrap items-center gap-2">
            <Tag tone="gold">{SEASON}</Tag>
            <Tag tone={champion ? "live" : "neutral"} icon={Crown}>
              {champion ? "Portador da Aegis" : "Aegis sem dono"}
            </Tag>
            {st && (
              <Tag tone="neutral">
                {st.wins}V {st.losses}D
              </Tag>
            )}
          </div>

          {champion ? (
            <>
              <h1 className="mt-4 break-words font-ceremonial text-4xl font-extrabold uppercase leading-[1.05] text-gold text-glow sm:text-6xl lg:text-7xl">
                {champion.player.nickname}
              </h1>
              <p className="mt-3 max-w-md text-base text-foreground">
                Levou a última partida
                {hero && champion.heroId ? <> de <b>{hero.name}</b></> : null}. Quem derruba o dono da Aegis?
              </p>
            </>
          ) : (
            <>
              <h1 className="mt-4 font-ceremonial text-4xl font-extrabold uppercase leading-[1.05] text-gold text-glow sm:text-6xl lg:text-7xl">
                A Aegis está sem dono
              </h1>
              <p className="mt-3 max-w-md text-base text-foreground">
                Ninguém ganhou uma partida ainda. Monte os times e leve a primeira.
              </p>
            </>
          )}

          <p className="label-caps mt-4 text-muted-foreground">
            X5 da Galera · {matchCount} {matchCount === 1 ? "partida" : "partidas"} · {playerCount}{" "}
            {playerCount === 1 ? "jogador" : "jogadores"}
          </p>
          <div className="mt-6">
            <Ctas />
          </div>
        </div>

        {!champion && <div aria-hidden className="h-[22rem] sm:h-[26rem] lg:hidden" />}
        {champion && (
          <div className="relative z-0 mx-auto -mt-2 h-80 w-full max-w-sm self-end sm:h-96 lg:absolute lg:bottom-0 lg:left-[44%] lg:mt-0 lg:h-[34rem] lg:w-[32rem] lg:max-w-none">
            {cutout ? (
              <img
                src={cutout}
                alt={champion.player.nickname}
                loading="eager"
                fetchPriority="high"
                decoding="async"
                onError={() => setCutoutBroken(true)}
                className="absolute inset-x-0 bottom-0 size-full object-contain object-bottom drop-shadow-[0_0_28px_rgba(0,0,0,0.7)]"
              />
            ) : (
              <PlayerPhoto
                player={champion.player}
                className="chamfer-lg absolute bottom-0 left-1/2 aspect-[3/4] h-[92%] -translate-x-1/2 text-6xl"
              />
            )}
          </div>
        )}
      </div>
    </section>
  );
}
