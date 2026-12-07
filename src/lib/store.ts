import { buildDemoData } from "@/lib/demo";
import { SEED_PLAYERS } from "@/lib/seed";
import { supabase } from "@/lib/supabase";

/** Modo demonstração: dados inventados, só no navegador. `vite --mode demo` ou VITE_DEMO=1. */
export const IS_DEMO = import.meta.env.MODE === "demo" || import.meta.env.VITE_DEMO === "1";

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
  /** De onde veio a partida. Ausente = OpenDota (dados antigos e demo). */
  source?: "opendota" | "print";
  /** Impressão digital da partida importada por print; evita cadastrar a mesma duas vezes. */
  printFingerprint?: string | null;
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
  mode: "supabase" | "local" | "demo";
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

const PAGE_SIZE = 1000;

/**
 * Busca todas as linhas de uma tabela em páginas (o PostgREST limita cada resposta, em geral a 1000).
 * `page(from, to)` deve devolver uma consulta nova, com ordem estável, para as páginas não se sobreporem.
 */
export async function fetchAllPages<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string; code?: string } | null }>,
  pageSize = PAGE_SIZE,
): Promise<T[]> {
  const all: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await page(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    all.push(...rows);
    if (rows.length < pageSize) return all;
  }
}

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
      const [pData, mData, sData] = await Promise.all([
        fetchAllPages<any>((from, to) =>
          db.from("players").select("*").order("nickname").order("id").range(from, to),
        ),
        fetchAllPages<any>((from, to) => db.from("matches").select("*").order("id").range(from, to)),
        fetchAllPages<any>((from, to) => db.from("match_stats").select("*").order("id").range(from, to)),
      ]);
      return {
        players: pData.map((r: any) => ({
          id: r.id,
          nickname: r.nickname,
          dotaAccountId: r.dota_account_id ? Number(r.dota_account_id) : null,
          photo: r.photo_url,
          hero: r.signature_hero,
          description: r.description,
        })),
        matches: mData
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
            // Bancos antigos não têm essas colunas: ficam undefined.
            source: (r.source === "print" ? "print" : r.source === "opendota" ? "opendota" : undefined) as Match["source"],
            printFingerprint: r.print_fingerprint ?? undefined,
          }))
          .sort(byNewest),
        stats: sData.map((r: any) => ({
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
          // Vazio vira null (Number("") seria 0 e colidiria entre partidas sem ID).
          external_match_id: match.externalMatchId ? Number(match.externalMatchId) : null,
          title: match.title,
          played_at: match.playedAt,
          duration_sec: match.durationSec,
          winner: match.winner,
          radiant_score: match.radiantScore,
          dire_score: match.direScore,
          // Só no print: importar por ID segue funcionando antes da migração.
          ...(match.source === "print"
            ? { source: "print", print_fingerprint: match.printFingerprint ?? null }
            : {}),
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
        const undo = await db.from("matches").delete().eq("id", matchId);
        if (undo.error) {
          throw new Error(
            "A partida foi salva, mas sem as estatísticas, e não deu para desfazer. Remova essa partida em \"Partidas\" antes de tentar de novo.",
          );
        }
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
export const DEMO_KEY = "x5-hub:demo:v1";

export interface LocalStoreOptions {
  key?: string;
  /** Dados iniciais quando não há nada salvo. Padrão: o cadastro da galera, sem partidas. */
  seed?: () => X5Data;
  mode?: "local" | "demo";
}

function newId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function localStore(storage: Storage | null = safeStorage(), opts: LocalStoreOptions = {}): X5Store {
  const key = opts.key ?? LOCAL_KEY;
  let memory: X5Data | null = null;

  const read = (): X5Data => {
    if (memory) return memory;
    try {
      const raw = storage?.getItem(key);
      if (raw) return (memory = JSON.parse(raw) as X5Data);
    } catch {
      /* dado corrompido: recomeça */
    }
    memory = opts.seed
      ? opts.seed()
      : {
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
      storage?.setItem(key, JSON.stringify(data));
    } catch {
      /* sem storage: fica só em memória */
    }
  };

  return {
    mode: opts.mode ?? "local",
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
      const duplicate = d.matches.some(
        (m) =>
          (!!match.externalMatchId && m.externalMatchId === match.externalMatchId) ||
          (!!match.printFingerprint && m.printFingerprint === match.printFingerprint),
      );
      if (duplicate) {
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

export const store: X5Store = IS_DEMO
  ? localStore(safeStorage(), { key: DEMO_KEY, seed: () => buildDemoData(Date.now()), mode: "demo" })
  : supabase
    ? supabaseStore()
    : localStore();
