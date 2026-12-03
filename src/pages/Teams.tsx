import { ClipboardCopy, Dices, Eraser, RefreshCw, Swords, UsersRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState, SectionHeading, Tag, TeamBar } from "@/components/broadcast";
import { PlayerPick } from "@/components/teams/PlayerPick";
import { TeamColumn } from "@/components/teams/TeamColumn";
import { Button } from "@/components/ui/button";
import { SEASON } from "@/config";
import { usePrefersReducedMotion } from "@/lib/fx";
import { useX5Data } from "@/lib/hooks";
import { buildStandings } from "@/lib/ranking";
import type { Player } from "@/lib/store";
import { balanceTeams, forca, leagueAvgKda, teamsWhatsAppText, type BalanceResult } from "@/lib/times";

const STORAGE_KEY = "x5-hub:times:v1";
const MAX_PLAYERS = 10;
const MIN_PLAYERS = 4;

function loadSelection(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string").slice(0, MAX_PLAYERS) : [];
  } catch {
    return [];
  }
}

interface Draw {
  seed: number;
  result: BalanceResult<Player & { forca: number }>;
}

/** Montar times: marca quem joga hoje e o site divide os dois lados no equilíbrio de Força. */
export function Teams() {
  const { data, isLoading, isError } = useX5Data();
  const reduced = usePrefersReducedMotion();
  const [selected, setSelected] = useState<string[]>(loadSelection);
  const [draw, setDraw] = useState<Draw | null>(null);
  const [fallbackText, setFallbackText] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(selected));
    } catch {
      /* sem storage, segue sem salvar */
    }
  }, [selected]);

  const rated = useMemo(() => {
    if (!data) return [];
    const standings = buildStandings(data.players, data.matches, data.stats);
    const avg = leagueAvgKda(standings);
    return standings.map((s) => ({ ...s.player, forca: forca(s, avg), games: s.games }));
  }, [data]);

  const ids = new Set(rated.map((p) => p.id));
  const picked = selected.filter((id) => ids.has(id));
  const count = picked.length;
  const canDraw = count >= MIN_PLAYERS && count % 2 === 0 && count <= MAX_PLAYERS;

  function change(next: string[]) {
    setSelected(next);
    setDraw(null);
    setFallbackText(null);
  }
  function toggle(id: string) {
    if (picked.includes(id)) change(picked.filter((x) => x !== id));
    else if (count < MAX_PLAYERS) change([...picked, id]);
  }

  function run(seed: number, exclude: string[] = []) {
    const players = rated.filter((p) => picked.includes(p.id));
    setDraw({ seed, result: balanceTeams(players, seed, exclude) });
    setFallbackText(null);
  }
  const sortear = () => run((Date.now() ^ (Math.random() * 0xffffffff)) >>> 0);
  const outra = () => draw && run(draw.seed + 1, [draw.result.key]);

  async function copy() {
    if (!draw) return;
    const text = teamsWhatsAppText(draw.result, SEASON);
    try {
      await navigator.clipboard.writeText(text);
      setFallbackText(null);
      toast.success("Times copiados! É só colar no grupo.");
    } catch {
      setFallbackText(text);
      toast.error("Não deu pra copiar. O texto está aí embaixo, selecionado.");
    }
  }

  const noMatches = !!data && data.matches.length === 0;

  return (
    <main className="shell space-y-6 py-6 sm:py-8">
      <SectionHeading level={1} kicker="Sorteio equilibrado" title="Montar times" icon={UsersRound} />

      {isLoading && <p className="text-sm text-muted-foreground">Carregando jogadores...</p>}
      {isError && (
        <EmptyState icon={UsersRound} title="Não deu pra carregar os jogadores">
          Atualiza a página e tenta de novo.
        </EmptyState>
      )}

      {data && rated.length < MIN_PLAYERS && (
        <EmptyState
          icon={UsersRound}
          title="Faltam jogadores"
          action={
            <Button asChild variant="outline">
              <a href="#/jogadores">Ver jogadores</a>
            </Button>
          }
        >
          Precisa de pelo menos {MIN_PLAYERS} jogadores cadastrados pra sortear os times. Agora tem {rated.length}.
        </EmptyState>
      )}

      {data && rated.length >= MIN_PLAYERS && (
        <>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Marca quem vai jogar hoje (de {MIN_PLAYERS} a {MAX_PLAYERS}, número par). Força vai de 0 a 100: 70% vitórias, 30% KDA;
            quem jogou pouco fica perto de 50.
          </p>
          {noMatches && (
            <p className="chamfer-sm bg-secondary px-4 py-3 text-sm text-foreground">
              Ainda não tem partida registrada: todo mundo está com Força 50, então é sorteio puro até ter partida.
            </p>
          )}

          <section aria-label="Quem joga hoje" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-display text-xl font-bold uppercase tracking-wide">
                Quem joga hoje{" "}
                <span className="num text-gold" aria-label={`${count} de ${MAX_PLAYERS} marcados`}>
                  {count}/{MAX_PLAYERS}
                </span>
              </p>
              <Button variant="ghost" size="sm" onClick={() => change([])} disabled={count === 0}>
                <Eraser className="size-4" /> Limpar
              </Button>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {rated.map((p) => (
                <li key={p.id} className="min-w-0">
                  <PlayerPick
                    player={p}
                    forca={p.forca}
                    games={p.games}
                    selected={picked.includes(p.id)}
                    disabled={count >= MAX_PLAYERS}
                    onToggle={() => toggle(p.id)}
                  />
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={sortear} disabled={!canDraw}>
                <Dices className="size-5" /> Sortear times
              </Button>
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {canDraw
                  ? "Bora sortear."
                  : count < MIN_PLAYERS
                    ? `Marca pelo menos ${MIN_PLAYERS} jogadores.`
                    : `Marca mais 1 ou desmarca 1: precisa de número par.`}
              </p>
            </div>
          </section>

          {draw && (
            <section aria-label="Times sorteados" className="space-y-4" aria-live="polite">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <SectionHeading level={2} title="Times de hoje" />
                <Tag tone={draw.result.diff <= 2 ? "radiant" : "gold"}>
                  {draw.result.diff === 0 ? "Empate de Força" : `Diferença de ${draw.result.diff}`}
                </Tag>
              </div>
              <div key={`${draw.seed}-${draw.result.key}`} className="grid gap-4 md:grid-cols-2">
                <TeamColumn side="radiant" members={draw.result.radiant} total={draw.result.radiantTotal} animate={!reduced} />
                <TeamColumn side="dire" members={draw.result.dire} total={draw.result.direTotal} animate={!reduced} />
              </div>
              <TeamBar
                size="lg"
                radiant={draw.result.radiantTotal}
                dire={draw.result.direTotal}
                label="Força total"
              />
              <div className="flex flex-wrap gap-3">
                <Button variant="secondary" onClick={outra}>
                  <RefreshCw className="size-4" /> Outra combinação
                </Button>
                <Button variant="radiant" onClick={copy}>
                  <ClipboardCopy className="size-4" /> Copiar pro WhatsApp
                </Button>
                <Button asChild variant="outline">
                  <a href="#/jogar">
                    <Swords className="size-4" /> Abrir lobby
                  </a>
                </Button>
              </div>
              {fallbackText && (
                <textarea
                  readOnly
                  aria-label="Texto dos times pra copiar"
                  value={fallbackText}
                  rows={12}
                  autoFocus
                  onFocus={(e) => e.currentTarget.select()}
                  className="chamfer-sm w-full border border-input bg-background p-3 text-sm text-foreground"
                />
              )}
            </section>
          )}
        </>
      )}
    </main>
  );
}
