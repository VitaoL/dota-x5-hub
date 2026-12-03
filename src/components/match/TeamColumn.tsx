import { HeroIcon, PlayerPhoto } from "@/components/bits";
import { Panel, StatBar, Tag } from "@/components/broadcast";
import type { MatchRow } from "@/lib/partida";
import type { Player } from "@/lib/store";
import { cn } from "@/lib/utils";
import { compact } from "./format";

type Team = "radiant" | "dire";

/** Um lado da partida: cabeçalho do time e uma linha por jogador (empilhada, sem tabela, cabe em 320px). */
export function TeamColumn({
  team,
  won,
  kills,
  netWorth,
  rows,
  byId,
  maxNet,
  maxDamage,
}: {
  team: Team;
  won: boolean;
  kills: number;
  netWorth: number;
  rows: MatchRow[];
  byId: Map<string, Player>;
  maxNet: number;
  maxDamage: number;
}) {
  const radiant = team === "radiant";
  return (
    <Panel
      as="section"
      tone={won ? team : "default"}
      edge={team}
      aria-label={radiant ? "Time Radiant" : "Time Dire"}
      className={cn("min-w-0", won ? "shadow-panel" : "")}
    >
      <header
        className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3", won ? (radiant ? "bg-team-radiant" : "bg-team-dire") : "")}
      >
        <h2
          className={cn(
            "font-display font-extrabold uppercase leading-none tracking-wide",
            radiant ? "text-radiant" : "text-dire",
            won ? "text-4xl" : "text-2xl",
          )}
        >
          {radiant ? "Radiant" : "Dire"}
        </h2>
        {won ? <Tag tone="gold">Vencedor</Tag> : <Tag tone="neutral">Derrota</Tag>}
        <p className="num ml-auto text-sm text-muted-foreground">
          {kills} abates · {compact(netWorth)} de patrimônio
        </p>
      </header>

      <ul className="divide-y divide-line-strong">
        {rows.map((r) => {
          const p = byId.get(r.playerId);
          return (
            <li key={r.playerId} className="space-y-2.5 px-5 py-3">
              <div className="flex min-w-0 items-center gap-3">
                <HeroIcon heroId={r.heroId} className={won ? "w-20" : "w-16"} />
                <a
                  href={`#/jogador/${r.playerId}`}
                  className="tap flex min-w-0 flex-1 items-center gap-2 hover:text-gold"
                >
                  <PlayerPhoto
                    player={p ?? { nickname: "?", photo: null }}
                    className="chamfer-sm size-9 shrink-0 text-sm"
                  />
                  <span className={cn("truncate font-display font-bold", won ? "text-xl" : "text-lg")}>
                    {p?.nickname ?? "?"}
                  </span>
                </a>
                <p className="num shrink-0 text-lg font-bold" aria-label={`${r.kills} abates, ${r.deaths} mortes, ${r.assists} assistências`}>
                  {r.kills}
                  <span className="text-muted-foreground">/</span>
                  <span className="text-dire">{r.deaths}</span>
                  <span className="text-muted-foreground">/</span>
                  {r.assists}
                </p>
              </div>

              <dl className="grid grid-cols-3 gap-3 text-xs">
                <div className="min-w-0">
                  <dt className="label-caps text-muted-foreground">Particip.</dt>
                  <dd className="num mt-0.5 text-sm font-semibold">{r.participation}%</dd>
                  <StatBar value={r.participation} max={100} tone="gold" className="mt-1" />
                </div>
                <div className="min-w-0">
                  <dt className="label-caps text-muted-foreground">Patrimônio</dt>
                  <dd className="num mt-0.5 text-sm font-semibold">{compact(r.netWorth)}</dd>
                  <StatBar value={r.netWorth} max={maxNet} tone={team} className="mt-1" />
                </div>
                <div className="min-w-0">
                  <dt className="label-caps text-muted-foreground">Dano herói</dt>
                  <dd className="num mt-0.5 text-sm font-semibold">{compact(r.heroDamage)}</dd>
                  <StatBar value={r.heroDamage} max={maxDamage} tone={team} className="mt-1" />
                </div>
              </dl>
            </li>
          );
        })}
        {rows.length === 0 && <li className="px-5 py-4 text-sm text-muted-foreground">Ninguém da galera registrado nesse lado.</li>}
      </ul>
    </Panel>
  );
}
