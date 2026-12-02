export interface OpenDotaHeroStat {
  heroId: number;
  heroName: string;
  games: number;
  wins: number;
  winrate: number;
}

export interface PlaystyleRadar {
  fighting: number;
  farming: number;
  supporting: number;
  pushing: number;
  versatility: number;
}

export interface LiveOpenDotaProfile {
  accountId: number;
  personaName: string;
  avatarUrl: string | null;
  profileUrl: string | null;
  rankTier: number | null;
  medalLabel: string;
  wins: number;
  losses: number;
  winrate: number;
  recentGpm: number;
  recentXpm: number;
  recentKda: number;
  radar: PlaystyleRadar;
  topHeroes: OpenDotaHeroStat[];
}

export interface LiveOpenDotaMatchPlayer {
  slot: number;
  team: "radiant" | "dire";
  accountId: number | null;
  personaName: string;
  heroId: number;
  heroName: string;
  kills: number;
  deaths: number;
  assists: number;
  gpm: number;
  xpm: number;
  heroDamage: number;
  towerDamage: number;
  netWorth: number;
  badge: string | null;
}

export interface LiveOpenDotaMatch {
  matchId: number;
  playedAt: string;
  durationSec: number;
  winner: "radiant" | "dire";
  radiantScore: number;
  direScore: number;
  players: LiveOpenDotaMatchPlayer[];
}

const API_BASE =
  (import.meta.env.VITE_OPENDOTA_API_URL as string | undefined)?.replace(/\/+$/, "") ||
  "https://api.opendota.com/api";

const HERO_NAMES: Record<number, string> = {
  1: "Anti-Mage",
  2: "Axe",
  5: "Crystal Maiden",
  6: "Drow Ranger",
  7: "Earthshaker",
  8: "Juggernaut",
  10: "Morphling",
  11: "Shadow Fiend",
  13: "Puck",
  14: "Pudge",
  17: "Storm Spirit",
  19: "Tiny",
  26: "Lion",
  29: "Tidehunter",
  30: "Witch Doctor",
  35: "Sniper",
  39: "Queen of Pain",
  44: "Phantom Assassin",
  60: "Night Stalker",
  64: "Jakiro",
  74: "Invoker",
  86: "Rubick",
  96: "Centaur Warrunner",
  105: "Techies",
  106: "Ember Spirit",
  107: "Earth Spirit",
  120: "Pangolier",
  129: "Mars",
  137: "Primal Beast",
};

export function heroNameById(heroId: number): string {
  return HERO_NAMES[heroId] ?? `Herói #${heroId}`;
}

export function formatRankTier(rankTier: number | null | undefined): string {
  if (!rankTier || rankTier <= 0) return "Sem Medalha";
  const tiers = [
    "",
    "Arauto",
    "Guardião",
    "Cruzado",
    "Arconte",
    "Lenda",
    "Ancestral",
    "Divino",
    "Imortal",
  ];
  const major = Math.floor(rankTier / 10);
  const stars = rankTier % 10;
  if (major >= 8) return "Imortal";
  return `${tiers[major] ?? "Rank"} ${stars > 0 ? stars : ""}`.trim();
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = String(seconds % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function clamp100(val: number): number {
  return Math.max(15, Math.min(99, Math.round(val)));
}

export async function fetchLiveOpenDotaPlayer(rawAccountId: string | number): Promise<LiveOpenDotaProfile> {
  const accountId = Number(String(rawAccountId).trim());
  if (!Number.isInteger(accountId) || accountId <= 0) {
    throw new Error("Informe um Steam32 / Friend ID numérico válido (ex: 106863163).");
  }

  const [profileRes, wlRes, heroesRes, recentRes] = await Promise.all([
    fetch(`${API_BASE}/players/${accountId}`),
    fetch(`${API_BASE}/players/${accountId}/wl`),
    fetch(`${API_BASE}/players/${accountId}/heroes`),
    fetch(`${API_BASE}/players/${accountId}/recentMatches`),
  ]);

  if (!profileRes.ok) {
    throw new Error(`Não foi possível consultar o jogador #${accountId} na OpenDota.`);
  }

  const profile = await profileRes.json();
  if (!profile?.profile) {
    throw new Error("Perfil não encontrado ou privado na OpenDota.");
  }

  const wl = wlRes.ok ? await wlRes.json() : { win: 0, lose: 0 };
  const heroes = heroesRes.ok ? await heroesRes.json() : [];
  const recent = recentRes.ok ? await recentRes.json() : [];

  const wins = Number(wl?.win ?? 0);
  const losses = Number(wl?.lose ?? 0);
  const total = wins + losses;
  const winrate = total > 0 ? Number(((wins / total) * 100).toFixed(1)) : 0;

  const recentMatches = Array.isArray(recent) ? recent.slice(0, 20) : [];
  const count = Math.max(1, recentMatches.length);
  const avgKills = recentMatches.reduce((s, m) => s + (Number(m.kills) || 0), 0) / count;
  const avgDeaths = recentMatches.reduce((s, m) => s + (Number(m.deaths) || 0), 0) / count;
  const avgAssists = recentMatches.reduce((s, m) => s + (Number(m.assists) || 0), 0) / count;
  const recentGpm = Math.round(
    recentMatches.reduce((s, m) => s + (Number(m.gold_per_min) || 0), 0) / count,
  );
  const recentXpm = Math.round(
    recentMatches.reduce((s, m) => s + (Number(m.xp_per_min) || 0), 0) / count,
  );
  const avgTower = recentMatches.reduce((s, m) => s + (Number(m.tower_damage) || 0), 0) / count;
  const avgHeal = recentMatches.reduce((s, m) => s + (Number(m.hero_healing) || 0), 0) / count;
  const uniqueHeroes = new Set(recentMatches.map((m) => m.hero_id)).size;

  const recentKda = Number(((avgKills + avgAssists) / Math.max(1, avgDeaths)).toFixed(2));

  const radar: PlaystyleRadar = {
    fighting: clamp100((avgKills + avgAssists * 0.7) * 4.4),
    farming: clamp100((recentGpm / 720) * 100),
    supporting: clamp100(avgAssists * 3.8 + (avgHeal / 2500) * 25),
    pushing: clamp100((avgTower / 5500) * 100),
    versatility: clamp100((uniqueHeroes / Math.min(20, count)) * 105),
  };

  const topHeroes: OpenDotaHeroStat[] = (Array.isArray(heroes) ? heroes : [])
    .filter((h) => Number(h.games) > 0)
    .slice(0, 5)
    .map((h) => {
      const heroId = Number(h.hero_id);
      const games = Number(h.games);
      const hWins = Number(h.win);
      return {
        heroId,
        heroName: heroNameById(heroId),
        games,
        wins: hWins,
        winrate: Number(((hWins / games) * 100).toFixed(1)),
      };
    });

  return {
    accountId,
    personaName: profile.profile.personaname || `Jogador #${accountId}`,
    avatarUrl: profile.profile.avatarfull || null,
    profileUrl: profile.profile.profileurl || null,
    rankTier: profile.rank_tier ?? null,
    medalLabel: formatRankTier(profile.rank_tier),
    wins,
    losses,
    winrate,
    recentGpm,
    recentXpm,
    recentKda,
    radar,
    topHeroes,
  };
}

export async function fetchLiveOpenDotaMatch(rawMatchId: string): Promise<LiveOpenDotaMatch> {
  const cleanId = rawMatchId.trim();
  if (!/^[1-9]\d{5,15}$/.test(cleanId)) {
    throw new Error("Informe um Match ID numérico válido do Dota 2.");
  }

  const res = await fetch(`${API_BASE}/matches/${cleanId}`);
  if (!res.ok) {
    throw new Error(`Partida #${cleanId} não encontrada na OpenDota (status ${res.status}).`);
  }

  const raw = await res.json();
  const rawPlayers: Record<string, unknown>[] = Array.isArray(raw.players) ? raw.players : [];
  if (rawPlayers.length === 0) {
    throw new Error("Esta partida não retornou participantes.");
  }

  const basePlayers: LiveOpenDotaMatchPlayer[] = rawPlayers.map((p) => {
    const slot = Number(p.player_slot ?? 0);
    const heroId = Number(p.hero_id ?? 0);
    return {
      slot,
      team: slot < 128 ? "radiant" : "dire",
      accountId: typeof p.account_id === "number" ? p.account_id : null,
      personaName: String(p.personaname || p.name || "Jogador Anônimo"),
      heroId,
      heroName: heroNameById(heroId),
      kills: Number(p.kills ?? 0),
      deaths: Number(p.deaths ?? 0),
      assists: Number(p.assists ?? 0),
      gpm: Number(p.gold_per_min ?? 0),
      xpm: Number(p.xp_per_min ?? 0),
      heroDamage: Number(p.hero_damage ?? 0),
      towerDamage: Number(p.tower_damage ?? 0),
      netWorth: Number(p.net_worth ?? 0),
      badge: null,
    };
  });

  const winner: "radiant" | "dire" = raw.radiant_win ? "radiant" : "dire";
  const winningTeam = basePlayers.filter((p) => p.team === winner);
  const mvp = [...winningTeam].sort(
    (a, b) =>
      (b.kills + b.assists) / Math.max(1, b.deaths) -
      (a.kills + a.assists) / Math.max(1, a.deaths),
  )[0];
  const topDmg = [...basePlayers].sort((a, b) => b.heroDamage - a.heroDamage)[0];
  const topAssists = [...basePlayers].sort((a, b) => b.assists - a.assists)[0];

  for (const p of basePlayers) {
    if (mvp && p.slot === mvp.slot) p.badge = "👑 MVP";
    else if (topDmg && p.slot === topDmg.slot && p.heroDamage > 0) p.badge = "🔥 Top Dano";
    else if (topAssists && p.slot === topAssists.slot && p.assists > 0) p.badge = "🤝 Garçom";
  }

  return {
    matchId: Number(raw.match_id),
    playedAt: new Date(Number(raw.start_time ?? 0) * 1000).toISOString().slice(0, 10),
    durationSec: Number(raw.duration ?? 0),
    winner,
    radiantScore: Number(raw.radiant_score ?? 0),
    direScore: Number(raw.dire_score ?? 0),
    players: basePlayers,
  };
}
