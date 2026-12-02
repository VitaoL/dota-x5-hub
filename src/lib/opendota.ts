const API_BASE =
  (import.meta.env.VITE_OPENDOTA_API_URL as string | undefined)?.replace(/\/+$/, "") ||
  "https://api.opendota.com/api";

const STEAM_CDN = "https://cdn.cloudflare.steamstatic.com";
const STEAM64_BASE = 76561197960265728n;

// ---------------------------------------------------------------- Heróis

export interface HeroInfo {
  id: number;
  name: string;
  img: string | null;
}

let heroesPromise: Promise<Record<number, HeroInfo>> | null = null;

/** Carrega (uma vez) a lista oficial de heróis com nome e imagem. */
export function loadHeroes(): Promise<Record<number, HeroInfo>> {
  if (!heroesPromise) {
    heroesPromise = fetch(`${API_BASE}/constants/heroes`)
      .then((r) => (r.ok ? r.json() : {}))
      .then((raw: Record<string, { id: number; localized_name: string; img?: string }>) => {
        const map: Record<number, HeroInfo> = {};
        for (const h of Object.values(raw ?? {})) {
          map[h.id] = {
            id: h.id,
            name: h.localized_name,
            img: h.img ? `${STEAM_CDN}${h.img.replace(/\?$/, "")}` : null,
          };
        }
        return map;
      })
      .catch(() => {
        heroesPromise = null;
        return {};
      });
  }
  return heroesPromise;
}

export function heroOf(heroes: Record<number, HeroInfo> | undefined, heroId: number): HeroInfo {
  return heroes?.[heroId] ?? { id: heroId, name: heroId ? `Herói #${heroId}` : "?", img: null };
}

// ---------------------------------------------------------------- Utilidades

/** Aceita Friend ID (Steam32) ou Steam64 e devolve o Steam32. */
export function parseAccountId(raw: string | number): number | null {
  const clean = String(raw).trim();
  if (!/^\d{1,20}$/.test(clean)) return null;
  const big = BigInt(clean);
  const id = big > STEAM64_BASE ? big - STEAM64_BASE : big;
  const n = Number(id);
  return n > 0 && n < 2 ** 32 ? n : null;
}

export function formatRankTier(rankTier: number | null | undefined): string {
  if (!rankTier || rankTier <= 0) return "Sem medalha";
  const tiers = ["", "Arauto", "Guardião", "Cruzado", "Arconte", "Lenda", "Ancestral", "Divino", "Imortal"];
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

/** null = a OpenDota não respondeu (erro, fora do ar ou limite de requisições). */
async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_BASE}${path}`);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------- Perfil do jogador

export interface RecentMatch {
  matchId: number;
  heroId: number;
  kills: number;
  deaths: number;
  assists: number;
  won: boolean;
  durationSec: number;
  startedAt: number;
}

export interface TopHero {
  heroId: number;
  games: number;
  wins: number;
  winrate: number;
}

export interface PlayerSummary {
  accountId: number;
  personaName: string;
  avatarUrl: string | null;
  rankTier: number | null;
  medal: string;
  /** null quando a OpenDota não respondeu essa parte. */
  record: { wins: number; losses: number; winrate: number } | null;
  topHeroes: TopHero[] | null;
  recent: RecentMatch[] | null;
}

export async function fetchPlayerSummary(accountId: number): Promise<PlayerSummary> {
  const [profile, wl, heroes, recent] = await Promise.all([
    getJson<{ profile?: { personaname?: string; avatarfull?: string }; rank_tier?: number | null }>(
      `/players/${accountId}`,
    ),
    getJson<{ win: number; lose: number }>(`/players/${accountId}/wl`),
    getJson<{ hero_id: number | string; games: number; win: number }[]>(`/players/${accountId}/heroes`),
    getJson<
      {
        match_id: number;
        hero_id: number;
        kills: number;
        deaths: number;
        assists: number;
        player_slot: number;
        radiant_win: boolean;
        duration: number;
        start_time: number;
      }[]
    >(`/players/${accountId}/recentMatches`),
  ]);

  if (!profile) {
    throw new Error("A OpenDota não respondeu agora. Tenta atualizar daqui a pouco.");
  }
  if (!profile.profile) {
    throw new Error(
      "Perfil não encontrado ou privado. Ative no Dota: Configurações → Social → 'Expor dados públicos de partidas'.",
    );
  }

  let record: PlayerSummary["record"] = null;
  if (wl) {
    const wins = Number(wl.win ?? 0);
    const losses = Number(wl.lose ?? 0);
    const total = wins + losses;
    record = { wins, losses, winrate: total > 0 ? Math.round((wins / total) * 100) : 0 };
  }

  return {
    accountId,
    personaName: profile.profile.personaname || `Jogador #${accountId}`,
    avatarUrl: profile.profile.avatarfull || null,
    rankTier: profile.rank_tier ?? null,
    medal: formatRankTier(profile.rank_tier),
    record,
    topHeroes: heroes && [...heroes]
      .filter((h) => Number(h.games) > 0)
      .sort((a, b) => Number(b.games) - Number(a.games))
      .slice(0, 3)
      .map((h) => ({
        heroId: Number(h.hero_id),
        games: Number(h.games),
        wins: Number(h.win),
        winrate: Math.round((Number(h.win) / Number(h.games)) * 100),
      })),
    recent: recent && recent.slice(0, 5).map((m) => ({
      matchId: m.match_id,
      heroId: m.hero_id,
      kills: m.kills,
      deaths: m.deaths,
      assists: m.assists,
      won: m.player_slot < 128 === m.radiant_win,
      durationSec: m.duration,
      startedAt: m.start_time,
    })),
  };
}

// ---------------------------------------------------------------- Partida

export interface OpenDotaMatchPlayer {
  slot: number;
  team: "radiant" | "dire";
  accountId: number | null;
  personaName: string;
  heroId: number;
  kills: number;
  deaths: number;
  assists: number;
  gpm: number;
  xpm: number;
  heroDamage: number;
  towerDamage: number;
  netWorth: number;
}

export interface OpenDotaMatch {
  matchId: number;
  playedAt: string;
  durationSec: number;
  winner: "radiant" | "dire";
  radiantScore: number;
  direScore: number;
  players: OpenDotaMatchPlayer[];
}

export function parseMatchId(raw: string): string | null {
  const clean = raw.trim().replace(/^.*\/matches\//, "").replace(/\D.*$/, "");
  return /^[1-9]\d{5,15}$/.test(clean) ? clean : null;
}

export async function fetchMatch(rawMatchId: string): Promise<OpenDotaMatch> {
  const id = parseMatchId(rawMatchId);
  if (!id) throw new Error("Esse Match ID não parece válido. É um número de uns 10 dígitos.");

  const res = await fetch(`${API_BASE}/matches/${id}`);
  if (!res.ok) {
    throw new Error(
      res.status === 404
        ? `Partida #${id} não encontrada na OpenDota. Se acabou agora, peça o parse em opendota.com/request e tente de novo.`
        : `A OpenDota respondeu ${res.status}. Tenta de novo daqui a pouco.`,
    );
  }

  const raw = await res.json();
  const rawPlayers: Record<string, unknown>[] = Array.isArray(raw.players) ? raw.players : [];
  if (rawPlayers.length === 0) throw new Error("Essa partida veio sem jogadores.");

  return {
    matchId: Number(raw.match_id),
    playedAt: new Date(Number(raw.start_time ?? 0) * 1000).toISOString().slice(0, 10),
    durationSec: Number(raw.duration ?? 0),
    winner: raw.radiant_win ? "radiant" : "dire",
    radiantScore: Number(raw.radiant_score ?? 0),
    direScore: Number(raw.dire_score ?? 0),
    players: rawPlayers.map((p) => {
      const slot = Number(p.player_slot ?? 0);
      return {
        slot,
        team: slot < 128 ? "radiant" : "dire",
        accountId: typeof p.account_id === "number" && p.account_id > 0 ? p.account_id : null,
        personaName: String(p.personaname || p.name || "Anônimo"),
        heroId: Number(p.hero_id ?? 0),
        kills: Number(p.kills ?? 0),
        deaths: Number(p.deaths ?? 0),
        assists: Number(p.assists ?? 0),
        gpm: Number(p.gold_per_min ?? 0),
        xpm: Number(p.xp_per_min ?? 0),
        heroDamage: Number(p.hero_damage ?? 0),
        towerDamage: Number(p.tower_damage ?? 0),
        netWorth: Number(p.net_worth ?? 0),
      };
    }),
  };
}
