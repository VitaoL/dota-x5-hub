import { useMemo } from "react";
import { Tag } from "@/components/broadcast";
import type { HeroInfo } from "@/lib/opendota";
import { updateRow, type ReviewRow, type ReviewState, type StatKey, type Team } from "@/lib/scoreboard/review";
import type { NickMatch } from "@/lib/scoreboard/nickmatch";
import { cn } from "@/lib/utils";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { PlayerSlotSelect, type SlotPlayer } from "./PlayerSlotSelect";

const FIELD = "chamfer-sm h-11 w-full min-w-0 border bg-background px-2 text-sm md:h-10";

/** Campo numérico: vazio = null (nunca vira 0). */
export function NumField({
  label,
  short,
  value,
  uncertain,
  missing,
  onChange,
}: {
  label: string;
  short: string;
  value: number | null;
  uncertain?: boolean;
  /** Obrigatório para salvar e está vazio. */
  missing?: boolean;
  onChange: (v: number | null) => void;
}) {
  return (
    <label className="block min-w-0 text-xs text-muted-foreground">
      <span className="label-caps">
        {short}
        {uncertain && <span className="sr-only"> (leitura incerta)</span>}
        {missing && <span className="sr-only"> (obrigatório, vazio)</span>}
      </span>
      <input
        aria-label={label}
        inputMode="numeric"
        value={value === null ? "" : String(value)}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, "");
          onChange(digits === "" ? null : Number(digits));
        }}
        className={cn(FIELD, "mt-0.5 text-foreground", missing ? "border-dire" : uncertain ? "border-gold" : "border-input")}
      />
    </label>
  );
}

export const STAT_FIELDS: { key: StatKey; short: string; name: string }[] = [
  { key: "kills", short: "K", name: "Abates" },
  { key: "deaths", short: "D", name: "Mortes" },
  { key: "assists", short: "A", name: "Assistências" },
  { key: "netWorth", short: "Patrimônio", name: "Patrimônio" },
  { key: "gpm", short: "GPM", name: "GPM" },
  { key: "xpm", short: "XPM", name: "XPM" },
  { key: "heroDamage", short: "Dano heróis", name: "Dano em heróis" },
  { key: "towerDamage", short: "Dano torres", name: "Dano em torres" },
];

function ReadOnly({ label, value }: { label: string; value: number | null }) {
  return (
    <span>
      {label} <b className="num text-foreground">{value ?? "—"}</b>
    </span>
  );
}

function Row({
  row,
  heroList,
  players,
  link,
  taken,
  match,
  manual,
  onRow,
  onLink,
}: {
  row: ReviewRow;
  heroList: HeroInfo[];
  players: SlotPlayer[];
  link: string;
  taken: Set<string>;
  match: NickMatch | undefined;
  manual: boolean;
  onRow: (patch: Partial<ReviewRow>) => void;
  onLink: (playerId: string) => void;
}) {
  const who = row.name || `slot ${row.slot}`;
  const heroUncertain = row.uncertain.includes("heroId") || row.heroId === 0;
  return (
    <li className="chamfer-sm min-w-0 space-y-3 border border-line-strong bg-background/60 p-3" data-slot={row.slot}>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <span className="min-w-0 break-words text-base font-bold">{row.name || "(sem nome)"}</span>
        {row.nameTruncated && <Tag tone="neutral">cortado</Tag>}
        {row.uncertain.includes("name") && <span className="sr-only">nome com leitura incerta</span>}
        {link && <ConfidenceBadge level={match?.level ?? "none"} manual={manual} />}
        {!link && <ConfidenceBadge level="none" />}
      </div>

      <div className="grid min-w-0 gap-2 sm:grid-cols-2">
        <label className="block min-w-0 text-xs text-muted-foreground">
          <span className="label-caps">
            Herói
            {heroUncertain && <span className="sr-only"> (leitura incerta)</span>}
          </span>
          <select
            aria-label={`Herói de ${who}`}
            value={row.heroId}
            onChange={(e) => onRow({ heroId: Number(e.target.value) })}
            className={cn(FIELD, "mt-0.5 text-foreground", heroUncertain ? "border-gold" : "border-input")}
          >
            <option value={0}>— escolher herói —</option>
            {heroList.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
          {row.heroId === 0 && <span className="mt-0.5 block text-xs font-semibold text-dire">Herói não identificado</span>}
          {row.heroId === 0 && row.heroRead && <span className="mt-0.5 block text-xs text-muted-foreground">Lido no print: {row.heroRead}</span>}
        </label>
        <div className="min-w-0 text-xs text-muted-foreground">
          <span className="label-caps">Quem é</span>
          <div className="mt-0.5">
            <PlayerSlotSelect label={`Jogador de ${who}`} value={link} players={players} takenElsewhere={taken} onChange={onLink} />
          </div>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-2 gap-2 md:grid-cols-4">
        {STAT_FIELDS.map((f) => (
          <NumField
            key={f.key}
            short={f.short}
            label={`${f.name} de ${who}`}
            value={row[f.key]}
            uncertain={row.uncertain.includes(f.key)}
            missing={Boolean(link) && row[f.key] === null}
            onChange={(v) => onRow({ [f.key]: v } as Partial<ReviewRow>)}
          />
        ))}
      </div>

      <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
        <ReadOnly label="Nível" value={row.level} />
        <ReadOnly label="LH" value={row.lastHits} />
        <ReadOnly label="DN" value={row.denies} />
        <ReadOnly label="Cura" value={row.healing} />
        <span>(não entram no ranking)</span>
      </p>
    </li>
  );
}

export function ReviewTable({
  state,
  onState,
  heroes,
  players,
  links,
  matches,
  manual,
  onLink,
}: {
  state: ReviewState;
  onState: (s: ReviewState) => void;
  heroes: Record<number, HeroInfo> | undefined;
  players: SlotPlayer[];
  links: Record<number, string>;
  matches: Record<number, NickMatch>;
  manual: Set<number>;
  onLink: (slot: number, playerId: string) => void;
}) {
  const heroList = useMemo(
    () => Object.values(heroes ?? {}).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")),
    [heroes],
  );
  const chosen = Object.entries(links).filter(([, id]) => id);

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-2">
      {(["radiant", "dire"] as Team[]).map((team) => (
        <section
          key={team}
          aria-label={team === "radiant" ? "Radiant" : "Dire"}
          className={cn("min-w-0 space-y-2 p-2", team === "radiant" ? "bg-radiant/10" : "bg-dire/10")}
        >
          <h3 className={cn("label-caps text-sm", team === "radiant" ? "text-radiant" : "text-dire")}>
            {team === "radiant" ? "Radiant" : "Dire"}
          </h3>
          <ul className="space-y-2">
            {state.rows
              .filter((r) => r.team === team)
              .map((row) => (
                <Row
                  key={row.slot}
                  row={row}
                  heroList={heroList}
                  players={players}
                  link={links[row.slot] ?? ""}
                  taken={new Set(chosen.filter(([s]) => Number(s) !== row.slot).map(([, id]) => id))}
                  match={matches[row.slot]}
                  manual={manual.has(row.slot)}
                  onRow={(patch) => onState(updateRow(state, row.slot, patch))}
                  onLink={(id) => onLink(row.slot, id)}
                />
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
