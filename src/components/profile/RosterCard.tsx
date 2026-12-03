import { Crown, Pencil, Trash2 } from "lucide-react";
import { Panel } from "@/components/broadcast/Panel";
import { ResultPips } from "@/components/broadcast/ResultPips";
import { Tag } from "@/components/broadcast/Tag";
import { Button } from "@/components/ui/button";
import type { RecentForm, Standing } from "@/lib/ranking";
import type { Player } from "@/lib/store";
import { cn } from "@/lib/utils";
import { PlayerPortrait, useSignatureHeroBg } from "./PlayerPortrait";

/**
 * Card da escalação. O líder do ranking ocupa duas colunas, com borda dourada; os outros levam a cor
 * do time pelo winrate (Radiant com 50% ou mais, Dire abaixo disso, sem cor enquanto não jogou).
 */
export function RosterCard({
  player,
  standing,
  form,
  leader,
  isAdmin,
  deleting,
  onEdit,
  onDelete,
}: {
  player: Player;
  standing: Standing | undefined;
  form: RecentForm;
  leader: boolean;
  isAdmin: boolean;
  deleting: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const heroBg = useSignatureHeroBg(player.hero);
  const games = standing?.games ?? 0;
  const edge = leader ? "gold" : games === 0 ? undefined : (standing?.winrate ?? 0) >= 50 ? "radiant" : "dire";

  return (
    <Panel
      as="article"
      tone={leader ? "gold" : "default"}
      edge={edge}
      light
      className="flex w-full min-w-0 flex-col transition-transform hover:-translate-y-0.5"
    >
      <a
        href={`#/jogador/${player.id}`}
        aria-label={`Abrir o perfil de ${player.nickname}`}
        className={cn("group relative z-[1] flex min-w-0 flex-1 focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-3", leader ? "flex-row" : "flex-col")}
      >
        <div className={cn("relative shrink-0", leader ? "w-1/2 min-h-60" : "aspect-[4/5] w-full")}>
          <PlayerPortrait player={player} heroBg={heroBg} />
          {leader && (
            <span className="absolute left-3 top-3 z-[1]">
              <Tag tone="gold" icon={Crown}>
                Líder
              </Tag>
            </span>
          )}
        </div>
        <div className={cn("flex min-w-0 flex-1 flex-col gap-1.5 p-3 pl-4", leader && "justify-end sm:p-5")}>
          <p
            className={cn(
              "truncate font-display font-bold uppercase leading-none tracking-wide group-hover:text-gold",
              leader ? "text-3xl sm:text-4xl" : "text-xl sm:text-2xl",
            )}
          >
            {player.nickname}
          </p>
          {player.hero && <p className="label-caps truncate text-accent">{player.hero}</p>}
          {games > 0 && standing ? (
            <>
              <p className="num text-base">
                <span className="text-radiant">{standing.wins}V</span>{" "}
                <span className="text-dire">{standing.losses}D</span>{" "}
                <span className="text-muted-foreground">· {standing.winrate}%</span>
              </p>
              <ResultPips results={form.results} />
            </>
          ) : (
            <p className="label-caps text-muted-foreground">Estreia pendente</p>
          )}
          {leader && player.description && (
            <p className="line-clamp-3 text-sm text-muted-foreground">{player.description}</p>
          )}
        </div>
      </a>

      {isAdmin && (
        <div className="relative z-[1] flex items-center justify-between gap-1 border-t border-border pl-4 pr-1">
          {!player.dotaAccountId ? (
            <span className="min-w-0 truncate text-xs text-dire">Sem ID do Dota</span>
          ) : (
            <span />
          )}
          <div className="flex shrink-0">
            <Button size="icon" variant="ghost" aria-label={`Editar ${player.nickname}`} onClick={onEdit}>
              <Pencil className="size-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="text-destructive"
              aria-label={`Excluir ${player.nickname}`}
              disabled={deleting}
              onClick={onDelete}
            >
              <Trash2 className="size-4" />
            </Button>
          </div>
        </div>
      )}
    </Panel>
  );
}
