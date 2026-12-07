import { useState } from "react";
import { ExternalLink, Inbox, Swords, Trash2 } from "lucide-react";
import { useHeroes } from "@/lib/hooks";
import { cutoutUrl, heroBackgroundUrl, imageUrl } from "@/lib/images";
import { formatDuration, heroOf } from "@/lib/opendota";
import { pickMvp } from "@/lib/partida";
import type { Match, MatchStat, Player } from "@/lib/store";
import { AwardBadge, EmptyState, Panel, Tag, TeamBar } from "@/components/broadcast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PlayerPhoto({
  player,
  className,
}: {
  player: Pick<Player, "nickname" | "photo">;
  className?: string;
}) {
  const src = imageUrl(player.photo);
  // guarda a fonte que falhou (e não um booleano): trocar a foto volta a tentar carregar
  const [brokenSrc, setBrokenSrc] = useState<string | null>(null);
  if (!src || brokenSrc === src) {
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
      onError={() => setBrokenSrc(src)}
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
  const [cutoutBrokenSrc, setCutoutBrokenSrc] = useState<string | null>(null);
  const cutoutSrc = cutoutUrl(player.photo);
  const cutout = cutoutSrc && cutoutBrokenSrc !== cutoutSrc ? cutoutSrc : null;
  const photoSrc = imageUrl(player.photo);
  const [photoBrokenSrc, setPhotoBrokenSrc] = useState<string | null>(null);
  const hasPhoto = !cutout && !!photoSrc && photoBrokenSrc !== photoSrc;
  const heroBg = bg && (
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
  );

  return (
    <div className={cn("chamfer relative aspect-[3/4] overflow-hidden bg-secondary", className)}>
      {cutout ? (
        <>
          {heroBg}
          <img
            src={cutout}
            alt={player.nickname}
            loading="lazy"
            onError={() => setCutoutBrokenSrc(cutout)}
            className="absolute inset-x-0 bottom-0 h-[88%] w-full object-contain object-bottom drop-shadow-[0_0_12px_rgba(0,0,0,0.7)]"
          />
        </>
      ) : hasPhoto ? (
        <img
          src={photoSrc}
          alt={player.nickname}
          loading="lazy"
          onError={() => setPhotoBrokenSrc(photoSrc)}
          className="absolute inset-0 size-full bg-secondary object-cover"
        />
      ) : (
        <>
          {heroBg}
          <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-black/30 to-black/70" />
          <div className="absolute inset-x-0 top-[34%] flex justify-center">
            <span
              aria-hidden
              className="chamfer-sm border border-primary/60 bg-black/65 px-5 py-2 font-display text-5xl font-extrabold uppercase leading-none tracking-wide text-primary shadow-[0_0_18px_rgba(0,0,0,0.6)]"
            >
              {player.nickname.slice(0, 2).toUpperCase()}
            </span>
          </div>
        </>
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent px-2 pb-2 pt-8">
        <p className="truncate font-display text-sm font-bold text-white">{player.nickname}</p>
        <p className="truncate text-[11px] text-white/90">{caption ?? hero.name}</p>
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
      className={cn("chamfer-sm aspect-[16/9] w-12 shrink-0 object-cover", className)}
    />
  ) : (
    <span
      title={hero.name}
      className={cn("chamfer-sm inline-block aspect-[16/9] w-12 shrink-0 bg-secondary", className)}
    />
  );
}

export function HeroName({ heroId, fallback }: { heroId: number; fallback?: string }) {
  const { data: heroes } = useHeroes();
  const name = heroes?.[heroId]?.name || fallback || heroOf(undefined, heroId).name;
  return <>{name}</>;
}

const fmtDate = (playedAt: string) => new Date(playedAt + "T12:00:00").toLocaleDateString("pt-BR");

/** Um slot de herói no card: retrato 16:9 ou, sem jogador cadastrado, um espaço neutro. */
function HeroSlot({ heroId, who, empty }: { heroId?: number; who?: string; empty?: boolean }) {
  const { data: heroes } = useHeroes();
  if (empty || heroId === undefined) {
    return <span aria-hidden className="chamfer-sm block aspect-[16/9] w-full bg-secondary/60 ring-1 ring-inset ring-line-strong" />;
  }
  const hero = heroOf(heroes, heroId);
  const label = who ? `${hero.name} (${who})` : hero.name;
  return hero.img ? (
    <img
      src={hero.img}
      alt={label}
      title={label}
      loading="lazy"
      className="chamfer-sm block aspect-[16/9] w-full object-cover"
    />
  ) : (
    <span role="img" aria-label={label} title={label} className="chamfer-sm block aspect-[16/9] w-full bg-secondary" />
  );
}

/** Card do mural: placar de transmissão, 5x5 de heróis, MVP e (para o organizador) o botão de remover. */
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
  const mvp = pickMvp(match, rows);
  const mvpPlayer = mvp ? byId.get(mvp.playerId) : undefined;
  const [confirm, setConfirm] = useState(false);
  const won = match.winner;
  const winnerName = won === "radiant" ? "Radiant" : "Dire";

  return (
    <Panel as="article" edge={won} className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-2 px-4 pb-2 pl-5 pt-3">
        <Tag tone="neutral">{fmtDate(match.playedAt)}</Tag>
        <Tag tone="neutral">{formatDuration(match.durationSec)}</Tag>
        {match.externalMatchId && match.source !== "print" ? (
          <a
            href={`https://www.opendota.com/matches/${match.externalMatchId}`}
            target="_blank"
            rel="noreferrer"
            aria-label={`Partida ${match.externalMatchId} na OpenDota (abre em outra aba)`}
            className="tap ml-auto inline-flex min-w-0 items-center justify-end gap-1 text-xs text-muted-foreground hover:text-gold"
          >
            <span className="truncate">#{match.externalMatchId}</span>
            <ExternalLink aria-hidden className="size-3 shrink-0" />
          </a>
        ) : match.externalMatchId ? (
          <span className="ml-auto min-w-0 truncate text-xs text-muted-foreground">#{match.externalMatchId}</span>
        ) : match.source === "print" ? (
          <Tag tone="neutral" className="ml-auto">
            Importada por print
          </Tag>
        ) : null}
      </div>

      <a
        href={`#/partida/${match.id}`}
        className={cn(
          "group mx-2 block px-3 py-3 transition-colors hover:brightness-110 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-3",
          won === "radiant" ? "bg-team-radiant" : "bg-team-dire",
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <p
            className={cn(
              "min-w-0 truncate font-display text-2xl font-extrabold uppercase leading-none tracking-wide",
              won === "radiant" ? "text-radiant text-glow-radiant" : "text-dire text-glow-dire",
            )}
          >
            Vitória {winnerName}
          </p>
          <p className="num shrink-0 text-3xl font-extrabold leading-none">
            <span className={won === "radiant" ? "text-radiant" : "text-foreground"}>{match.radiantScore}</span>
            <span className="px-1.5 text-muted-foreground">x</span>
            <span className={won === "dire" ? "text-dire" : "text-foreground"}>{match.direScore}</span>
          </p>
        </div>
        <TeamBar
          radiant={match.radiantScore}
          dire={match.direScore}
          winner={won}
          size="md"
          label="Abates"
          className="mt-3"
        />
        <p className="label-caps mt-2 text-gold group-hover:underline">Ver partida completa →</p>
      </a>

      <div className="space-y-2 px-4 py-3 pl-5">
        {(["radiant", "dire"] as const).map((team) => {
          const teamRows = rows.filter((r) => r.team === team).slice(0, 5);
          return (
            <div key={team} className="flex items-center gap-2">
              <span
                className={cn(
                  "label-caps w-7 shrink-0 text-xs",
                  team === "radiant" ? "text-radiant" : "text-dire",
                )}
              >
                {team === "radiant" ? "RAD" : "DIRE"}
              </span>
              <ul className="grid min-w-0 flex-1 grid-cols-5 gap-1">
                {Array.from({ length: 5 }, (_, i) => {
                  const r = teamRows[i];
                  return (
                    <li key={i} className="min-w-0">
                      <HeroSlot
                        empty={!r}
                        heroId={r?.heroId}
                        who={r ? byId.get(r.playerId)?.nickname : undefined}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="mt-auto flex flex-col gap-1 border-t border-line-strong px-4 py-2 pl-5">
        {mvp ? (
          <div className="flex min-h-11 items-center gap-2.5">
            <AwardBadge award="mvp" size="sm" />
            <span className="label-caps text-gold">MVP</span>
            <a
              href={`#/jogador/${mvp.playerId}`}
              className="tap flex min-w-0 flex-1 items-center truncate font-display text-lg font-bold hover:text-gold"
            >
              <span className="truncate">{mvpPlayer?.nickname ?? "?"}</span>
            </a>
            <span className="num shrink-0 text-sm text-muted-foreground">
              {mvp.kills}/{mvp.deaths}/{mvp.assists}
            </span>
          </div>
        ) : (
          <p className="flex min-h-11 items-center text-sm text-muted-foreground">Sem MVP registrado nessa partida.</p>
        )}

        {onDelete && (
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line-strong pt-2">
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
      </div>
    </Panel>
  );
}

/** Estado vazio de uma lista. Sem `title`, usa um título genérico e o texto vira a descrição. */
export function Empty({
  children,
  title,
  icon,
  action,
}: {
  children?: React.ReactNode;
  title?: string;
  icon?: React.ComponentProps<typeof EmptyState>["icon"];
  action?: React.ReactNode;
}) {
  return (
    <EmptyState icon={icon ?? (title ? Swords : Inbox)} title={title ?? "Nada por aqui ainda"} action={action}>
      {children}
    </EmptyState>
  );
}
