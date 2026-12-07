import { corsHeaders, parseAllowedOrigins, preflight } from "../_shared/cors.ts";
import { requireOrganizer, type AdminLike } from "../_shared/auth.ts";
import { error, json } from "../_shared/http.ts";

const STALE_AFTER_MS = 6 * 60 * 60 * 1000;
const CONCURRENCY = 4;
const DEFAULT_TIMEOUT_MS = 6000;
const MAX_IDS = 50;
export const MAX_BODY_BYTES = 16_000;
const ALIAS_MAX = 64;
const STEAM64_BASE = "76561197960265728";

export interface PlayerRow {
  id: string;
  dota_account_id: number;
  aliases_synced_at: string | null;
}

/** O que o handler precisa do banco (injetado; o index.ts liga ao supabase-js). */
export interface SteamNamesDb {
  /** Sem ids: todo jogador com dota_account_id. Com ids: só os cadastrados entre eles. */
  listPlayers(accountIds?: number[]): Promise<PlayerRow[]>;
  /** Troca os aliases steam_current do jogador por um só. */
  replaceCurrent(playerId: string, name: string): Promise<void>;
  upsertHistory(playerId: string, entries: { alias: string; seenAt: string }[]): Promise<void>;
  markSynced(playerId: string, at: string): Promise<void>;
  /** Resumo do que já está guardado (para quem foi pulado ou ficou desatualizado). */
  storedSummary(playerId: string): Promise<{ current: string | null; historyCount: number }>;
}

export interface SteamNamesDeps {
  env: Record<string, string | undefined>;
  admin: AdminLike;
  db: SteamNamesDb;
  fetch: typeof fetch;
  now: () => Date;
  /** Só para teste; o padrão é 6 s. */
  timeoutMs?: number;
}

type PlayerResult = {
  playerId: string;
  accountId: number;
  current: string | null;
  currentSource: "steam_api" | "opendota" | null;
  historyCount: number;
  syncedAt: string | null;
  stale: boolean;
  error: null | "steam_unavailable" | "opendota_unavailable";
};

export function steam64(accountId: number): string {
  return (BigInt(STEAM64_BASE) + BigInt(accountId)).toString();
}

function cleanName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const s = Array.from(raw.trim()).slice(0, ALIAS_MAX).join("");
  return s.length > 0 ? s : null;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** "3 Dec, 2026 @ 10:12pm" (ano opcional) → ISO; não entendeu → null. */
export function parseSteamDate(raw: unknown, now: Date): string | null {
  if (typeof raw !== "string") return null;
  const m = /^\s*(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s*(?:(\d{4})\s*)?@\s*(\d{1,2}):(\d{2})\s*(am|pm)?\s*$/i.exec(raw);
  if (!m) return null;
  const month = MONTHS.indexOf(m[2].toLowerCase());
  if (month < 0) return null;
  let hour = Number(m[4]);
  const ap = m[6]?.toLowerCase();
  if (ap === "pm" && hour < 12) hour += 12;
  if (ap === "am" && hour === 12) hour = 0;
  const year = m[3] ? Number(m[3]) : now.getUTCFullYear();
  const d = new Date(Date.UTC(year, month, Number(m[1]), hour, Number(m[5])));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function createHandler(deps: SteamNamesDeps): (req: Request) => Promise<Response> {
  const allowed = parseAllowedOrigins(deps.env.ALLOWED_ORIGINS);
  const timeoutMs = deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  /** GET com timeout; devolve o corpo JSON ou lança (rede, timeout, status != 2xx, não-JSON). */
  async function fetchJson(url: string): Promise<unknown> {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await deps.fetch(url, { signal: ctrl.signal, headers: { Accept: "application/json" } });
      if (!res.ok) throw new Error("http");
      const text = await res.text();
      return JSON.parse(text);
    } finally {
      clearTimeout(timer);
    }
  }

  async function steamCurrentNames(ids: number[]): Promise<Map<number, string>> {
    const out = new Map<number, string>();
    const key = deps.env.STEAM_API_KEY;
    if (!key || ids.length === 0) return out;
    try {
      const url =
        "https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=" +
        encodeURIComponent(key) +
        "&steamids=" +
        ids.map(steam64).join(",");
      const body = (await fetchJson(url)) as { response?: { players?: { steamid?: string; personaname?: string }[] } };
      for (const p of body?.response?.players ?? []) {
        const name = cleanName(p.personaname);
        if (!name || typeof p.steamid !== "string") continue;
        const id = ids.find((i) => steam64(i) === p.steamid);
        if (id !== undefined) out.set(id, name);
      }
    } catch {
      // cai no OpenDota para quem ficou sem nome
    }
    return out;
  }

  async function openDotaName(id: number): Promise<string | null> {
    try {
      const body = (await fetchJson(`https://api.opendota.com/api/players/${id}`)) as {
        profile?: { personaname?: unknown } | null;
      };
      return cleanName(body?.profile?.personaname);
    } catch {
      return null;
    }
  }

  /** `null` = indisponível; array (possivelmente vazio) = resposta válida. */
  async function steamHistory(id: number, now: Date): Promise<{ alias: string; seenAt: string }[] | null> {
    try {
      const body = await fetchJson(`https://steamcommunity.com/profiles/${steam64(id)}/ajaxaliases`);
      if (!Array.isArray(body)) return null;
      const byAlias = new Map<string, string>();
      for (const item of body as { newname?: unknown; timechanged?: unknown }[]) {
        const alias = cleanName(item?.newname);
        if (!alias) continue;
        byAlias.set(alias, parseSteamDate(item.timechanged, now) ?? now.toISOString());
      }
      return [...byAlias].map(([alias, seenAt]) => ({ alias, seenAt }));
    } catch {
      return null;
    }
  }

  async function syncPlayer(
    p: PlayerRow,
    steamName: string | undefined,
  ): Promise<PlayerResult> {
    const id = p.dota_account_id;
    const now = deps.now();
    let current = steamName ?? null;
    let currentSource: PlayerResult["currentSource"] = current ? "steam_api" : null;
    let currentFailure: PlayerResult["error"] = null;
    if (!current) {
      current = await openDotaName(id);
      if (current) currentSource = "opendota";
      else currentFailure = deps.env.STEAM_API_KEY ? "steam_unavailable" : "opendota_unavailable";
    }
    const history = await steamHistory(id, now);

    if (current) await deps.db.replaceCurrent(p.id, current);
    if (history && history.length > 0) await deps.db.upsertHistory(p.id, history);

    const ok = !!current && history !== null;
    if (ok) await deps.db.markSynced(p.id, now.toISOString());
    const stored = await deps.db.storedSummary(p.id);
    return {
      playerId: p.id,
      accountId: id,
      current: current ?? stored.current,
      currentSource: current ? currentSource : null,
      historyCount: stored.historyCount,
      syncedAt: ok ? now.toISOString() : p.aliases_synced_at,
      stale: !ok,
      error: ok ? null : history === null ? "steam_unavailable" : currentFailure,
    };
  }

  async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
    const results = new Array<R>(items.length);
    let next = 0;
    const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        results[i] = await fn(items[i]);
      }
    });
    await Promise.all(workers);
    return results;
  }

  return async function handle(req: Request): Promise<Response> {
    const origin = req.headers.get("Origin");
    if (req.method === "OPTIONS") return preflight(req, allowed);
    const cors = corsHeaders(origin, allowed);
    if (req.method !== "POST") return error(405, "method_not_allowed", "Use POST.", cors);

    try {
      const auth = await requireOrganizer(req, deps.admin, cors);
      if (auth instanceof Response) return auth;

      const tooLarge = () => error(413, "too_large", "O pedido é grande demais.", cors);
      if (Number(req.headers.get("Content-Length") ?? 0) > MAX_BODY_BYTES) return tooLarge();
      let raw: unknown = {};
      const text = await req.text();
      if (text.length > MAX_BODY_BYTES) return tooLarge();
      if (text.trim()) {
        try {
          raw = JSON.parse(text);
        } catch {
          return error(400, "bad_input", "O corpo do pedido não é um JSON válido.", cors);
        }
      }
      if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
        return error(400, "bad_input", "O corpo do pedido está errado.", cors);
      }
      const { accountIds, force } = raw as { accountIds?: unknown; force?: unknown };
      if (force !== undefined && typeof force !== "boolean") {
        return error(400, "bad_input", "O campo force precisa ser verdadeiro ou falso.", cors);
      }
      let ids: number[] | undefined;
      if (accountIds !== undefined) {
        if (
          !Array.isArray(accountIds) ||
          accountIds.length > MAX_IDS ||
          !accountIds.every((n) => Number.isSafeInteger(n) && n > 0)
        ) {
          return error(400, "bad_input", `Mande até ${MAX_IDS} IDs de conta Dota (números inteiros positivos).`, cors);
        }
        ids = [...new Set(accountIds as number[])];
        if (ids.length === 0) ids = undefined;
      }

      const players = await deps.db.listPlayers(ids);
      if (ids) {
        const known = new Set(players.map((p) => p.dota_account_id));
        const missing = ids.filter((i) => !known.has(i));
        if (missing.length > 0) {
          return error(
            400,
            "unregistered_account",
            `Nenhum jogador cadastrado com o ID de conta: ${missing.join(", ")}.`,
            cors,
          );
        }
      }

      const nowMs = deps.now().getTime();
      const isDue = (p: PlayerRow) => {
        if (force === true || !p.aliases_synced_at) return true;
        const t = Date.parse(p.aliases_synced_at);
        return Number.isNaN(t) || nowMs - t >= STALE_AFTER_MS;
      };
      const due = players.filter(isDue);
      const steamNames = await steamCurrentNames(due.map((p) => p.dota_account_id));

      const results = await mapLimit(players, CONCURRENCY, async (p): Promise<PlayerResult> => {
        if (!isDue(p)) {
          const stored = await deps.db.storedSummary(p.id);
          return {
            playerId: p.id,
            accountId: p.dota_account_id,
            current: stored.current,
            currentSource: null,
            historyCount: stored.historyCount,
            syncedAt: p.aliases_synced_at,
            stale: false,
            error: null,
          };
        }
        try {
          return await syncPlayer(p, steamNames.get(p.dota_account_id));
        } catch {
          return {
            playerId: p.id,
            accountId: p.dota_account_id,
            current: null,
            currentSource: null,
            historyCount: 0,
            syncedAt: p.aliases_synced_at,
            stale: true,
            error: "steam_unavailable",
          };
        }
      });
      return json(200, { players: results }, cors);
    } catch {
      return error(500, "internal", "Algo deu errado ao buscar os nomes. Tente de novo.", cors);
    }
  };
}
