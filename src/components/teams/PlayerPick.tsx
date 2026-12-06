import { Check } from "lucide-react";
import { PlayerPhoto } from "@/components/bits";
import { cn } from "@/lib/utils";
import type { Player } from "@/lib/store";

/** Chip de jogador pra marcar quem joga hoje: foto, apelido e Força. */
export function PlayerPick({
  player,
  forca,
  games,
  selected,
  disabled,
  onToggle,
}: {
  player: Player;
  forca: number;
  games: number;
  selected: boolean;
  /** Time cheio e este jogador ainda não está marcado. */
  disabled: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled && !selected}
      onClick={onToggle}
      className={cn(
        "chamfer-sm tap flex w-full min-w-0 cursor-pointer items-center gap-3 p-2 pr-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring focus-visible:-outline-offset-3 disabled:cursor-not-allowed disabled:opacity-60",
        selected ? "bg-gold/15 ring-1 ring-inset ring-gold" : "bg-secondary hover:bg-line-strong",
      )}
    >
      <span className="relative shrink-0">
        <PlayerPhoto player={player} className="chamfer-sm size-11 text-base" />
        {selected && (
          <span
            aria-hidden
            className="absolute -bottom-1 -right-1 grid size-4 place-items-center bg-gold text-gold-foreground"
          >
            <Check className="size-3" strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold text-foreground">{player.nickname}</span>
        <span className="block text-xs text-muted-foreground">{games === 0 ? "sem partidas" : `${games} jogos`}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="num block text-xl font-bold leading-none text-foreground">{forca}</span>
        <span className="label-caps text-[10px] text-muted-foreground">Força</span>
      </span>
    </button>
  );
}
