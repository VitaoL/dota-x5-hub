import type { PlaystyleRadar } from "@/lib/opendota";

export interface FriendPlayer {
  id: string;
  nickname: string;
  dotaAccountId: number;
  rankTier: number;
  primaryRole: string;
  signatureHero: string;
  description: string;
  odWins: number;
  odLosses: number;
  radar: PlaystyleRadar;
  odTopHeroes: { name: string; games: number; winrate: number }[];
}

export interface MatchStatEntry {
  matchId: string;
  playerId: string;
  team: "radiant" | "dire";
  isCaptain: boolean;
  heroName: string;
  kills: number;
  deaths: number;
  assists: number;
  gpm: number;
  xpm: number;
  heroDamage: number;
  items: string[];
  badge?: string;
}

export interface FriendMatch {
  id: string;
  externalMatchId: string;
  title: string;
  playedAt: string;
  durationSec: number;
  winner: "radiant" | "dire";
  radiantScore: number;
  direScore: number;
}

export interface PlayerStanding {
  player: FriendPlayer;
  games: number;
  wins: number;
  winrate: number;
  kills: number;
  deaths: number;
  assists: number;
  kda: number;
  avgGpm: number;
  avgDamage: number;
  heroesPlayed: string[];
}

export type RankingSortKey = "kda" | "wins" | "kills" | "avgGpm";

export function calculateKda(kills: number, deaths: number, assists: number): number {
  return Number(((kills + assists) / Math.max(1, deaths)).toFixed(2));
}

export function buildStandings(
  players: FriendPlayer[],
  matches: FriendMatch[],
  stats: MatchStatEntry[],
): PlayerStanding[] {
  const winners = new Map(matches.map((m) => [m.id, m.winner]));
  return players.map((player) => {
    const rows = stats.filter((s) => s.playerId === player.id);
    const games = rows.length;
    const wins = rows.filter((r) => winners.get(r.matchId) === r.team).length;
    const kills = rows.reduce((sum, r) => sum + r.kills, 0);
    const deaths = rows.reduce((sum, r) => sum + r.deaths, 0);
    const assists = rows.reduce((sum, r) => sum + r.assists, 0);
    const avgGpm = games > 0 ? Math.round(rows.reduce((sum, r) => sum + r.gpm, 0) / games) : 0;
    const avgDamage =
      games > 0 ? Math.round(rows.reduce((sum, r) => sum + r.heroDamage, 0) / games) : 0;
    const heroesPlayed = [...new Set(rows.map((r) => r.heroName))];

    return {
      player,
      games,
      wins,
      winrate: games > 0 ? Math.round((wins / games) * 100) : 0,
      kills,
      deaths,
      assists,
      kda: calculateKda(kills, deaths, assists),
      avgGpm,
      avgDamage,
      heroesPlayed,
    };
  });
}

export function sortStandings(list: PlayerStanding[], key: RankingSortKey): PlayerStanding[] {
  return [...list].sort(
    (a, b) =>
      b[key] - a[key] ||
      b.wins - a.wins ||
      b.kda - a.kda ||
      a.player.nickname.localeCompare(b.player.nickname),
  );
}

export interface HeadToHeadSummary {
  togetherGames: number;
  togetherWins: number;
  togetherWinrate: number;
  versusGames: number;
  aWinsVersusB: number;
  bWinsVersusA: number;
}

export function computeHeadToHead(
  playerAId: string,
  playerBId: string,
  matches: FriendMatch[],
  stats: MatchStatEntry[],
): HeadToHeadSummary {
  let togetherGames = 0;
  let togetherWins = 0;
  let versusGames = 0;
  let aWinsVersusB = 0;
  let bWinsVersusA = 0;

  for (const m of matches) {
    const rowA = stats.find((s) => s.matchId === m.id && s.playerId === playerAId);
    const rowB = stats.find((s) => s.matchId === m.id && s.playerId === playerBId);
    if (!rowA || !rowB) continue;

    if (rowA.team === rowB.team) {
      togetherGames += 1;
      if (m.winner === rowA.team) togetherWins += 1;
    } else {
      versusGames += 1;
      if (m.winner === rowA.team) aWinsVersusB += 1;
      else if (m.winner === rowB.team) bWinsVersusA += 1;
    }
  }

  return {
    togetherGames,
    togetherWins,
    togetherWinrate: togetherGames > 0 ? Math.round((togetherWins / togetherGames) * 100) : 0,
    versusGames,
    aWinsVersusB,
    bWinsVersusA,
  };
}

export function balanceLobbyTeams(
  standings: PlayerStanding[],
  mode: "balanced" | "random",
): {
  radiant: PlayerStanding[];
  dire: PlayerStanding[];
  radiantPower: number;
  direPower: number;
  radiantWinProb: number;
} {
  const pool = standings.slice(0, 10);
  const power = (s: PlayerStanding) =>
    Math.round(s.player.rankTier * 1.1 + s.kda * 8 + s.winrate * 0.35);

  if (mode === "random") {
    const shuffled = [...pool].sort(() => Math.random() - 0.5);
    const half = Math.ceil(shuffled.length / 2);
    const radiant = shuffled.slice(0, half);
    const dire = shuffled.slice(half);
    const rPow = radiant.reduce((acc, s) => acc + power(s), 0);
    const dPow = dire.reduce((acc, s) => acc + power(s), 0);
    return {
      radiant,
      dire,
      radiantPower: rPow,
      direPower: dPow,
      radiantWinProb: rPow + dPow > 0 ? Number(((rPow / (rPow + dPow)) * 100).toFixed(1)) : 50,
    };
  }

  // Greedy serpentine balancing minimizing power delta
  const sorted = [...pool].sort((a, b) => power(b) - power(a));
  const radiant: PlayerStanding[] = [];
  const dire: PlayerStanding[] = [];
  let rPow = 0;
  let dPow = 0;
  const maxPerTeam = Math.ceil(sorted.length / 2);

  for (const item of sorted) {
    const p = power(item);
    if (radiant.length < maxPerTeam && (rPow <= dPow || dire.length >= maxPerTeam)) {
      radiant.push(item);
      rPow += p;
    } else {
      dire.push(item);
      dPow += p;
    }
  }

  return {
    radiant,
    dire,
    radiantPower: rPow,
    direPower: dPow,
    radiantWinProb: rPow + dPow > 0 ? Number(((rPow / (rPow + dPow)) * 100).toFixed(1)) : 50,
  };
}
