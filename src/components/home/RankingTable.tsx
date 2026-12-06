import { useMemo, useState } from "react";
import { Trophy } from "lucide-react";
import { PlayerPhoto } from "@/components/bits";
import { CountUp, EmptyState, Panel, Reveal, ResultPips, SectionHeading, Streak } from "@/components/broadcast";
import { recentForm, sortStandings, type RecentForm, type SortKey, type Standing } from "@/lib/ranking";
import type { Match, MatchStat, Player } from "@/lib/store";
import { cn } from "@/lib/utils";

const TABS: { key: SortKey; label: string }[] = [
  { key: "kills", label: "Mais abates" },
  { key: "deaths", label: "Mais mortes" },
  { key: "kda", label: "Melhor KDA" },
  { key: "wins", label: "Mais vitórias" },
];

const POS_COLOR = ["text-gold", "text-silver", "text-bronze"];

function Who({ player }: { player: Player }) {
  return (
    <a
      href={`#/jogador/${player.id}`}
      className="tap flex min-w-0 items-center gap-3 font-display text-lg font-bold uppercase tracking-wide text-foreground hover:text-gold focus-visible:outline-2 focus-visible:outline-ring"
    >
      <PlayerPhoto player={player} className="chamfer-sm size-10 shrink-0 text-sm" />
      <span className="min-w-0 truncate">{player.nickname}</span>
    </a>
  );
}

function Form({ form }: { form: RecentForm }) {
  return (
    <div className="flex flex-col items-start gap-1">
      <ResultPips results={form.results} />
      {form.streak && <Streak kind={form.streak.kind} count={form.streak.count} />}
    </div>
  );
}

function Roster({ players }: { players: Player[] }) {
  return (
    <div>
      <p className="label-caps border-b border-line-strong px-4 py-3 text-muted-foreground">
        Nenhuma partida ainda · elenco
      </p>
      <ul className="grid sm:grid-cols-2 lg:grid-cols-3">
        {players.map((p, i) => (
          <li key={p.id} className="flex items-center gap-2 border-b border-line-strong px-4 py-1">
            <span className="num w-6 text-2xl font-bold text-muted-foreground">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <Who player={p} />
            </div>
            <span className="num text-xl text-muted-foreground" aria-label="sem dados">
              —
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function RankingTable({
  players,
  matches,
  stats,
  standings,
}: {
  players: Player[];
  matches: Match[];
  stats: MatchStat[];
  standings: Standing[];
}) {
  const [tab, setTab] = useState<SortKey>("kills");
  const sorted = sortStandings([...standings], tab);
  const forms = useMemo(
    () => new Map(players.map((p) => [p.id, recentForm(p.id, matches, stats)])),
    [players, matches, stats],
  );

  const col = (k: SortKey) => (tab === k ? "text-gold font-extrabold" : "text-foreground");

  return (
    <section data-tour="ranking-section" aria-label="Ranking">
      <Reveal>
        <SectionHeading
          icon={Trophy}
          kicker="Tabela completa"
          title="Ranking"
          action={undefined}
        />
        <div
          role="tablist"
          aria-label="Ordenar ranking"
          className="mb-4 flex gap-1 overflow-x-auto scrollbar-none"
        >
          {TABS.map((t) => (
            <button
              key={t.key}
              role="tab"
              aria-selected={tab === t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "chamfer-sm tap shrink-0 cursor-pointer px-4 font-display text-sm font-bold uppercase tracking-wider transition-colors focus-visible:outline-2 focus-visible:-outline-offset-3 focus-visible:outline-ring",
                tab === t.key
                  ? "bg-gold text-gold-foreground"
                  : "bg-secondary text-foreground hover:bg-line-strong",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </Reveal>

      <Reveal>
        <Panel chamfer="md" className="overflow-hidden">
          {sorted.length === 0 ? (
            players.length === 0 ? (
              <EmptyState title="Elenco vazio">Cadastre os jogadores pra montar o ranking.</EmptyState>
            ) : (
              <Roster players={players} />
            )
          ) : (
            <>
              {/* Desktop: tabela de transmissão */}
              <table className="hidden w-full text-sm md:table">
                <thead>
                  <tr className="label-caps border-b border-line-strong text-left text-muted-foreground">
                    <th scope="col" className="w-14 px-4 py-3">#</th>
                    <th scope="col" className="px-2 py-3">Jogador</th>
                    <th scope="col" className="px-2 py-3">Forma</th>
                    <th scope="col" className="px-2 py-3 text-right">V/D</th>
                    <th scope="col" className="px-2 py-3 text-right">Winrate</th>
                    <th scope="col" className="px-2 py-3 text-right">Abates</th>
                    <th scope="col" className="px-2 py-3 text-right">Mortes</th>
                    <th scope="col" className="px-4 py-3 text-right">KDA</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((r, i) => (
                    <tr key={r.player.id} className="border-b border-line-strong last:border-0 hover:bg-secondary">
                      <td className={cn("num px-4 py-1 text-3xl font-extrabold", POS_COLOR[i] ?? "text-muted-foreground")}>
                        {i + 1}
                      </td>
                      <td className="max-w-[14rem] px-2 py-1">
                        <Who player={r.player} />
                      </td>
                      <td className="px-2 py-2">
                        <Form form={forms.get(r.player.id)!} />
                      </td>
                      <td className={cn("num px-2 py-1 text-right text-xl", col("wins"))}>
                        {r.wins}/{r.losses}
                      </td>
                      <td className="num px-2 py-1 text-right text-xl text-foreground">
                        <CountUp value={r.winrate} format={(n) => `${Math.round(n)}%`} />
                      </td>
                      <td className={cn("num px-2 py-1 text-right text-xl", col("kills"))}>{r.kills}</td>
                      <td className={cn("num px-2 py-1 text-right text-xl", col("deaths"))}>{r.deaths}</td>
                      <td className={cn("num px-4 py-1 text-right text-2xl", col("kda"))}>
                        <CountUp value={r.kda} decimals={2} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Celular: lista de cards, sem tabela larga */}
              <ol className="md:hidden">
                {sorted.map((r, i) => (
                  <li key={r.player.id} className="border-b border-line-strong p-3 last:border-0">
                    <div className="flex items-center gap-2">
                      <span className={cn("num w-8 shrink-0 text-4xl font-extrabold", POS_COLOR[i] ?? "text-muted-foreground")}>
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Who player={r.player} />
                      </div>
                      <div className="shrink-0 text-right">
                        <p className={cn("num text-3xl leading-none", col("kda"))}>{r.kda.toFixed(2)}</p>
                        <p className="label-caps text-muted-foreground">KDA</p>
                      </div>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pl-10">
                      <Form form={forms.get(r.player.id)!} />
                      <dl className="num flex gap-4 text-lg">
                        <div>
                          <dt className="label-caps text-muted-foreground">V/D</dt>
                          <dd className={col("wins")}>{r.wins}/{r.losses}</dd>
                        </div>
                        <div>
                          <dt className="label-caps text-muted-foreground">Abates</dt>
                          <dd className={col("kills")}>{r.kills}</dd>
                        </div>
                        <div>
                          <dt className="label-caps text-muted-foreground">Mortes</dt>
                          <dd className={col("deaths")}>{r.deaths}</dd>
                        </div>
                      </dl>
                    </div>
                  </li>
                ))}
              </ol>
            </>
          )}
        </Panel>
      </Reveal>
    </section>
  );
}
