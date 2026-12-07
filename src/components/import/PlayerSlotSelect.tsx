import { cn } from "@/lib/utils";

export interface SlotPlayer {
  id: string;
  nickname: string;
}

/** Escolhe quem da galera ocupa o slot. Quem já está em outro slot aparece desabilitado. */
export function PlayerSlotSelect({
  value,
  players,
  takenElsewhere,
  label,
  onChange,
}: {
  value: string;
  players: SlotPlayer[];
  takenElsewhere: Set<string>;
  label: string;
  onChange: (playerId: string) => void;
}) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={cn(
        "chamfer-sm h-11 w-full min-w-0 border border-input bg-background px-2 text-sm",
        !value && "text-muted-foreground",
      )}
    >
      <option value="">— ninguém da galera —</option>
      {players.map((p) => (
        <option key={p.id} value={p.id} disabled={takenElsewhere.has(p.id) && p.id !== value}>
          {p.nickname}
          {takenElsewhere.has(p.id) && p.id !== value ? " (já em outro slot)" : ""}
        </option>
      ))}
    </select>
  );
}
