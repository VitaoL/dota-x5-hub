import { useMemo } from "react";
import { ArrowLeft, ExternalLink, RefreshCw } from "lucide-react";
import { Empty, HeroIcon, HeroName, MatchCard, PlayerPhoto } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { ZoeiraCard } from "@/components/zoeira";
import { usePlayerSummary, useZoeira } from "@/lib/hooks";
import { formatDuration } from "@/lib/opendota";
import { buildStandings, playerRelationships, type FriendRelation } from "@/lib/ranking";
import type { X5Data } from "@/lib/store";
import { cn } from "@/lib/utils";

export function PlayerProfile({ data, playerId }: { data: X5Data; playerId: string }) {
  const player = data.players.find((p) => p.id === playerId);
  const standing = useMemo(
    () => (player ? buildStandings([player], data.matches, data.stats)[0] : null),
    [player, data],
  );
  const od = usePlayerSummary(player?.dotaAccountId ?? null);
  const zo = useZoeira(player?.dotaAccountId ?? null);
  const rel = useMemo(
    () => (player ? playerRelationships(player.id, data.players, data.matches, data.stats) : null),
    [player, data],
  );

  if (!player || !standing) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-10">
        <Empty>Esse jogador não existe (ou foi removido).</Empty>
      </main>
    );
  }

  const myMatchIds = new Set(data.stats.filter((s) => s.playerId === player.id).map((s) => s.matchId));
  const myMatches = data.matches.filter((m) => myMatchIds.has(m.id));

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      <a href="#/jogadores" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-gold">
        <ArrowLeft className="size-4" /> Jogadores
      </a>

      <section className="grid gap-6 md:grid-cols-[minmax(0,340px)_1fr]">
        <PlayerPhoto player={player} className="aspect-square w-full rounded-lg ring-2 ring-gold/40" />
        <div className="space-y-4">
          <div>
            <h1 className="font-display text-4xl font-extrabold">{player.nickname}</h1>
            {player.hero && (
              <p className="mt-2 inline-flex rounded-full border border-accent/40 bg-accent/10 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-accent">
                {player.hero}
              </p>
            )}
            {player.description && <p className="mt-3 whitespace-pre-line">{player.description}</p>}
          </div>

          <div>
            <h2 className="mb-2 text-xs font-bold uppercase tracking-wider text-gold">No X5 da galera</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Stat label="Jogos" value={standing.games} />
              <Stat label="Vitórias" value={`${standing.wins} (${standing.winrate}%)`} />
              <Stat label="K / D / A" value={`${standing.kills}/${standing.deaths}/${standing.assists}`} />
              <Stat label="KDA" value={standing.kda.toFixed(2)} tone="text-gold" />
            </div>
            {standing.heroes.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {standing.heroes.slice(0, 6).map((h) => (
                  <span key={h.heroId} className="flex items-center gap-1.5 rounded-md bg-secondary py-1 pl-1 pr-2 text-xs">
                    <HeroIcon heroId={h.heroId} className="w-8" />
                    <HeroName heroId={h.heroId} fallback={h.heroName} /> ×{h.games}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* OpenDota */}
          <div className="rounded-lg border border-border bg-card p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-gold">Na OpenDota</h2>
              {player.dotaAccountId && (
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" onClick={() => od.refetch()} disabled={od.isFetching} aria-label="Atualizar">
                    <RefreshCw className={cn("size-4", od.isFetching && "animate-spin")} />
                  </Button>
                  <a
                    href={`https://www.opendota.com/players/${player.dotaAccountId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-gold"
                  >
                    Abrir <ExternalLink className="size-3" />
                  </a>
                </div>
              )}
            </div>

            {!player.dotaAccountId ? (
              <p className="text-sm text-muted-foreground">Sem ID do Dota cadastrado. Pede pro organizador colocar.</p>
            ) : od.isLoading ? (
              <p className="text-sm text-muted-foreground">Buscando na OpenDota…</p>
            ) : od.error ? (
              <p className="text-sm text-dire">{(od.error as Error).message}</p>
            ) : od.data ? (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  {od.data.avatarUrl && <img src={od.data.avatarUrl} alt="" className="size-12 rounded-md" />}
                  <div>
                    <p className="font-semibold">{od.data.personaName}</p>
                    <p className="text-sm text-muted-foreground">
                      {od.data.medal}
                      {od.data.record && (
                        <>
                          {" "}· {od.data.record.wins}V {od.data.record.losses}D ·{" "}
                          <span className={od.data.record.winrate >= 50 ? "text-radiant" : "text-dire"}>
                            {od.data.record.winrate}%
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                </div>

                {(!od.data.record || !od.data.topHeroes || !od.data.recent) && (
                  <p className="rounded-md border border-dire/40 bg-dire/10 px-3 py-2 text-xs">
                    A OpenDota não respondeu parte dos dados agora. Clica em atualizar (↻) daqui a pouco.
                  </p>
                )}

                <div>
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">Heróis que mais joga</p>
                  {od.data.topHeroes?.length === 0 && (
                    <p className="text-sm text-muted-foreground">Sem heróis públicos ainda.</p>
                  )}
                  <div className="grid gap-2 sm:grid-cols-3">
                    {(od.data.topHeroes ?? []).map((h, i) => (
                      <div key={h.heroId} className="flex items-center gap-2 rounded-md bg-secondary p-2">
                        <span className="font-display text-lg font-bold text-gold">{i + 1}</span>
                        <HeroIcon heroId={h.heroId} className="w-14" />
                        <div className="min-w-0 text-xs">
                          <p className="truncate font-semibold"><HeroName heroId={h.heroId} /></p>
                          <p className="text-muted-foreground">
                            {h.games} jogos · {h.winrate}%
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">Últimas 5 partidas</p>
                  {!od.data.recent ? null : od.data.recent.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Nenhuma partida recente pública.</p>
                  ) : (
                    <ul className="space-y-1">
                      {od.data.recent.map((m) => (
                        <li key={m.matchId}>
                          <a
                            href={`https://www.opendota.com/matches/${m.matchId}`}
                            target="_blank"
                            rel="noreferrer"
                            className="flex items-center gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-secondary"
                          >
                            <span
                              className={cn(
                                "w-6 text-center text-xs font-bold",
                                m.won ? "text-radiant" : "text-dire",
                              )}
                            >
                              {m.won ? "V" : "D"}
                            </span>
                            <HeroIcon heroId={m.heroId} className="w-12" />
                            <span className="min-w-0 flex-1 truncate">
                              <HeroName heroId={m.heroId} />
                            </span>
                            <span className="tabular-nums">
                              {m.kills}/{m.deaths}/{m.assists}
                            </span>
                            <span className="hidden w-12 text-right text-xs text-muted-foreground sm:inline">
                              {formatDuration(m.durationSec)}
                            </span>
                            <span className="w-20 text-right text-xs text-muted-foreground">
                              {new Date(m.startedAt * 1000).toLocaleDateString("pt-BR")}
                            </span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {od.data.lanes && od.data.lanes.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-semibold text-muted-foreground">Onde joga (na vida toda)</p>
                    <ul className="space-y-1.5">
                      {od.data.lanes.map((l) => (
                        <li key={l.role} className="text-sm">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-semibold">{l.label}</span>
                            <span className="text-xs text-muted-foreground">
                              {l.sharePct}% · {l.winrate}% de vitória
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                            <div className="h-full rounded-full bg-gold" style={{ width: `${l.sharePct}%` }} />
                          </div>
                          {l === od.data!.lanes![0] && <p className="mt-0.5 text-xs text-muted-foreground">{l.joke}</p>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {od.data.abandons !== null && od.data.abandons > 0 && (
                  <p className="text-xs text-muted-foreground">
                    🏃 Abandonou {od.data.abandons} {od.data.abandons === 1 ? "partida" : "partidas"} na vida. Ragequit registrado.
                  </p>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {player.dotaAccountId &&
        (zo.data ? (
          <ZoeiraCard z={zo.data} />
        ) : zo.isLoading ? (
          <p className="rounded-lg border border-border p-6 text-center text-sm text-muted-foreground">
            Puxando a ficha corrida na OpenDota…
          </p>
        ) : zo.error ? (
          <p className="rounded-lg border border-dire/40 bg-dire/10 p-4 text-sm">{(zo.error as Error).message}</p>
        ) : null)}

      {rel && (rel.bestBuddy || rel.fregues || rel.nemesis) && (
        <section className="grid gap-3 sm:grid-cols-3">
          <Relation title="Parça da sorte 🤝" r={rel.bestBuddy} text={(r) => `${r.wins} vitórias juntos (${r.winrate}%)`} />
          <Relation title="Freguês 😎" r={rel.fregues} text={(r) => `ganhou ${r.wins} de ${r.games} contra ele`} />
          <Relation title="Pai no X5 😭" r={rel.nemesis} text={(r) => `perdeu ${r.losses} de ${r.games} contra ele`} />
        </section>
      )}

      <section>
        <h2 className="mb-4 font-display text-2xl font-bold">Partidas no X5</h2>
        {myMatches.length === 0 ? (
          <Empty>Ainda não jogou nenhum X5 registrado.</Empty>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {myMatches.map((m) => (
              <MatchCard key={m.id} match={m} stats={data.stats} players={data.players} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

function Relation({
  title,
  r,
  text,
}: {
  title: string;
  r: FriendRelation | null;
  text: (r: FriendRelation) => string;
}) {
  return (
    <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
      {r && <PlayerPhoto player={r.friend} className="size-12 shrink-0 rounded-md text-sm" />}
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wider text-gold">{title}</p>
        {r ? (
          <>
            <a href={`#/jogador/${r.friend.id}`} className="block truncate font-semibold hover:text-gold">
              {r.friend.nickname}
            </a>
            <p className="text-xs text-muted-foreground">{text(r)}</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Ainda ninguém</p>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: React.ReactNode; tone?: string }) {
  return (
    <div className="rounded-md bg-secondary p-3">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("font-display text-xl font-bold", tone)}>{value}</p>
    </div>
  );
}
