import { ArrowLeft, ExternalLink } from "lucide-react";
import { Empty, HeroCutoutCard, HeroIcon, PlayerPhoto } from "@/components/bits";
import { formatDuration } from "@/lib/opendota";
import { buildMatchReport, type MatchRow } from "@/lib/partida";
import type { Player, X5Data } from "@/lib/store";
import { cn } from "@/lib/utils";

const k = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(".", ",")}k` : String(n));

/** Resumo de uma partida: placar, prêmios da zoeira, mortes e quem fez o quê. */
export function MatchView({ data, matchId }: { data: X5Data; matchId: string }) {
  const match = data.matches.find((m) => m.id === matchId);
  if (!match)
    return (
      <main className="mx-auto max-w-4xl px-4 py-10">
        <Empty>Partida não encontrada. Talvez tenha sido removida.</Empty>
      </main>
    );

  const byId = new Map(data.players.map((p) => [p.id, p]));
  const { rows, teamKills, awards } = buildMatchReport(match, data.stats);
  const maxDeaths = Math.max(1, ...rows.map((r) => r.deaths));
  const deathsSorted = [...rows].sort((a, b) => b.deaths - a.deaths);

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-6">
      <a href="#/partidas" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-gold">
        <ArrowLeft className="size-4" /> Partidas
      </a>

      {/* Placar */}
      <section className="overflow-hidden rounded-lg border border-border bg-lava">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 text-xs text-muted-foreground">
          <span>
            {new Date(match.playedAt + "T12:00:00").toLocaleDateString("pt-BR", { weekday: "long", day: "2-digit", month: "2-digit" })}{" "}
            · {formatDuration(match.durationSec)}
          </span>
          <a
            href={`https://www.opendota.com/matches/${match.externalMatchId}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 hover:text-gold"
          >
            #{match.externalMatchId} na OpenDota <ExternalLink className="size-3" />
          </a>
        </div>
        <div className="flex items-center justify-center gap-4 py-5 font-display sm:gap-8">
          <TeamName team="radiant" won={match.winner === "radiant"} />
          <span className="text-5xl font-extrabold tabular-nums">{match.radiantScore}</span>
          <span className="text-muted-foreground">x</span>
          <span className="text-5xl font-extrabold tabular-nums">{match.direScore}</span>
          <TeamName team="dire" won={match.winner === "dire"} />
        </div>
      </section>

      {/* Escalação: recorte de cada um com o herói que jogou nessa partida */}
      <section className="space-y-6">
        {(["radiant", "dire"] as const).map((team) => (
          <div key={team}>
            <h2
              className={cn(
                "mb-3 font-display text-lg font-bold",
                team === "radiant" ? "text-radiant" : "text-dire",
              )}
            >
              {team === "radiant" ? "Radiant" : "Dire"} {match.winner === team && "🏆"}
            </h2>
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
              {rows
                .filter((r) => r.team === team)
                .map((r) => (
                  <li key={r.playerId}>
                    <a href={`#/jogador/${r.playerId}`} className="block transition hover:scale-[1.03]">
                      <HeroCutoutCard
                        player={byId.get(r.playerId) ?? { nickname: "?", photo: null }}
                        heroId={r.heroId}
                        caption={`${r.kills}/${r.deaths}/${r.assists}`}
                        className={cn(match.winner === team && "ring-2 ring-gold/60")}
                      />
                    </a>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </section>

      {/* Prêmios */}
      {awards.length > 0 && (
        <section>
          <h2 className="mb-4 font-display text-2xl font-bold">Prêmios da partida</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {awards.map((a) => {
              const p = byId.get(a.playerId);
              const row = rows.find((r) => r.playerId === a.playerId);
              return (
                <li
                  key={a.key}
                  className={cn(
                    "flex flex-col gap-3 rounded-lg border bg-card p-4",
                    a.key === "mvp" ? "border-gold/60 bg-lava" : "border-border",
                  )}
                >
                  <p className={cn("text-xs font-bold uppercase tracking-wider", a.key === "mvp" ? "text-gold" : "text-muted-foreground")}>
                    {a.emoji} {a.label}
                  </p>
                  <a href={`#/jogador/${a.playerId}`} className="flex items-center gap-3 hover:text-gold">
                    <PlayerPhoto player={p ?? { nickname: "?", photo: null }} className="size-12 shrink-0 rounded-md text-base" />
                    <div className="min-w-0">
                      <p className="truncate font-display text-lg font-bold">{p?.nickname ?? "?"}</p>
                      <p className="text-sm font-semibold text-foreground/90">{a.fato}</p>
                    </div>
                    {row && <HeroIcon heroId={row.heroId} className="ml-auto w-14" />}
                  </a>
                  <p className="text-sm leading-snug text-muted-foreground">{a.frase}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Mortes */}
      <section className="rounded-lg border border-border bg-card p-4">
        <h2 className="mb-3 font-display text-xl font-bold">Quem mais morreu 💀</h2>
        <ul className="space-y-1.5">
          {deathsSorted.map((r) => (
            <li key={r.playerId} className="grid grid-cols-[7rem_1fr_2rem] items-center gap-2 text-sm sm:grid-cols-[10rem_1fr_2rem]">
              <span className="truncate font-semibold">{byId.get(r.playerId)?.nickname ?? "?"}</span>
              <span className="h-3 overflow-hidden rounded-full bg-secondary" aria-hidden>
                <span
                  className={cn("block h-full rounded-full", r.team === "radiant" ? "bg-radiant" : "bg-dire")}
                  style={{ width: `${(r.deaths / maxDeaths) * 100}%` }}
                />
              </span>
              <span className="text-right font-bold tabular-nums">{r.deaths}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">
          <span className="text-radiant">■</span> Radiant · <span className="text-dire">■</span> Dire
        </p>
      </section>

      {/* Times */}
      <section className="grid gap-4 lg:grid-cols-2">
        {(["radiant", "dire"] as const).map((team) => (
          <TeamTable
            key={team}
            team={team}
            won={match.winner === team}
            kills={teamKills[team]}
            rows={rows.filter((r) => r.team === team)}
            byId={byId}
          />
        ))}
      </section>
    </main>
  );
}

function TeamName({ team, won }: { team: "radiant" | "dire"; won: boolean }) {
  return (
    <span className={cn("text-sm font-bold sm:text-base", team === "radiant" ? "text-radiant" : "text-dire", won && "text-glow")}>
      {team === "radiant" ? `Radiant${won ? " 🏆" : ""}` : `${won ? "🏆 " : ""}Dire`}
    </span>
  );
}

function TeamTable({
  team,
  won,
  kills,
  rows,
  byId,
}: {
  team: "radiant" | "dire";
  won: boolean;
  kills: number;
  rows: MatchRow[];
  byId: Map<string, Player>;
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <p
        className={cn(
          "flex justify-between border-b border-border px-4 py-2 font-display font-bold",
          team === "radiant" ? "text-radiant" : "text-dire",
        )}
      >
        <span>
          {team === "radiant" ? "Radiant" : "Dire"} {won && "🏆"}
        </span>
        <span className="text-sm text-muted-foreground">{kills} abates</span>
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-[11px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left font-medium">Jogador</th>
              <th className="px-2 py-2 text-right font-medium">K/D/A</th>
              <th className="px-2 py-2 text-left font-medium">Participação</th>
              <th className="px-2 py-2 text-right font-medium">Dano</th>
              <th className="px-3 py-2 text-right font-medium">Ouro</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.playerId} className="border-t border-border/60">
                <td className="px-3 py-2">
                  <a href={`#/jogador/${r.playerId}`} className="flex items-center gap-2 hover:text-gold">
                    <HeroIcon heroId={r.heroId} className="w-10" />
                    <span className="max-w-[7rem] truncate font-semibold">{byId.get(r.playerId)?.nickname ?? "?"}</span>
                  </a>
                </td>
                <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums">
                  {r.kills}/{r.deaths}/{r.assists}
                </td>
                <td className="px-2 py-2">
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-14 overflow-hidden rounded-full bg-secondary" aria-hidden>
                      <span className="block h-full rounded-full bg-gold" style={{ width: `${Math.min(100, r.participation)}%` }} />
                    </span>
                    <span className="tabular-nums text-muted-foreground">{r.participation}%</span>
                  </span>
                </td>
                <td className="px-2 py-2 text-right tabular-nums text-muted-foreground">{k(r.heroDamage)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{k(r.netWorth)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
