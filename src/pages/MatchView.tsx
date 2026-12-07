import { ArrowLeft, ExternalLink, Skull, Trophy, Gift } from "lucide-react";
import { Empty } from "@/components/bits";
import { Panel, SectionHeading, StatBar, Tag, TeamBar } from "@/components/broadcast";
import { AwardCard } from "@/components/match/AwardCard";
import { compact, longDate } from "@/components/match/format";
import { TeamColumn } from "@/components/match/TeamColumn";
import { Button } from "@/components/ui/button";
import { formatDuration } from "@/lib/opendota";
import { buildMatchReport } from "@/lib/partida";
import type { X5Data } from "@/lib/store";
import { cn } from "@/lib/utils";

const TEAMS = ["radiant", "dire"] as const;

/** Pós-jogo de uma partida: vitória, placar, times lado a lado, prêmios da zoeira e mortes. */
export function MatchView({ data, matchId }: { data: X5Data; matchId: string }) {
  const match = data.matches.find((m) => m.id === matchId);
  if (!match)
    return (
      <main className="shell space-y-6 py-8">
        <Empty
          icon={Trophy}
          title="Partida não encontrada"
          action={
            <Button asChild>
              <a href="#/partidas">
                <ArrowLeft className="size-4" /> Voltar pras partidas
              </a>
            </Button>
          }
        >
          Talvez tenha sido removida pelo organizador.
        </Empty>
      </main>
    );

  const byId = new Map(data.players.map((p) => [p.id, p]));
  const { rows, teamKills, awards } = buildMatchReport(match, data.stats);
  const won = match.winner;
  const radiantWon = won === "radiant";
  const net = {
    radiant: rows.filter((r) => r.team === "radiant").reduce((s, r) => s + r.netWorth, 0),
    dire: rows.filter((r) => r.team === "dire").reduce((s, r) => s + r.netWorth, 0),
  };
  const maxNet = Math.max(1, ...rows.map((r) => r.netWorth));
  const maxDamage = Math.max(1, ...rows.map((r) => r.heroDamage));
  const maxDeaths = Math.max(1, ...rows.map((r) => r.deaths));
  const deathsSorted = [...rows].sort((a, b) => b.deaths - a.deaths);

  return (
    <main className="shell space-y-10 py-6">
      <a href="#/partidas" className="tap inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-gold">
        <ArrowLeft aria-hidden className="size-4" /> Partidas
      </a>

      {/* Banner de vitória */}
      <Panel
        as="section"
        tone={won}
        chamfer="lg"
        aria-label="Resultado da partida"
        className={cn("overflow-hidden", radiantWon ? "bg-team-radiant" : "bg-team-dire")}
      >
        <div className="px-5 py-6 sm:px-8 sm:py-8">
          <div className="flex flex-wrap items-center gap-2">
            <Tag tone="neutral">{longDate(match.playedAt)}</Tag>
            <Tag tone="neutral">{formatDuration(match.durationSec)}</Tag>
            {match.externalMatchId && match.source !== "print" ? (
              <a
                href={`https://www.opendota.com/matches/${match.externalMatchId}`}
                target="_blank"
                rel="noreferrer"
                className="tap ml-auto inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-gold"
              >
                #{match.externalMatchId} na OpenDota <ExternalLink aria-hidden className="size-3" />
              </a>
            ) : match.externalMatchId ? (
              <span className="ml-auto text-xs text-muted-foreground">#{match.externalMatchId}</span>
            ) : match.source === "print" ? (
              <Tag tone="neutral" className="ml-auto">
                Importada por print
              </Tag>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
            <div className="min-w-0">
              <p
                className={cn(
                  "font-ceremonial text-5xl font-extrabold uppercase leading-none tracking-wide sm:text-7xl",
                  radiantWon ? "text-radiant text-glow-radiant" : "text-dire text-glow-dire",
                )}
              >
                Vitória
              </p>
              <p className="mt-2 font-display text-3xl font-extrabold uppercase tracking-wide sm:text-4xl">
                {radiantWon ? "Radiant" : "Dire"}
              </p>
            </div>
            <p className="num text-6xl font-extrabold leading-none sm:text-7xl" aria-label={`Placar: Radiant ${match.radiantScore} a ${match.direScore} Dire`}>
              <span className={radiantWon ? "text-radiant" : "text-foreground"}>{match.radiantScore}</span>
              <span className="px-3 text-muted-foreground">x</span>
              <span className={radiantWon ? "text-foreground" : "text-dire"}>{match.direScore}</span>
            </p>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <p className="label-caps mb-1.5 text-muted-foreground">Abates</p>
              <TeamBar radiant={teamKills.radiant} dire={teamKills.dire} winner={won} size="lg" label="Abates" />
              <p className="num mt-1 flex justify-between text-sm font-semibold">
                <span className="text-radiant">{teamKills.radiant}</span>
                <span className="text-dire">{teamKills.dire}</span>
              </p>
            </div>
            <div>
              <p className="label-caps mb-1.5 text-muted-foreground">Patrimônio</p>
              <TeamBar
                radiant={net.radiant}
                dire={net.dire}
                format={compact}
                size="lg"
                label="Patrimônio"
                winner={net.radiant === net.dire ? undefined : net.radiant > net.dire ? "radiant" : "dire"}
              />
              <p className="num mt-1 flex justify-between text-sm font-semibold">
                <span className="text-radiant">{compact(net.radiant)}</span>
                <span className="text-dire">{compact(net.dire)}</span>
              </p>
            </div>
          </div>
        </div>
      </Panel>

      {/* Times lado a lado */}
      <section className="grid items-start gap-5 md:grid-cols-2">
        {TEAMS.map((team) => (
          <div key={team} className={cn("min-w-0", match.winner === team && "max-md:order-first")}>
            <TeamColumn
              team={team}
              won={match.winner === team}
              kills={teamKills[team]}
              netWorth={net[team]}
              rows={rows.filter((r) => r.team === team)}
              byId={byId}
              maxNet={maxNet}
              maxDamage={maxDamage}
            />
          </div>
        ))}
      </section>

      {/* Prêmios */}
      {awards.length > 0 && (
        <section>
          <SectionHeading title="Prêmios da partida" kicker="Zoeira" icon={Gift} />
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {awards.map((a, i) => (
              <AwardCard
                key={a.key}
                award={a}
                index={i}
                player={byId.get(a.playerId)}
                heroId={rows.find((r) => r.playerId === a.playerId)?.heroId}
                className={cn("min-w-0", a.key === "mvp" && "sm:col-span-2")}
              />
            ))}
          </ul>
        </section>
      )}

      {/* Mortes */}
      {rows.length > 0 && (
        <section>
          <SectionHeading title="Quem mais morreu" kicker="Mortes" icon={Skull} />
          <Panel className="p-4 sm:p-5">
            <ul className="space-y-2.5">
              {deathsSorted.map((r) => (
                <li
                  key={r.playerId}
                  className="grid grid-cols-[6.5rem_1fr_2rem] items-center gap-3 text-sm sm:grid-cols-[10rem_1fr_2rem]"
                >
                  <span className={cn("truncate font-semibold", r.team === "radiant" ? "text-radiant" : "text-dire")}>
                    {byId.get(r.playerId)?.nickname ?? "?"}
                  </span>
                  <StatBar value={r.deaths} max={maxDeaths} tone={r.team} />
                  <span className="num text-right font-bold">{r.deaths}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex gap-4 text-xs text-muted-foreground">
              <span className="text-radiant">Radiant</span>
              <span className="text-dire">Dire</span>
            </p>
          </Panel>
        </section>
      )}
    </main>
  );
}
