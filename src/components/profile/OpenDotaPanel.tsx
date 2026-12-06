import { AlertTriangle, ExternalLink, IdCard, RefreshCw } from "lucide-react";
import { HeroIcon, HeroName } from "@/components/bits";
import { Panel } from "@/components/broadcast/Panel";
import { StatBar } from "@/components/broadcast/TeamBar";
import { Tag } from "@/components/broadcast/Tag";
import { Button } from "@/components/ui/button";
import type { usePlayerSummary, useZoeira } from "@/lib/hooks";
import { formatDuration } from "@/lib/opendota";
import type { Player } from "@/lib/store";
import { cn } from "@/lib/utils";

type Od = ReturnType<typeof usePlayerSummary>;
type Zo = ReturnType<typeof useZoeira>;

/** Seção "Na OpenDota": medalha, heróis, últimas partidas e lanes, com os estados de erro e de falta de ID. */
export function OpenDotaPanel({
  player,
  od,
  zo,
  isAdmin,
}: {
  player: Pick<Player, "nickname" | "dotaAccountId">;
  od: Od;
  zo: Zo;
  isAdmin: boolean;
}) {
  const busy = od.isFetching || zo.isFetching;
  // Atualizar busca de novo a OpenDota e a zoeira, juntas.
  const refresh = () => void Promise.all([od.refetch(), zo.refetch()]);

  if (!player.dotaAccountId) {
    return (
      <Panel as="section" aria-labelledby="opendota" chamfer="md" className="flex items-start gap-3 p-4 sm:p-5">
        <span aria-hidden className="chamfer-sm grid size-11 shrink-0 place-items-center bg-secondary text-muted-foreground">
          <IdCard className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 id="opendota" className="font-display text-xl font-bold uppercase tracking-wide">
            Sem ID do Dota
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {isAdmin
              ? `Sem o Friend ID, ${player.nickname} não liga nas partidas nem puxa dados da OpenDota. Edita ele em Jogadores e cola o ID.`
              : "Sem o ID, não dá pra puxar os dados da OpenDota. Pede pro organizador colocar."}
          </p>
          {isAdmin && (
            <Button asChild variant="outline" size="sm" className="mt-3">
              <a href="#/jogadores">Ir pra Jogadores</a>
            </Button>
          )}
        </div>
      </Panel>
    );
  }

  const header = (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 id="opendota" className="label-caps text-gold">
        Na OpenDota
      </h2>
      <div className="flex items-center gap-1">
        <Button size="sm" variant="ghost" onClick={refresh} disabled={busy} aria-label="Atualizar">
          <RefreshCw className={cn("size-4", busy && "animate-spin")} />
        </Button>
        <a
          href={`https://www.opendota.com/players/${player.dotaAccountId}`}
          target="_blank"
          rel="noreferrer"
          className="tap inline-flex items-center gap-1 px-2 text-sm text-muted-foreground hover:text-gold"
        >
          Abrir <ExternalLink className="size-3.5" />
        </a>
      </div>
    </div>
  );

  if (od.isLoading) {
    return (
      <Panel as="section" aria-labelledby="opendota" className="p-4 sm:p-5" aria-busy>
        {header}
        <div className="space-y-2" role="status">
          <div className="h-14 animate-pulse bg-secondary" />
          <div className="h-24 animate-pulse bg-secondary" />
          <span className="sr-only">Buscando na OpenDota…</span>
        </div>
      </Panel>
    );
  }

  if (od.error) {
    return (
      <Panel as="section" aria-labelledby="opendota" tone="dire" edge="dire" className="p-4 pl-5 sm:p-5 sm:pl-6">
        {header}
        <div role="alert" className="flex items-start gap-3">
          <AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0 text-dire" />
          <div className="min-w-0">
            <p className="font-display text-lg font-bold uppercase tracking-wide">A OpenDota não respondeu</p>
            <p className="mt-1 break-words text-sm text-muted-foreground">{(od.error as Error).message}</p>
            <Button size="sm" variant="outline" className="mt-3" onClick={refresh} disabled={busy}>
              <RefreshCw className={cn("size-4", busy && "animate-spin")} /> Tentar de novo
            </Button>
          </div>
        </div>
      </Panel>
    );
  }

  const d = od.data;
  if (!d) return null;
  const partial = !d.record || !d.topHeroes || !d.recent;

  return (
    <Panel as="section" aria-labelledby="opendota" className="p-4 sm:p-5">
      {header}
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          {d.avatarUrl && <img src={d.avatarUrl} alt="" loading="lazy" className="chamfer-sm size-14 shrink-0" />}
          <div className="min-w-0">
            <p className="truncate font-display text-xl font-bold uppercase leading-tight">{d.personaName}</p>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
              <Tag tone="gold">{d.medal}</Tag>
              {d.record && (
                <span>
                  {d.record.wins}V {d.record.losses}D ·{" "}
                  <span className={d.record.winrate >= 50 ? "text-radiant" : "text-dire"}>{d.record.winrate}%</span>
                </span>
              )}
            </p>
          </div>
        </div>

        {partial && (
          <p role="status" className="chamfer-sm bg-dire-deep px-3 py-2 text-sm">
            A OpenDota não respondeu parte dos dados agora. Clica em atualizar daqui a pouco.
          </p>
        )}

        <div>
          <h3 className="label-caps mb-2 text-muted-foreground">Heróis que mais joga</h3>
          {d.topHeroes?.length === 0 && <p className="text-sm text-muted-foreground">Sem heróis públicos ainda.</p>}
          <div className="grid gap-2 sm:grid-cols-3">
            {(d.topHeroes ?? []).map((h, i) => (
              <div key={h.heroId} className="chamfer-sm flex items-center gap-2 bg-secondary p-2">
                <span className="num w-5 text-center text-xl font-bold text-gold">{i + 1}</span>
                <HeroIcon heroId={h.heroId} className="w-14 shrink-0" />
                <div className="min-w-0 text-sm">
                  <p className="truncate font-semibold">
                    <HeroName heroId={h.heroId} />
                  </p>
                  <p className="text-muted-foreground">
                    {h.games} jogos · {h.winrate}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <h3 className="label-caps mb-2 text-muted-foreground">Últimas 5 partidas</h3>
          {!d.recent ? null : d.recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma partida recente pública.</p>
          ) : (
            <ul className="divide-y divide-border">
              {d.recent.map((m) => (
                <li key={m.matchId}>
                  <a
                    href={`https://www.opendota.com/matches/${m.matchId}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-11 items-center gap-2 px-1 py-1.5 text-sm hover:bg-secondary sm:gap-3"
                  >
                    <span
                      className={cn(
                        "chamfer-sm grid size-6 shrink-0 place-items-center font-display text-xs font-bold",
                        m.won ? "bg-radiant text-radiant-foreground" : "bg-dire-strong text-white",
                      )}
                    >
                      {m.won ? "V" : "D"}
                    </span>
                    <HeroIcon heroId={m.heroId} className="w-12 shrink-0" />
                    <span className="min-w-0 flex-1 truncate">
                      <HeroName heroId={m.heroId} />
                    </span>
                    <span className="num shrink-0 font-semibold">
                      {m.kills}/{m.deaths}/{m.assists}
                    </span>
                    <span className="hidden w-12 shrink-0 text-right text-xs text-muted-foreground sm:inline">
                      {formatDuration(m.durationSec)}
                    </span>
                    <span className="hidden w-20 shrink-0 text-right text-xs text-muted-foreground min-[400px]:inline">
                      {new Date(m.startedAt * 1000).toLocaleDateString("pt-BR")}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        {d.lanes && d.lanes.length > 0 && (
          <div>
            <h3 className="label-caps mb-2 text-muted-foreground">Onde joga (na vida toda)</h3>
            <ul className="space-y-3">
              {d.lanes.map((l, i) => (
                <li key={l.role} className="text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold">{l.label}</span>
                    <span className="text-xs text-muted-foreground">
                      {l.sharePct}% · {l.winrate}% de vitória
                    </span>
                  </div>
                  <StatBar value={l.sharePct} max={100} tone="gold" className="mt-1" />
                  {i === 0 && <p className="mt-1 text-xs text-muted-foreground">{l.joke}</p>}
                </li>
              ))}
            </ul>
          </div>
        )}

        {d.abandons !== null && d.abandons > 0 && (
          <p className="text-sm text-muted-foreground">
            Abandonou {d.abandons} {d.abandons === 1 ? "partida" : "partidas"} na vida. Ragequit registrado.
          </p>
        )}
      </div>
    </Panel>
  );
}
