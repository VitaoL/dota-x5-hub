import { useState } from "react";
import { Crown, Trash2 } from "lucide-react";
import { useHeroes } from "@/lib/hooks";
import { cutoutUrl, heroBackgroundUrl, imageUrl } from "@/lib/images";
import { formatDuration, heroOf } from "@/lib/opendota";
import type { Match, MatchStat, Player } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PlayerPhoto({
  player,
  className,
}: {
  player: Pick<Player, "nickname" | "photo">;
  className?: string;
}) {
  const [broken, setBroken] = useState(false);
  const src = imageUrl(player.photo);
  if (!src || broken) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-secondary font-display text-5xl font-extrabold text-muted-foreground",
          className,
        )}
      >
        {player.nickname.slice(0, 2).toUpperCase()}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={player.nickname}
      loading="lazy"
      onError={() => setBroken(true)}
      className={cn("bg-secondary object-cover", className)}
    />
  );
}

/**
 * Card do jogador com o herói da partida atrás: fundo de public/fundos-herois (ou a arte oficial
 * se o herói ainda não tem fundo próprio) e o recorte sem fundo do jogador por cima.
 * Sem recorte, mostra a foto normal.
 */
export function HeroCutoutCard({
  player,
  heroId,
  caption,
  className,
}: {
  player: Pick<Player, "nickname" | "photo">;
  heroId: number;
  caption?: React.ReactNode;
  className?: string;
}) {
  const { data: heroes } = useHeroes();
  const hero = heroOf(heroes, heroId);
  const localBg = heroBackgroundUrl(hero);
  const bg = localBg ?? hero.img;
  const [cutoutBroken, setCutoutBroken] = useState(false);
  const cutout = cutoutBroken ? null : cutoutUrl(player.photo);

  return (
    <div className={cn("relative aspect-[3/4] overflow-hidden rounded-lg bg-secondary", className)}>
      {cutout ? (
        <>
          {bg && (
            <img
              src={bg}
              alt=""
              aria-hidden
              loading="lazy"
              className={cn(
                "absolute inset-0 size-full object-cover",
                localBg ? "object-top opacity-80" : "scale-125 opacity-60 blur-[2px]",
              )}
            />
          )}
          <img
            src={cutout}
            alt={player.nickname}
            loading="lazy"
            onError={() => setCutoutBroken(true)}
            className="absolute inset-x-0 bottom-0 h-[88%] w-full object-contain object-bottom drop-shadow-[0_0_12px_rgba(0,0,0,0.7)]"
          />
        </>
      ) : (
        <PlayerPhoto player={player} className="absolute inset-0 size-full text-3xl" />
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-2 pb-2 pt-8">
        <p className="truncate font-display text-sm font-bold text-white">{player.nickname}</p>
        <p className="truncate text-[11px] text-white/75">{caption ?? hero.name}</p>
      </div>
    </div>
  );
}

export function HeroIcon({ heroId, className }: { heroId: number; className?: string }) {
  const { data: heroes } = useHeroes();
  const hero = heroOf(heroes, heroId);
  return hero.img ? (
    <img
      src={hero.img}
      alt={hero.name}
      title={hero.name}
      loading="lazy"
      className={cn("aspect-[16/9] w-12 shrink-0 rounded-sm object-cover", className)}
    />
  ) : (
    <span
      title={hero.name}
      className={cn("inline-block aspect-[16/9] w-12 shrink-0 rounded-sm bg-secondary", className)}
    />
  );
}

export function HeroName({ heroId, fallback }: { heroId: number; fallback?: string }) {
  const { data: heroes } = useHeroes();
  const name = heroes?.[heroId]?.name ?? fallback ?? heroOf(undefined, heroId).name;
  return <>{name}</>;
}

/** Card do mural: placar, quem jogou com qual herói e (para o organizador) o botão de remover. */
export function MatchCard({
  match,
  stats,
  players,
  onDelete,
  deleting,
}: {
  match: Match;
  stats: MatchStat[];
  players: Player[];
  onDelete?: () => void;
  deleting?: boolean;
}) {
  const byId = new Map(players.map((p) => [p.id, p]));
  const rows = stats.filter((s) => s.matchId === match.id);
  const mvp = [...rows]
    .filter((r) => r.team === match.winner)
    .sort((a, b) => (b.kills + b.assists) / Math.max(1, b.deaths) - (a.kills + a.assists) / Math.max(1, a.deaths))[0];
  const [confirm, setConfirm] = useState(false);

  return (
    <article className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2 text-xs text-muted-foreground">
        <a
          href={`https://www.opendota.com/matches/${match.externalMatchId}`}
          target="_blank"
          rel="noreferrer"
          className="truncate hover:text-gold"
        >
          #{match.externalMatchId}
        </a>
        <span className="shrink-0">
          {new Date(match.playedAt + "T12:00:00").toLocaleDateString("pt-BR")} · {formatDuration(match.durationSec)}
        </span>
      </div>

      <a
        href={`#/partida/${match.id}`}
        title="Ver resumo da partida"
        className="flex items-center justify-center gap-4 bg-secondary/60 py-3 font-display transition hover:bg-secondary"
      >
        <span className={cn("text-sm font-bold text-radiant", match.winner === "radiant" && "text-glow")}>
          Radiant {match.winner === "radiant" && "🏆"}
        </span>
        <span className="text-3xl font-extrabold">{match.radiantScore}</span>
        <span className="text-muted-foreground">x</span>
        <span className="text-3xl font-extrabold">{match.direScore}</span>
        <span className={cn("text-sm font-bold text-dire", match.winner === "dire" && "text-glow")}>
          {match.winner === "dire" && "🏆"} Dire
        </span>
      </a>

      <div className="grid gap-3 p-3 sm:grid-cols-2">
        {(["radiant", "dire"] as const).map((team) => (
          <ul key={team} className="space-y-1.5">
            {rows
              .filter((r) => r.team === team)
              .map((r) => {
                const p = byId.get(r.playerId);
                return (
                  <li key={r.playerId} className="flex items-center gap-2 text-sm">
                    <HeroIcon heroId={r.heroId} className="w-10" />
                    <span className="flex min-w-0 flex-1 items-center gap-1">
                      <a href={`#/jogador/${r.playerId}`} className="truncate font-semibold hover:text-gold">
                        {p?.nickname ?? "?"}
                      </a>
                      {mvp?.playerId === r.playerId && (
                        <Crown className="size-3.5 shrink-0 text-gold" aria-label="MVP da partida" />
                      )}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {r.kills}/{r.deaths}/{r.assists}
                    </span>
                  </li>
                );
              })}
          </ul>
        ))}
      </div>

      <a
        href={`#/partida/${match.id}`}
        className="block border-t border-border px-4 py-2 text-center text-sm font-semibold text-gold transition hover:bg-secondary/60"
      >
        Ver resumo da partida: MVP, feeder e zoeira →
      </a>

      {onDelete && (
        <div className="flex justify-end gap-2 border-t border-border px-3 py-2">
          {confirm ? (
            <>
              <span className="mr-auto self-center text-xs text-muted-foreground">Apagar essa partida do ranking?</span>
              <Button size="sm" variant="ghost" onClick={() => setConfirm(false)} disabled={deleting}>
                Não
              </Button>
              <Button size="sm" variant="dire" onClick={onDelete} disabled={deleting}>
                {deleting ? "Apagando…" : "Sim, apagar"}
              </Button>
            </>
          ) : (
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setConfirm(true)}>
              <Trash2 className="size-4" /> Remover partida
            </Button>
          )}
        </div>
      )}
    </article>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-border p-8 text-center text-muted-foreground">
      {children}
    </p>
  );
}
