import { useState } from "react";
import { toast } from "sonner";
import { Download, Link2 } from "lucide-react";
import { Empty, HeroIcon, HeroName, MatchCard } from "@/components/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useHeroes, useX5Mutation } from "@/lib/hooks";
import { autoLinkPlayers, linkProblem } from "@/lib/link";
import { fetchMatch, formatDuration, heroOf, type OpenDotaMatch } from "@/lib/opendota";
import { store, type MatchInput, type MatchStatInput, type X5Data } from "@/lib/store";
import { cn } from "@/lib/utils";

export function Matches({ data, isAdmin }: { data: X5Data; isAdmin: boolean }) {
  const remove = useX5Mutation((id: string) => store.deleteMatch(id));
  const [removing, setRemoving] = useState<string | null>(null);

  return (
    <main data-tour="matches-section" className="mx-auto max-w-6xl space-y-8 px-4 py-10">
      <h1 className="font-display text-4xl font-extrabold">Partidas do X5</h1>

      {isAdmin && <ImportMatch data={data} />}

      {data.matches.length === 0 ? (
        <Empty>Nenhuma partida ainda.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.matches.map((m) => (
            <MatchCard
              key={m.id}
              match={m}
              stats={data.stats}
              players={data.players}
              deleting={removing === m.id}
              onDelete={
                isAdmin
                  ? () => {
                      setRemoving(m.id);
                      remove.mutate(m.id, {
                        onSuccess: () => toast.success("Partida removida do ranking"),
                        onError: (e) => toast.error(e.message),
                        onSettled: () => setRemoving(null),
                      });
                    }
                  : undefined
              }
            />
          ))}
        </div>
      )}
    </main>
  );
}

function ImportMatch({ data }: { data: X5Data }) {
  const { data: heroes } = useHeroes();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [match, setMatch] = useState<OpenDotaMatch | null>(null);
  const [links, setLinks] = useState<Record<number, string>>({});
  const save = useX5Mutation(({ m, s }: { m: MatchInput; s: MatchStatInput[] }) => store.addMatch(m, s));

  async function lookup(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setLoading(true);
    try {
      const m = await fetchMatch(input);
      if (data.matches.some((x) => x.externalMatchId === String(m.matchId))) {
        toast.warning("Essa partida já está no mural.");
      }
      setMatch(m);
      setLinks(autoLinkPlayers(m.players, data.players));
    } catch (err) {
      setMatch(null);
      toast.error(err instanceof Error ? err.message : "Falha ao buscar a partida.");
    } finally {
      setLoading(false);
    }
  }

  function confirmSave() {
    if (!match) return;
    const problem = linkProblem(links);
    if (problem) return toast.error(problem);
    const stats: MatchStatInput[] = match.players
      .filter((p) => links[p.slot])
      .map((p) => ({
        playerId: links[p.slot],
        team: p.team,
        heroId: p.heroId,
        heroName: heroOf(heroes, p.heroId).name,
        kills: p.kills,
        deaths: p.deaths,
        assists: p.assists,
        gpm: p.gpm,
        xpm: p.xpm,
        heroDamage: p.heroDamage,
        towerDamage: p.towerDamage,
        netWorth: p.netWorth,
      }));
    save.mutate(
      {
        m: {
          externalMatchId: String(match.matchId),
          title: `X5 #${match.matchId}`,
          playedAt: match.playedAt,
          durationSec: match.durationSec,
          winner: match.winner,
          radiantScore: match.radiantScore,
          direScore: match.direScore,
        },
        s: stats,
      },
      {
        onSuccess: () => {
          toast.success("Partida no mural! Ranking atualizado 🏆");
          setMatch(null);
          setInput("");
        },
        onError: (err) => toast.error(err.message),
      },
    );
  }

  const linkedCount = Object.values(links).filter(Boolean).length;

  return (
    <section className="space-y-4 rounded-lg border border-gold/40 bg-card p-5">
      <div>
        <h2 className="flex items-center gap-2 font-display text-xl font-bold">
          <Download className="size-5 text-gold" /> Subir partida
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Cole o <b>Match ID</b> do X5 (no Dota: Perfil → Partidas recentes → abrir a partida → copiar ID). Dá pra colar o link
          da OpenDota também.
        </p>
      </div>

      <form onSubmit={lookup} className="flex max-w-lg gap-2">
        <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ex.: 8012345678" inputMode="numeric" />
        <Button type="submit" disabled={loading || !input.trim()}>
          {loading ? "Buscando…" : "Buscar"}
        </Button>
      </form>

      {match && (
        <div className="space-y-4 rounded-md border border-border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              <b>#{match.matchId}</b> · {new Date(match.playedAt + "T12:00:00").toLocaleDateString("pt-BR")} ·{" "}
              {formatDuration(match.durationSec)}
            </span>
            <span className="font-display text-lg font-bold">
              <span className="text-radiant">{match.radiantScore}</span> x <span className="text-dire">{match.direScore}</span> ·{" "}
              {match.winner === "radiant" ? "Radiant" : "Dire"} venceu
            </span>
          </div>

          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <Link2 className="size-3.5" /> {linkedCount} de {match.players.length} ligados pelo ID do Dota. Confira e ajuste quem ficou
            sem dono.
          </p>

          <div className="grid gap-4 md:grid-cols-2">
            {(["radiant", "dire"] as const).map((team) => (
              <div key={team} className="space-y-2">
                <p className={cn("text-xs font-bold uppercase", team === "radiant" ? "text-radiant" : "text-dire")}>
                  {team === "radiant" ? "Radiant" : "Dire"} {match.winner === team && "🏆"}
                </p>
                {match.players
                  .filter((p) => p.team === team)
                  .map((p) => (
                    <div key={p.slot} className="flex items-center gap-2 text-sm">
                      <HeroIcon heroId={p.heroId} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs text-muted-foreground">
                          <HeroName heroId={p.heroId} /> · {p.personaName}
                          {!p.accountId && " (perfil privado)"}
                        </p>
                        <select
                          value={links[p.slot] ?? ""}
                          onChange={(e) => setLinks((l) => ({ ...l, [p.slot]: e.target.value }))}
                          className={cn(
                            "mt-0.5 h-8 w-full rounded-md border border-input bg-background px-2 text-sm",
                            !links[p.slot] && "border-dire/60 text-muted-foreground",
                          )}
                        >
                          <option value="">— não é da galera —</option>
                          {data.players.map((pl) => (
                            <option key={pl.id} value={pl.id}>
                              {pl.nickname}
                            </option>
                          ))}
                        </select>
                      </div>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {p.kills}/{p.deaths}/{p.assists}
                      </span>
                    </div>
                  ))}
              </div>
            ))}
          </div>

          <div className="flex gap-2">
            <Button onClick={confirmSave} disabled={save.isPending}>
              {save.isPending ? "Salvando…" : "Salvar no mural"}
            </Button>
            <Button variant="ghost" onClick={() => setMatch(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
