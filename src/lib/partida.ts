import { FRASES, sortear, type Categoria } from "@/lib/frases";
import { calculateKda } from "@/lib/ranking";
import type { Match, MatchStat } from "@/lib/store";

export interface MatchRow extends MatchStat {
  kda: number;
  /** % das abates do time em que o jogador participou (abate ou assistência). */
  participation: number;
  won: boolean;
}

export interface Award {
  key: Categoria;
  label: string;
  emoji: string;
  playerId: string;
  /** Fato com número, ex.: "12 mortes". */
  fato: string;
  /** Piada sorteada (fixa para a partida). */
  frase: string;
}

export interface MatchReport {
  rows: MatchRow[];
  teamKills: Record<"radiant" | "dire", number>;
  awards: Award[];
}

const fmt = (n: number) => n.toLocaleString("pt-BR");

/**
 * MVP da partida: entre os jogadores do time vencedor, o maior KDA sem arredondar
 * `(abates + assistências) / max(1, mortes)`; empate: maior dano em herói.
 * É a única definição usada (página da partida e coroa do card).
 */
export function pickMvp<T extends MatchStat>(match: Match, stats: T[]): T | undefined {
  const kda = (r: MatchStat) => (r.kills + r.assists) / Math.max(1, r.deaths);
  return stats
    .filter((r) => r.matchId === match.id && r.team === match.winner)
    .sort((a, b) => kda(b) - kda(a) || b.heroDamage - a.heroDamage)[0];
}

/** Monta o resumo de uma partida do X5: participação de cada um e os prêmios da zoeira. */
export function buildMatchReport(match: Match, stats: MatchStat[]): MatchReport {
  const raw = stats.filter((s) => s.matchId === match.id);
  // Só jogadores cadastrados são salvos, então o placar da partida é o total real de abates do time.
  // Sem placar (partida antiga, 0), cai para a soma das linhas salvas.
  const teamKillsOf = (team: "radiant" | "dire", score: number) =>
    score > 0 ? score : raw.filter((r) => r.team === team).reduce((s, r) => s + r.kills, 0);
  const teamKills = {
    radiant: teamKillsOf("radiant", match.radiantScore),
    dire: teamKillsOf("dire", match.direScore),
  };
  const rows: MatchRow[] = raw.map((r) => ({
    ...r,
    kda: calculateKda(r.kills, r.deaths, r.assists),
    participation: teamKills[r.team] ? Math.min(100, Math.round(((r.kills + r.assists) / teamKills[r.team]) * 100)) : 0,
    won: r.team === match.winner,
  }));

  const awards: Award[] = [];
  const give = (key: Categoria, label: string, emoji: string, row: MatchRow | undefined, fato: string) => {
    if (!row) return;
    awards.push({ key, label, emoji, playerId: row.playerId, fato, frase: sortear(FRASES[key], `${match.id}|${key}`) });
  };
  /**
   * Maior valor de `f`. Empate: melhor KDA, ou o pior quando `empate` é "pior" (Feeder).
   * Sem ninguém com valor > 0, ninguém ganha.
   */
  const best = (list: MatchRow[], f: (r: MatchRow) => number, empate: "melhor" | "pior" = "melhor") =>
    [...list]
      .filter((r) => f(r) > 0)
      .sort((a, b) => f(b) - f(a) || (empate === "melhor" ? b.kda - a.kda : a.kda - b.kda))[0];
  const worst = (list: MatchRow[], f: (r: MatchRow) => number) =>
    [...list].sort((a, b) => f(a) - f(b) || a.kda - b.kda)[0];

  const mvp = pickMvp(match, rows);
  give("mvp", "MVP", "👑", mvp, mvp ? `KDA ${mvp.kda.toFixed(1)} (${mvp.kills}/${mvp.deaths}/${mvp.assists})` : "");

  const feeder = best(rows, (r) => r.deaths, "pior");
  give("feeder", "Feeder", "💀", feeder, feeder ? `${feeder.deaths} mortes` : "");

  // Contador de árvores: precisa de briga acontecendo pra contar.
  const fighters = rows.filter((r) => teamKills[r.team] >= 5);
  const arvore = fighters.length ? worst(fighters, (r) => r.participation) : undefined;
  if (arvore && arvore.participation < 50)
    give("arvore", "Contador de árvores", "🌳", arvore, `Participou de só ${arvore.participation}% das abates do time`);

  const garcom = best(rows, (r) => r.assists);
  give("garcom", "Garçom", "🍽️", garcom, garcom ? `${garcom.assists} assistências` : "");

  const farm = best(rows, (r) => r.netWorth);
  give("farm", "Farmador", "💰", farm, farm ? `${fmt(farm.netWorth)} de patrimônio` : "");

  const torre = best(rows, (r) => r.towerDamage);
  give("torre", "Demolidor", "🏗️", torre, torre ? `${fmt(torre.towerDamage)} de dano em torre` : "");

  if (rows.some((r) => r.heroDamage > 0)) {
    const turista = worst(rows, (r) => r.heroDamage);
    give("turista", "Turista", "📸", turista, `Só ${fmt(turista.heroDamage)} de dano em herói`);
  }

  return { rows, teamKills, awards };
}
