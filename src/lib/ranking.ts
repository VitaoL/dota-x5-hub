import type { Match, MatchStat, Player } from "@/lib/store";

export interface Standing {
  player: Player;
  games: number;
  wins: number;
  losses: number;
  winrate: number;
  kills: number;
  deaths: number;
  assists: number;
  kda: number;
  /** Heróis jogados no X5, do mais jogado para o menos. */
  heroes: { heroId: number; heroName: string; games: number }[];
}

export type SortKey = "kills" | "deaths" | "kda" | "wins" | "assists";

export function calculateKda(kills: number, deaths: number, assists: number): number {
  return Number(((kills + assists) / Math.max(1, deaths)).toFixed(2));
}

export function buildStandings(players: Player[], matches: Match[], stats: MatchStat[]): Standing[] {
  const winners = new Map(matches.map((m) => [m.id, m.winner]));
  return players.map((player) => {
    const rows = stats.filter((s) => s.playerId === player.id && winners.has(s.matchId));
    const wins = rows.filter((r) => winners.get(r.matchId) === r.team).length;
    const kills = rows.reduce((sum, r) => sum + r.kills, 0);
    const deaths = rows.reduce((sum, r) => sum + r.deaths, 0);
    const assists = rows.reduce((sum, r) => sum + r.assists, 0);

    const heroCount = new Map<number, { heroId: number; heroName: string; games: number }>();
    for (const r of rows) {
      const h = heroCount.get(r.heroId) ?? { heroId: r.heroId, heroName: r.heroName, games: 0 };
      h.games += 1;
      heroCount.set(r.heroId, h);
    }

    return {
      player,
      games: rows.length,
      wins,
      losses: rows.length - wins,
      winrate: rows.length ? Math.round((wins / rows.length) * 100) : 0,
      kills,
      deaths,
      assists,
      kda: calculateKda(kills, deaths, assists),
      heroes: [...heroCount.values()].sort((a, b) => b.games - a.games),
    };
  });
}

export interface RecentForm {
  /** Últimos resultados (true = vitória), do mais antigo para o mais novo. */
  results: boolean[];
  /** Sequência atual (da partida mais nova para trás), em todas as partidas do jogador. */
  streak: { kind: "win" | "loss"; count: number } | null;
}

/** Forma recente de um jogador: últimas `n` partidas e a sequência de vitórias/derrotas em andamento. */
export function recentForm(playerId: string, matches: Match[], stats: MatchStat[], n = 5): RecentForm {
  const byId = new Map(matches.map((m) => [m.id, m]));
  const mine = stats
    .filter((s) => s.playerId === playerId && byId.has(s.matchId))
    .map((s) => ({ match: byId.get(s.matchId)!, won: byId.get(s.matchId)!.winner === s.team }))
    .sort(
      (a, b) =>
        b.match.playedAt.localeCompare(a.match.playedAt) || b.match.createdAt.localeCompare(a.match.createdAt),
    );
  if (!mine.length) return { results: [], streak: null };

  let count = 0;
  while (count < mine.length && mine[count].won === mine[0].won) count += 1;
  return {
    results: mine
      .slice(0, n)
      .map((r) => r.won)
      .reverse(),
    streak: { kind: mine[0].won ? "win" : "loss", count },
  };
}

/** Ordena quem jogou pelo menos uma partida. */
export function sortStandings(list: Standing[], key: SortKey): Standing[] {
  return list
    .filter((s) => s.games > 0)
    .sort(
      (a, b) =>
        b[key] - a[key] ||
        b.wins - a.wins ||
        b.kda - a.kda ||
        a.player.nickname.localeCompare(b.player.nickname),
    );
}

/** Líder do ranking: o 1º lugar do pódio (mais vitórias), só entre quem já jogou. Null se ninguém jogou. */
export function rankingLeader(standings: Standing[]): Standing | null {
  return sortStandings(standings, "wins")[0] ?? null;
}

/** Time vencedor da partida mais recente (os "últimos campeões"). */
export function latestChampions(
  players: Player[],
  matches: Match[],
  stats: MatchStat[],
): { match: Match; players: Player[] } | null {
  const latest = [...matches].sort(
    (a, b) => b.playedAt.localeCompare(a.playedAt) || b.createdAt.localeCompare(a.createdAt),
  )[0];
  if (!latest) return null;
  const byId = new Map(players.map((p) => [p.id, p]));
  const winners = stats
    .filter((s) => s.matchId === latest.id && s.team === latest.winner)
    .map((s) => byId.get(s.playerId))
    .filter((p): p is Player => Boolean(p));
  return { match: latest, players: winners };
}

export interface FriendRelation {
  friend: Player;
  wins: number;
  losses: number;
  games: number;
  winrate: number;
}

/** Calcula Parça da Sorte (mesmo time), Freguês Oficial e Pai no X5 (times opostos). */
export function playerRelationships(
  playerId: string,
  players: Player[],
  matches: Match[],
  stats: MatchStat[],
): {
  bestBuddy: FriendRelation | null;
  fregues: FriendRelation | null;
  nemesis: FriendRelation | null;
} {
  const byId = new Map(players.map((p) => [p.id, p]));
  const winners = new Map(matches.map((m) => [m.id, m.winner]));
  const together = new Map<string, { wins: number; games: number }>();
  const versus = new Map<string, { wins: number; games: number }>();

  const myRows = stats.filter((s) => s.playerId === playerId && winners.has(s.matchId));
  for (const mine of myRows) {
    const won = winners.get(mine.matchId) === mine.team;
    const others = stats.filter((s) => s.matchId === mine.matchId && s.playerId !== playerId);
    for (const o of others) {
      if (!byId.has(o.playerId)) continue;
      if (o.team === mine.team) {
        const cur = together.get(o.playerId) ?? { wins: 0, games: 0 };
        cur.games += 1;
        if (won) cur.wins += 1;
        together.set(o.playerId, cur);
      } else {
        const cur = versus.get(o.playerId) ?? { wins: 0, games: 0 };
        cur.games += 1;
        if (won) cur.wins += 1;
        versus.set(o.playerId, cur);
      }
    }
  }

  const toRel = (id: string, v: { wins: number; games: number }): FriendRelation => ({
    friend: byId.get(id)!,
    wins: v.wins,
    losses: v.games - v.wins,
    games: v.games,
    winrate: Math.round((v.wins / v.games) * 100),
  });

  const buddies = [...together.entries()]
    .map(([id, v]) => toRel(id, v))
    .filter((r) => r.wins > 0)
    .sort((a, b) => b.wins - a.wins || b.winrate - a.winrate);

  const rivals = [...versus.entries()].map(([id, v]) => toRel(id, v));
  const fregueses = rivals
    .filter((r) => r.wins > r.losses)
    .sort((a, b) => b.wins - a.wins || b.winrate - a.winrate);
  const nemeses = rivals
    .filter((r) => r.losses > r.wins)
    .sort((a, b) => b.losses - a.losses || a.winrate - b.winrate);

  return {
    bestBuddy: buddies[0] ?? null,
    fregues: fregueses[0] ?? null,
    nemesis: nemeses[0] ?? null,
  };
}
