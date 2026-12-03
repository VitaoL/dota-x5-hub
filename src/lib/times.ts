import { mulberry32 } from "@/lib/rng";
import type { Standing } from "@/lib/ranking";

/** Média de KDA da galera (só quem jogou). Sem partidas, usa 2.5. */
export function leagueAvgKda(standings: Pick<Standing, "games" | "kda">[]): number {
  const played = standings.filter((s) => s.games > 0);
  if (!played.length) return 2.5;
  return played.reduce((sum, s) => sum + s.kda, 0) / played.length;
}

/**
 * Força de 0 a 100: 70% vitórias, 30% KDA, os dois puxados pra média com 5 jogos "fantasma"
 * (quem jogou pouco fica perto de 50). Sem partida nenhuma dá exatamente 50.
 */
export function forca(standing: Pick<Standing, "games" | "wins" | "kda">, avgKda: number): number {
  const avg = avgKda > 0 ? avgKda : 2.5;
  const wr = (standing.wins + 2.5) / (standing.games + 5);
  const kda = (standing.games * standing.kda + 5 * avg) / (standing.games + 5);
  const kdaScore = Math.min(100, Math.max(0, (50 * kda) / avg));
  return Math.round(70 * wr + 0.3 * kdaScore);
}

export interface Rated {
  id: string;
  forca: number;
}

export interface BalanceResult<T extends Rated> {
  radiant: T[];
  dire: T[];
  /** Diferença absoluta entre as somas de Força. */
  diff: number;
  radiantTotal: number;
  direTotal: number;
  /** Quantas divisões "quase ótimas" entraram no sorteio. */
  candidates: number;
  /** Identifica a divisão sem olhar o lado (Radiant/Dire trocados dão a mesma chave). */
  key: string;
}

const MAX_CANDIDATES = 12;
const NEAR_BEST = 2;

function splitKey(ids: string[], all: string[]): string {
  const a = [...ids].sort().join(",");
  const b = all.filter((id) => !ids.includes(id)).sort().join(",");
  return a < b ? a : b;
}

/**
 * Divide os jogadores (4 a 10, quantidade par) em dois times de n/2 testando todas as divisões.
 * Sorteia (com a semente) entre as quase melhores: custo <= melhor + 2, no máximo 12.
 * `exclude` tira divisões já vistas (re-sortear = seed + 1 com a divisão atual excluída).
 */
export function balanceTeams<T extends Rated>(players: T[], seed: number, exclude: string[] = []): BalanceResult<T> {
  const n = players.length;
  if (n < 4 || n > 10 || n % 2 !== 0) throw new Error("balanceTeams: precisa de 4 a 10 jogadores, em quantidade par");
  const half = n / 2;
  const total = players.reduce((s, p) => s + p.forca, 0);
  const allIds = players.map((p) => p.id);

  const splits: { mask: number; cost: number; key: string }[] = [];
  for (let mask = 0; mask < 1 << n; mask++) {
    let count = 0;
    let sum = 0;
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) {
        count++;
        sum += players[i].forca;
      }
    }
    if (count !== half) continue;
    const ids = players.filter((_, i) => mask & (1 << i)).map((p) => p.id);
    splits.push({ mask, cost: Math.abs(2 * sum - total), key: splitKey(ids, allIds) });
  }

  const free = splits.filter((s) => !exclude.includes(s.key));
  const pool = free.length ? free : splits;
  pool.sort((a, b) => a.cost - b.cost || a.mask - b.mask);
  const best = pool[0].cost;
  const near = pool.filter((s) => s.cost <= best + NEAR_BEST).slice(0, MAX_CANDIDATES);
  const pick = near[Math.floor(mulberry32(seed)() * near.length)];

  const radiant = players.filter((_, i) => pick.mask & (1 << i)).sort((a, b) => b.forca - a.forca);
  const dire = players.filter((_, i) => !(pick.mask & (1 << i))).sort((a, b) => b.forca - a.forca);
  const radiantTotal = radiant.reduce((s, p) => s + p.forca, 0);
  const direTotal = total - radiantTotal;
  return {
    radiant,
    dire,
    diff: Math.abs(radiantTotal - direTotal),
    radiantTotal,
    direTotal,
    candidates: near.length,
    key: pick.key,
  };
}

/** Texto pronto pra colar no WhatsApp. */
export function teamsWhatsAppText(
  result: Pick<BalanceResult<Rated & { nickname: string }>, "radiant" | "dire" | "radiantTotal" | "direTotal" | "diff">,
  seasonName: string,
): string {
  const lines = (team: { nickname: string; forca: number }[]) => team.map((p) => `- ${p.nickname} (${p.forca})`);
  const verdict = result.diff === 0 ? "Times empatados em Força." : `Diferença de Força: ${result.diff}.`;
  return [
    `X5 da Galera - ${seasonName}`,
    "Times de hoje:",
    "",
    `RADIANT (Força ${result.radiantTotal})`,
    ...lines(result.radiant),
    "",
    `DIRE (Força ${result.direTotal})`,
    ...lines(result.dire),
    "",
    verdict,
  ].join("\n");
}
