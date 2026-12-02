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
