import { supabase } from "@/lib/supabase";

// ---------------------------------------------------------------- Tipos

export interface Player {
  id: string;
  nickname: string;
  /** Friend ID / Steam32. É ele que liga o jogador às partidas e às estatísticas da OpenDota. */
  dotaAccountId: number | null;
  /** Nome do arquivo em public/Img (ex.: "duda-sniper.png"). */
  photo: string | null;
  hero: string | null;
  description: string | null;
}

export type PlayerInput = Omit<Player, "id">;

export interface Match {
  id: string;
  externalMatchId: string;
  title: string;
  playedAt: string;
  durationSec: number;
  winner: "radiant" | "dire";
  radiantScore: number;
  direScore: number;
  createdAt: string;
}

export interface MatchStat {
  matchId: string;
  playerId: string;
  team: "radiant" | "dire";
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
}

export type MatchStatInput = Omit<MatchStat, "matchId">;
export type MatchInput = Omit<Match, "id" | "createdAt">;

export interface X5Data {
  players: Player[];
  matches: Match[];
  stats: MatchStat[];
}

export interface X5Store {
  mode: "supabase" | "local";
  load(): Promise<X5Data>;
  savePlayer(input: PlayerInput, id?: string): Promise<void>;
  deletePlayer(id: string): Promise<void>;
  addMatch(match: MatchInput, stats: MatchStatInput[]): Promise<void>;
  deleteMatch(id: string): Promise<void>;
}

function byNewest(a: Match, b: Match) {
  return b.playedAt.localeCompare(a.playedAt) || b.createdAt.localeCompare(a.createdAt);
}

// ---------------------------------------------------------------- Supabase

/* eslint-disable @typescript-eslint/no-explicit-any */
function supabaseStore(): X5Store {
  const db = supabase!;
  const fail = (error: { message: string; code?: string } | null, dupMsg?: string) => {
    if (!error) return;
    if (error.code === "23505" && dupMsg) throw new Error(dupMsg);
    throw new Error(error.message);
  };

  return {
    mode: "supabase",
    async load() {
      const [p, m, s] = await Promise.all([
        db.from("players").select("*").order("nickname"),
        db.from("matches").select("*"),
        db.from("match_stats").select("*"),
      ]);
      fail(p.error);
      fail(m.error);
      fail(s.error);
      return {
        players: (p.data ?? []).map((r: any) => ({
          id: r.id,
          nickname: r.nickname,
          dotaAccountId: r.dota_account_id ? Number(r.dota_account_id) : null,
          photo: r.photo_url,
          hero: r.signature_hero,
          description: r.description,
        })),
        matches: (m.data ?? [])
          .map((r: any) => ({
            id: r.id,
            externalMatchId: String(r.external_match_id ?? ""),
            title: r.title,
            playedAt: r.played_at,
            durationSec: r.duration_sec ?? 0,
            winner: r.winner,
            radiantScore: r.radiant_score,
            direScore: r.dire_score,
            createdAt: r.created_at,
          }))
          .sort(byNewest),
        stats: (s.data ?? []).map((r: any) => ({
          matchId: r.match_id,
          playerId: r.player_id,
          team: r.team,
          heroId: r.hero_id ?? 0,
          heroName: r.hero_name ?? "",
          kills: r.kills,
          deaths: r.deaths,
          assists: r.assists,
          gpm: r.gpm,
          xpm: r.xpm,
          heroDamage: r.hero_damage,
          towerDamage: r.tower_damage,
          netWorth: r.net_worth,
        })),
      };
    },
    async savePlayer(input, id) {
      const row = {
        nickname: input.nickname,
        dota_account_id: input.dotaAccountId,
        photo_url: input.photo,
        signature_hero: input.hero,
        description: input.description,
      };
      const res = id
        ? await db.from("players").update(row).eq("id", id).select("id")
        : await db.from("players").insert(row).select("id");
      fail(res.error, "Já tem alguém cadastrado com esse ID do Dota.");
      if (!res.data?.length) throw new Error("Sem permissão para salvar. Entrou como organizador?");
    },
    async deletePlayer(id) {
      const res = await db.from("players").delete().eq("id", id).select("id");
      fail(res.error);
      if (!res.data?.length) throw new Error("Nada foi removido. Entrou como organizador?");
    },
    async addMatch(match, stats) {
      const ins = await db
        .from("matches")
        .insert({
          external_match_id: Number(match.externalMatchId),
          title: match.title,
          played_at: match.playedAt,
          duration_sec: match.durationSec,
          winner: match.winner,
          radiant_score: match.radiantScore,
          dire_score: match.direScore,
        })
        .select("id")
        .single();
      fail(ins.error, "Essa partida já foi cadastrada.");
      const matchId = ins.data!.id as string;
      const st = await db.from("match_stats").insert(
        stats.map((s) => ({
          match_id: matchId,
          player_id: s.playerId,
          team: s.team,
          hero_id: s.heroId,
          hero_name: s.heroName,
          kills: s.kills,
          deaths: s.deaths,
          assists: s.assists,
          gpm: s.gpm,
          xpm: s.xpm,
          hero_damage: s.heroDamage,
          tower_damage: s.towerDamage,
          net_worth: s.netWorth,
        })),
      );
      if (st.error) {
        await db.from("matches").delete().eq("id", matchId);
        fail(st.error);
      }
    },
    async deleteMatch(id) {
      const res = await db.from("matches").delete().eq("id", id).select("id");
      fail(res.error);
      if (!res.data?.length) throw new Error("Nada foi removido. Entrou como organizador?");
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---------------------------------------------------------------- Local (navegador)

const LOCAL_KEY = "x5-hub:v1";

const SEED_PLAYERS: PlayerInput[] = [
  { nickname: "Aquino", dotaAccountId: 14891004, photo: null, hero: null, description: "Aquinozord na OpenDota" },
  { nickname: "Andrezaoquebra", dotaAccountId: null, photo: "Andrezaoquebra.jpg", hero: "Earth Spirit", description: null },
  { nickname: "Barney Barney", dotaAccountId: null, photo: "Barney-barney.jpg", hero: "Techies", description: null },
  { nickname: "Boca Fofa", dotaAccountId: null, photo: "Boca-fofa.jpg", hero: "Todos os heróis", description: null },
  { nickname: "Bruneca", dotaAccountId: null, photo: "Bruneca.jpg", hero: null, description: null },
  { nickname: "Duda", dotaAccountId: null, photo: "Duda.jpg", hero: "Sniper", description: null },
  { nickname: "Gashowza", dotaAccountId: null, photo: "Gashowza.jpg", hero: null, description: null },
  { nickname: "Giandonha", dotaAccountId: null, photo: "Giandonha.jpg", hero: "Pudge", description: null },
  { nickname: "Godao", dotaAccountId: null, photo: "Godao.jpg", hero: null, description: null },
  { nickname: "Jao Geraldo", dotaAccountId: null, photo: "Jao-Geraldo.jpg", hero: "Jakiro", description: null },
  { nickname: "Jorge Drew", dotaAccountId: null, photo: "Jorge-drew.jpg", hero: null, description: null },
  { nickname: "Kn Danz", dotaAccountId: null, photo: "Kn-danz.jpg", hero: null, description: null },
  { nickname: "Kylian Dictador", dotaAccountId: null, photo: "Kylian-dictador.jpg", hero: null, description: null },
  { nickname: "Lanchester", dotaAccountId: null, photo: "Lanchester.jpg", hero: "Invoker", description: null },
  { nickname: "Perineo", dotaAccountId: null, photo: "Perineo.jpg", hero: null, description: null },
  { nickname: "Purganja", dotaAccountId: null, photo: "Purganja.jpg", hero: null, description: null },
];

function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function localStore(storage: Storage | null = safeStorage()): X5Store {
  let memory: X5Data | null = null;

  const read = (): X5Data => {
    if (memory) return memory;
    try {
      const raw = storage?.getItem(LOCAL_KEY);
      if (raw) return (memory = JSON.parse(raw) as X5Data);
    } catch {
      /* dado corrompido: recomeça */
    }
    memory = {
      players: SEED_PLAYERS.map((p) => ({ ...p, id: newId() })),
      matches: [],
      stats: [],
    };
    write(memory);
    return memory;
  };
  const write = (data: X5Data) => {
    memory = data;
    try {
      storage?.setItem(LOCAL_KEY, JSON.stringify(data));
    } catch {
      /* sem storage: fica só em memória */
    }
  };

  return {
    mode: "local",
    async load() {
      const d = read();
      return {
        players: [...d.players].sort((a, b) => a.nickname.localeCompare(b.nickname)),
        matches: [...d.matches].sort(byNewest),
        stats: [...d.stats],
      };
    },
    async savePlayer(input, id) {
      const d = read();
      if (
        input.dotaAccountId &&
        d.players.some((p) => p.dotaAccountId === input.dotaAccountId && p.id !== id)
      ) {
        throw new Error("Já tem alguém cadastrado com esse ID do Dota.");
      }
      const players = id
        ? d.players.map((p) => (p.id === id ? { ...input, id } : p))
        : [...d.players, { ...input, id: newId() }];
      write({ ...d, players });
    },
    async deletePlayer(id) {
      const d = read();
      write({
        ...d,
        players: d.players.filter((p) => p.id !== id),
        stats: d.stats.filter((s) => s.playerId !== id),
      });
    },
    async addMatch(match, stats) {
      const d = read();
      if (d.matches.some((m) => m.externalMatchId === match.externalMatchId)) {
        throw new Error("Essa partida já foi cadastrada.");
      }
      const id = newId();
      write({
        ...d,
        matches: [...d.matches, { ...match, id, createdAt: new Date().toISOString() }],
        stats: [...d.stats, ...stats.map((s) => ({ ...s, matchId: id }))],
      });
    },
    async deleteMatch(id) {
      const d = read();
      write({
        ...d,
        matches: d.matches.filter((m) => m.id !== id),
        stats: d.stats.filter((s) => s.matchId !== id),
      });
    },
  };
}

function safeStorage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

export const store: X5Store = supabase ? supabaseStore() : localStore();
