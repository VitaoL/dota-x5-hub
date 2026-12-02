import { useMemo, useState } from "react";
import { Crown, HandHelping, Skull, Swords, Trophy } from "lucide-react";
import { Empty, MatchCard, PlayerPhoto } from "@/components/bits";
import { GangZoeira } from "@/components/zoeira";
import { SEASON } from "@/config";
import { useGangZoeira } from "@/lib/hooks";
import { imageUrl, SPONSOR_IMAGE } from "@/lib/images";
import { buildStandings, latestChampions, sortStandings, type SortKey, type Standing } from "@/lib/ranking";
import type { X5Data } from "@/lib/store";
import { cn } from "@/lib/utils";

const TABS: { key: SortKey; label: string }[] = [
  { key: "kills", label: "Mais abates" },
  { key: "deaths", label: "Mais mortes" },
  { key: "kda", label: "Melhor KDA" },
  { key: "wins", label: "Mais vitórias" },
];

export function Home({ data }: { data: X5Data }) {
  const [tab, setTab] = useState<SortKey>("kills");
  const standings = useMemo(() => buildStandings(data.players, data.matches, data.stats), [data]);
  const sorted = sortStandings(standings, tab);
  const champs = latestChampions(data.players, data.matches, data.stats);
  const top = (k: SortKey) => sortStandings(standings, k)[0];
  const gang = useGangZoeira(data.players);

  return (
    <main>
      {/* Banner */}
      <section className="relative isolate overflow-hidden border-b border-border bg-lava">
        <div className="absolute inset-0 -z-10 flex justify-center gap-2 opacity-25 blur-[2px]">
          {data.players.slice(0, 7).map((p) => (
            <PlayerPhoto key={p.id} player={p} className="h-full w-44 shrink-0" />
          ))}
        </div>
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-background/40 via-background/70 to-background" />
        <div className="mx-auto max-w-6xl px-4 py-12 text-center sm:py-16">
          <p className="font-display text-4xl font-extrabold uppercase text-gold text-glow sm:text-6xl">
            {SEASON}
          </p>
          <p className="mt-3 text-xs font-bold uppercase tracking-widest text-gold">
            Campeonato de Dota 2 · 5 contra 5
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold sm:text-6xl">X5 da Galera</h1>
          <p className="mt-3 text-sm">
            {data.matches.length} {data.matches.length === 1 ? "partida jogada" : "partidas jogadas"} ·{" "}
            {data.players.length} jogadores
          </p>
        </div>
      </section>

      {/* Patrocinador */}
      <section aria-label="Patrocinador" className="border-b border-gold/30">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-6 px-4 py-6">
          <div className="text-center sm:text-left">
            <p className="text-xs font-bold uppercase text-gold">Oferecimento</p>
            <h2 className="mt-1 font-display text-2xl font-extrabold">Lanches VAZ</h2>
            <p className="text-xs text-muted-foreground">O lanche oficial de quem feedou 🍔</p>
          </div>
          <img
            src={imageUrl(SPONSOR_IMAGE)!}
            alt="Mascote hambúrguer do Lanches Vaz"
            className="w-40 rounded-sm sm:w-48"
          />
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-10 px-4 py-10">
        {/* Últimos campeões */}
        <section>
          <h2 className="mb-4 flex items-center gap-2 font-display text-2xl font-bold">
            <Trophy className="size-5 text-gold" /> Últimos campeões
          </h2>
          {champs && champs.players.length > 0 ? (
            <div className="rounded-lg border border-gold/40 bg-lava p-4">
              <div className="flex flex-wrap justify-center gap-3">
                {champs.players.map((p) => (
                  <a key={p.id} href={`#/jogador/${p.id}`} className="group w-[30%] text-center sm:w-[18%]">
                    <PlayerPhoto
                      player={p}
                      className="aspect-square w-full rounded-md ring-2 ring-gold/60 transition group-hover:scale-[1.03] group-hover:ring-gold"
                    />
                    <p className="mt-2 truncate font-display text-sm font-bold group-hover:text-gold">{p.nickname}</p>
                  </a>
                ))}
              </div>
              <p className="mt-3 text-center text-xs text-muted-foreground">
                Venceram de {champs.match.winner === "radiant" ? "Radiant" : "Dire"} em{" "}
                {new Date(champs.match.playedAt + "T12:00:00").toLocaleDateString("pt-BR")} ·{" "}
                {champs.match.radiantScore} x {champs.match.direScore}
              </p>
            </div>
          ) : (
            <Empty>Aguardando a primeira vitória. 🏆</Empty>
          )}
        </section>

        {/* Destaques */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Highlight icon={<Crown className="size-4" />} label="MVP (melhor KDA)" s={top("kda")} value={(s) => `KDA ${s.kda.toFixed(2)}`} tone="text-gold" />
          <Highlight icon={<Swords className="size-4" />} label="Matador" s={top("kills")} value={(s) => `${s.kills} abates`} tone="text-radiant" />
          <Highlight icon={<HandHelping className="size-4" />} label="Garçom" s={top("assists")} value={(s) => `${s.assists} assistências`} tone="text-silver" />
          <Highlight icon={<Skull className="size-4" />} label="Rei do feed" s={top("deaths")} value={(s) => `${s.deaths} mortes 💀`} tone="text-dire" />
        </div>

        <GangZoeira rows={gang.rows} loading={gang.loading} failed={gang.failed} />

        {/* Ranking */}
        <section data-tour="ranking-section" className="rounded-lg border border-border bg-card">
          <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="flex items-center gap-2 font-display text-2xl font-bold">
              <Trophy className="size-5 text-accent" /> Ranking
            </h2>
            <div className="flex flex-wrap gap-1 rounded-md bg-secondary p-1" role="tablist">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={tab === t.key}
                  onClick={() => setTab(t.key)}
                  className={cn(
                    "cursor-pointer rounded px-3 py-1 text-xs font-semibold text-muted-foreground transition",
                    tab === t.key && "bg-background text-foreground shadow",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          {sorted.length === 0 ? (
            <p className="p-8 text-center text-muted-foreground">Nenhuma partida registrada ainda.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">#</th>
                    <th className="px-4 py-3">Jogador</th>
                    <th className="px-4 py-3 text-right">Jogos</th>
                    <th className="px-4 py-3 text-right">Vitórias</th>
                    <th className="px-4 py-3 text-right">Abates</th>
                    <th className="px-4 py-3 text-right">Mortes</th>
                    <th className="px-4 py-3 text-right">Assist.</th>
                    <th className="px-4 py-3 text-right">KDA</th>
                  </tr>
                </thead>
                <tbody>
                  {sorted.map((r, i) => (
                    <tr key={r.player.id} className="border-t border-border hover:bg-secondary/40">
                      <td
                        className={cn(
                          "px-4 py-2 font-display text-lg font-bold",
                          ["text-gold", "text-silver", "text-bronze"][i] ?? "text-muted-foreground",
                        )}
                      >
                        {i + 1}
                      </td>
                      <td className="px-4 py-2">
                        <a href={`#/jogador/${r.player.id}`} className="flex items-center gap-2 font-semibold hover:text-gold">
                          <PlayerPhoto player={r.player} className="size-8 rounded-full text-xs" />
                          {r.player.nickname}
                        </a>
                      </td>
                      <td className="px-4 py-2 text-right">{r.games}</td>
                      <td className={cn("px-4 py-2 text-right", tab === "wins" && "font-bold text-gold")}>{r.wins}</td>
                      <td className={cn("px-4 py-2 text-right", tab === "kills" && "font-bold text-radiant")}>{r.kills}</td>
                      <td className={cn("px-4 py-2 text-right", tab === "deaths" && "font-bold text-dire")}>{r.deaths}</td>
                      <td className="px-4 py-2 text-right">{r.assists}</td>
                      <td className={cn("px-4 py-2 text-right", tab === "kda" && "font-bold text-gold")}>{r.kda.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Mural */}
        <section>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="font-display text-2xl font-bold">Mural das partidas</h2>
            {data.matches.length > 4 && (
              <a href="#/partidas" className="text-sm text-gold hover:underline">
                Ver todas →
              </a>
            )}
          </div>
          {data.matches.length === 0 ? (
            <Empty>Ainda não tem partida. Bora jogar esse X5!</Empty>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.matches.slice(0, 4).map((m) => (
                <MatchCard key={m.id} match={m} stats={data.stats} players={data.players} />
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function Highlight({
  icon,
  label,
  s,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  s: Standing | undefined;
  value: (s: Standing) => string;
  tone: string;
}) {
  return (
    <a
      href={s ? `#/jogador/${s.player.id}` : undefined}
      className="flex items-center gap-3 rounded-lg border border-border bg-card p-4 transition hover:border-gold/50"
    >
      {s && <PlayerPhoto player={s.player} className="size-14 shrink-0 rounded-md text-base" />}
      <div className="min-w-0">
        <p className={cn("flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider", tone)}>
          {icon}
          {label}
        </p>
        <p className="mt-1 truncate font-display text-xl font-bold" title={s?.player.nickname}>
          {s?.player.nickname ?? "—"}
        </p>
        <p className="text-sm text-muted-foreground">{s ? value(s) : "Sem dados"}</p>
      </div>
    </a>
  );
}
