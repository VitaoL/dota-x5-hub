import { useMemo } from "react";
import { Crown, Swords, Trophy, Users } from "lucide-react";
import { HeroCutoutCard, HeroName, MatchCard, PlayerPhoto } from "@/components/bits";
import { AwardBadge, EmptyState, Panel, Reveal, SectionHeading, Tag, TeamBar } from "@/components/broadcast";
import { AegisHero, type Champion } from "@/components/home/AegisHero";
import { Podium } from "@/components/home/Podium";
import { RankingTable } from "@/components/home/RankingTable";
import { Button } from "@/components/ui/button";
import { GangZoeira } from "@/components/zoeira";
import { useGangZoeira } from "@/lib/hooks";
import { pickMvp } from "@/lib/partida";
import { buildStandings, latestChampions, sortStandings, type SortKey, type Standing } from "@/lib/ranking";
import type { X5Data } from "@/lib/store";
import { cn } from "@/lib/utils";

export function Home({ data }: { data: X5Data }) {
  const standings = useMemo(() => buildStandings(data.players, data.matches, data.stats), [data]);
  const champs = useMemo(() => latestChampions(data.players, data.matches, data.stats), [data]);
  const gang = useGangZoeira(data.players);
  const top = (k: SortKey) => sortStandings([...standings], k)[0];
  const podium = sortStandings([...standings], "wins").slice(0, 3);

  // Portador da Aegis: o MVP (melhor KDA) do time que ganhou a última partida.
  const champion = useMemo<Champion | null>(() => {
    if (!champs || champs.players.length === 0) return null;
    const mvp = pickMvp(champs.match, data.stats);
    const player = champs.players.find((p) => p.id === mvp?.playerId) ?? champs.players[0];
    const stat = data.stats.find((s) => s.matchId === champs.match.id && s.playerId === player.id);
    return { player, heroId: stat?.heroId ?? 0, standing: standings.find((s) => s.player.id === player.id) };
  }, [champs, data.stats, standings]);

  const hasMatches = data.matches.length > 0;

  return (
    <main>
      <AegisHero champion={champion} matchCount={data.matches.length} playerCount={data.players.length} />

      <div className="shell space-y-14 py-10 sm:py-14">
        {/* Pódio */}
        <section aria-label="Pódio">
          <Reveal>
            <SectionHeading icon={Crown} kicker="Por vitórias" title="Pódio da Season" />
          </Reveal>
          <Podium top={podium} />
        </section>

        {/* Destaques */}
        {hasMatches && (
          <section aria-label="Destaques">
            <Reveal>
              <SectionHeading icon={Swords} kicker="Prêmios da galera" title="Destaques" />
            </Reveal>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
              <Highlight
                big
                award="mvp"
                label="MVP"
                note="Melhor KDA"
                s={top("kda")}
                value={(s) => `KDA ${s.kda.toFixed(2)}`}
                tone="gold"
              />
              <Highlight
                label="Matador"
                note="Mais abates"
                s={top("kills")}
                value={(s) => `${s.kills} abates`}
                tone="radiant"
                icon={<Swords aria-hidden className="size-5" />}
              />
              <Highlight
                award="garcom"
                label="Garçom"
                note="Mais assistências"
                s={top("assists")}
                value={(s) => `${s.assists} assistências`}
                tone="radiant"
              />
              <Highlight
                award="feeder"
                label="Rei do feed"
                note="Mais mortes"
                s={top("deaths")}
                value={(s) => `${s.deaths} mortes`}
                tone="dire"
              />
            </div>
          </section>
        )}

        {/* Bumper do patrocinador */}
        <Reveal>
          <Panel tone="gold" edge="gold" aria-label="Patrocinador" className="relative overflow-hidden px-5 py-5 sm:px-8">
            <div
              aria-hidden
              className="absolute inset-y-0 right-0 w-1/2 bg-gradient-to-l from-gold/15 to-transparent"
            />
            <div className="relative flex flex-wrap items-center justify-between gap-x-8 gap-y-2 pl-2">
              <div className="min-w-0">
                <Tag tone="gold">Oferecimento</Tag>
                <p className="mt-2 font-display text-4xl font-extrabold uppercase leading-none tracking-wide text-foreground sm:text-5xl">
                  Lanches VAZ
                </p>
              </div>
              <p className="max-w-xs text-sm text-foreground">O lanche oficial de quem feedou.</p>
            </div>
          </Panel>
        </Reveal>

        {/* Ranking */}
        <RankingTable players={data.players} matches={data.matches} stats={data.stats} standings={standings} />

        {/* Zoeira */}
        <GangZoeira
          rows={gang.rows}
          loading={gang.loading}
          failed={gang.failed}
          playerCount={data.players.length}
          matchCount={data.matches.length}
        />

        {/* Últimos campeões */}
        <section aria-label="Últimos campeões">
          <Reveal>
            <SectionHeading icon={Trophy} kicker="Última partida" title="Últimos campeões" />
          </Reveal>
          {champs && champs.players.length > 0 ? (
            <Reveal>
              <Panel tone={champs.match.winner === "radiant" ? "radiant" : "dire"} className="p-3 sm:p-5">
                <ul className="grid grid-cols-6 gap-2 sm:gap-3 md:grid-cols-5">
                  {champs.players.map((p, i) => (
                    <li key={p.id} className={cn("min-w-0 md:col-span-1", i < 3 ? "col-span-2" : "col-span-3")}>
                      <a
                        href={`#/jogador/${p.id}`}
                        className="group block focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <HeroCutoutCard
                          player={p}
                          heroId={
                            data.stats.find((s) => s.matchId === champs.match.id && s.playerId === p.id)?.heroId ?? 0
                          }
                          className="ring-1 ring-inset ring-gold/60 transition group-hover:ring-2 group-hover:ring-gold"
                        />
                      </a>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <Tag tone={champs.match.winner === "radiant" ? "radiant" : "dire"}>
                    Venceram de {champs.match.winner === "radiant" ? "Radiant" : "Dire"}
                  </Tag>
                  <span className="label-caps text-muted-foreground">
                    {new Date(champs.match.playedAt + "T12:00:00").toLocaleDateString("pt-BR")}
                  </span>
                  <div className="min-w-[10rem] flex-1">
                    <TeamBar
                      radiant={champs.match.radiantScore}
                      dire={champs.match.direScore}
                      winner={champs.match.winner}
                      size="sm"
                    />
                  </div>
                </div>
              </Panel>
            </Reveal>
          ) : (
            <EmptyState icon={Trophy} tone="gold" title="Aguardando a primeira vitória">
              O time campeão da última partida aparece aqui.
            </EmptyState>
          )}
        </section>

        {/* Mural */}
        <section aria-label="Mural das partidas">
          <Reveal>
            <SectionHeading
              icon={Swords}
              kicker="Mural"
              title="Últimas partidas"
              action={
                data.matches.length > 4 ? (
                  <a
                    href="#/partidas"
                    className="tap inline-flex items-center label-caps text-gold hover:text-accent focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    Ver todas
                  </a>
                ) : undefined
              }
            />
          </Reveal>
          {data.matches.length === 0 ? (
            <EmptyState
              icon={Users}
              title="Ainda não tem partida"
              action={
                <Button asChild>
                  <a href="#/times">Montar times</a>
                </Button>
              }
            >
              Monte os times, jogue o X5 e a primeira partida cai aqui.
            </EmptyState>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.matches.slice(0, 4).map((m, i) => (
                <Reveal key={m.id} delay={(i % 2) * 0.08}>
                  <MatchCard match={m} stats={data.stats} players={data.players} />
                </Reveal>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

const TONE = {
  gold: { text: "text-gold", box: "bg-gold text-gold-foreground" },
  radiant: { text: "text-radiant", box: "bg-radiant text-radiant-foreground" },
  dire: { text: "text-dire", box: "bg-dire-strong text-white" },
};

function Highlight({
  award,
  icon,
  label,
  note,
  s,
  value,
  tone,
  big,
}: {
  award?: Parameters<typeof AwardBadge>[0]["award"];
  icon?: React.ReactNode;
  label: string;
  note: string;
  s: Standing | undefined;
  value: (s: Standing) => string;
  tone: keyof typeof TONE;
  big?: boolean;
}) {
  const t = TONE[tone];
  const heroId = s?.heroes[0]?.heroId;
  return (
    <Panel
      as="a"
      href={s ? `#/jogador/${s.player.id}` : undefined}
      tone={big ? "gold" : "default"}
      edge={tone}
      light
      className={cn(
        "tap flex items-center gap-3 p-4 transition-transform hover:-translate-y-0.5",
        big ? "sm:col-span-2 lg:col-span-1 lg:flex-col lg:items-start lg:gap-4 lg:p-5" : "",
      )}
    >
      {s && (
        <PlayerPhoto
          player={s.player}
          className={cn("chamfer-sm shrink-0 text-base", big ? "size-20 lg:size-28" : "size-14")}
        />
      )}
      <div className="min-w-0 flex-1">
        <p className={cn("flex items-center gap-2 label-caps", t.text)}>
          {award ? (
            <AwardBadge award={award} size="sm" />
          ) : (
            <span aria-hidden className={cn("chamfer-sm inline-grid size-7 place-items-center", t.box)}>
              {icon}
            </span>
          )}
          {label}
          <span className="font-sans text-xs font-normal normal-case tracking-normal text-muted-foreground">
            {note}
          </span>
        </p>
        <p
          className={cn(
            "mt-1.5 truncate font-display font-bold uppercase leading-tight tracking-wide text-foreground",
            big ? "text-3xl" : "text-xl",
          )}
          title={s?.player.nickname}
        >
          {s?.player.nickname ?? "—"}
        </p>
        <p className="text-sm text-muted-foreground">
          {s ? value(s) : "Sem dados"}
          {big && heroId ? (
            <>
              {" · "}
              <HeroName heroId={heroId} />
            </>
          ) : null}
        </p>
      </div>
    </Panel>
  );
}
