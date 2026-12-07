import { useState } from "react";
import { toast } from "sonner";
import { Download, Link2, Swords } from "lucide-react";
import { PrintImport } from "@/components/import/PrintImport";
import { Empty, HeroIcon, HeroName, MatchCard } from "@/components/bits";
import { Panel, Reveal, SectionHeading, Tag } from "@/components/broadcast";
import { ImportPrint } from "@/components/placar/ImportPrint";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useHeroes, useX5Mutation } from "@/lib/hooks";
import { autoLinkPlayers, availablePlayers, linkProblem } from "@/lib/link";
import { fetchMatch, formatDuration, type OpenDotaMatch } from "@/lib/opendota";
import { shortDate } from "@/components/match/format";
import { store, type MatchInput, type MatchStatInput, type X5Data } from "@/lib/store";
import { cn } from "@/lib/utils";

export function Matches({ data, isAdmin }: { data: X5Data; isAdmin: boolean }) {
  const remove = useX5Mutation((id: string) => store.deleteMatch(id));
  const [removing, setRemoving] = useState<string | null>(null);

  return (
    <main data-tour="matches-section" className="shell space-y-8 py-8">
      <SectionHeading
        level={1}
        kicker="Mural"
        title="Partidas do X5"
        icon={Swords}
        action={data.matches.length > 0 ? <Tag tone="gold">{data.matches.length} no mural</Tag> : undefined}
      />

      {isAdmin && <ImportMatch data={data} />}
      {isAdmin && <ImportPrint data={data} />}

      {data.matches.length === 0 ? (
        <Empty
          icon={Swords}
          title="Nenhuma partida ainda"
          action={
            isAdmin ? (
              <Button
                onClick={() => {
                  const el = document.getElementById("match-id-input");
                  el?.scrollIntoView({ block: "center" });
                  el?.focus();
                }}
              >
                Subir a primeira partida
              </Button>
            ) : undefined
          }
        >
          {isAdmin
            ? "Cole o Match ID do X5 aí em cima e a galera já aparece no ranking."
            : "Manda o Match ID pro organizador."}
        </Empty>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          {data.matches.map((m, i) => (
            <Reveal key={m.id} delay={Math.min(i, 4) * 0.06} className="min-w-0">
            <MatchCard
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
            </Reveal>
          ))}
        </div>
      )}
    </main>
  );
}

/**
 * Aba "Por print" do Claude (Edge Functions no Supabase). Escondida até o servidor ser instalado
 * (SUPABASE-SETUP.md); enquanto isso, o print entra pelo Gemini (`ImportPrint`). true = mostra de novo.
 */
const PRINT_COM_SERVIDOR = false;

function ImportMatch({ data }: { data: X5Data }) {
  const [mode, setMode] = useState<"id" | "print">("id");
  return (
    <Panel as="section" tone="gold" edge="gold" className="space-y-4 p-5 pl-6">
      <div>
        <p className="label-caps text-gold">Mesa de importação</p>
        <h2 className="flex items-center gap-2 font-display text-2xl font-bold uppercase tracking-wide">
          <Download aria-hidden className="size-5 text-gold" /> Subir partida
        </h2>
      </div>
      {PRINT_COM_SERVIDOR && (
        <div role="group" aria-label="Como importar" className="flex max-w-md gap-2">
          {([["id", "Por Match ID"], ["print", "Por print"]] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={mode === key}
              onClick={() => setMode(key)}
              className={cn(
                "chamfer-sm min-h-11 flex-1 border px-3 text-sm font-semibold uppercase tracking-wide",
                mode === key ? "border-gold bg-gold text-gold-foreground" : "border-line-strong hover:border-gold",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {mode === "print" && PRINT_COM_SERVIDOR ? <PrintImport data={data} /> : <ImportById data={data} />}
    </Panel>
  );
}

function ImportById({ data }: { data: X5Data }) {
  const heroesQuery = useHeroes();
  const heroes = heroesQuery.data;
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [match, setMatch] = useState<OpenDotaMatch | null>(null);
  const [links, setLinks] = useState<Record<number, string>>({});
  const save = useX5Mutation(({ m, s }: { m: MatchInput; s: MatchStatInput[] }) => store.addMatch(m, s));
  const heroesLoading = heroesQuery.isLoading;
  const duplicate = match ? data.matches.some((x) => x.externalMatchId === String(match.matchId)) : false;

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
    if (!match || duplicate || heroesLoading) return;
    const problem = linkProblem(links);
    if (problem) return toast.error(problem);
    const stats: MatchStatInput[] = match.players
      .filter((p) => links[p.slot])
      .map((p) => ({
        playerId: links[p.slot],
        team: p.team,
        heroId: p.heroId,
        // Sem a lista de heróis, guarda vazio em vez de "Herói #N" (a tela cai no heroId).
        heroName: heroes?.[p.heroId]?.name ?? "",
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
          toast.success("Partida no mural! Ranking atualizado.");
          setMatch(null);
          setInput("");
        },
        onError: (err) => toast.error(err.message),
      },
    );
  }

  const linkedCount = Object.values(links).filter(Boolean).length;

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Cole o <b>Match ID</b> do X5 (no Dota: Perfil → Partidas recentes → abrir a partida → copiar ID). Dá pra colar o link
        da OpenDota também.
      </p>

      <form onSubmit={lookup} className="flex max-w-lg gap-2">
        <Input id="match-id-input" aria-label="Match ID ou link da OpenDota" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ex.: 8012345678" inputMode="numeric" />
        <Button type="submit" disabled={loading || !input.trim()}>
          {loading ? "Buscando…" : "Buscar"}
        </Button>
      </form>

      {match && (
        <div className="chamfer-sm space-y-4 border border-line-strong bg-background/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>
              <b>#{match.matchId}</b> · {shortDate(match.playedAt)} · {formatDuration(match.durationSec)}
            </span>
            <span className="num text-lg font-bold">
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
                <p className={cn("label-caps flex items-center gap-2 text-sm", team === "radiant" ? "text-radiant" : "text-dire")}>
                  {team === "radiant" ? "Radiant" : "Dire"} {match.winner === team && <Tag tone="gold">Venceu</Tag>}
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
                            "chamfer-sm mt-0.5 h-11 w-full border border-input bg-background px-2 text-sm md:h-9",
                            !links[p.slot] && "border-dire/60 text-muted-foreground",
                          )}
                        >
                          <option value="">— não é da galera —</option>
                          {availablePlayers(data.players, Object.values(links).filter(Boolean), links[p.slot] ?? "").map((pl) => (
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

          {duplicate && (
            <p role="alert" className="text-sm font-semibold text-dire">Essa partida já está no mural, então não dá pra salvar de novo.</p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button onClick={confirmSave} disabled={save.isPending || duplicate || heroesLoading}>
              {save.isPending ? "Salvando…" : heroesLoading ? "Carregando heróis…" : "Salvar no mural"}
            </Button>
            <Button variant="ghost" onClick={() => setMatch(null)}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
