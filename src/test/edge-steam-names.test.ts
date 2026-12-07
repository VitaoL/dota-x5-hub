// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createHandler,
  MAX_BODY_BYTES,
  parseSteamDate,
  steam64,
  type PlayerRow,
  type SteamNamesDb,
} from "../../supabase/functions/steam-names/handler";
import type { AdminLike } from "../../supabase/functions/_shared/auth";

const NOW = new Date("2026-12-06T12:00:00.000Z");
const ORIGIN = "http://localhost:5173";

function admin(opts: { user?: boolean; isAdmin?: boolean } = {}): AdminLike {
  const { user = true, isAdmin = true } = opts;
  return {
    auth: { getUser: async () => ({ data: { user: user ? { id: "u1" } : null }, error: null }) },
    rpc: async () => ({ data: isAdmin, error: null }),
  };
}

function makeDb(players: PlayerRow[]) {
  const calls = {
    replaceCurrent: [] as [string, string][],
    upsertHistory: [] as [string, { alias: string; seenAt: string }[]][],
    markSynced: [] as [string, string][],
  };
  const db: SteamNamesDb = {
    listPlayers: async (ids) => players.filter((p) => !ids || ids.includes(p.dota_account_id)),
    replaceCurrent: async (id, name) => void calls.replaceCurrent.push([id, name]),
    upsertHistory: async (id, e) => void calls.upsertHistory.push([id, e]),
    markSynced: async (id, at) => void calls.markSynced.push([id, at]),
    storedSummary: async () => ({ current: "Guardado", historyCount: 3 }),
  };
  return { db, calls };
}

const P1: PlayerRow = { id: "p1", dota_account_id: 14891004, aliases_synced_at: null };
const P2: PlayerRow = { id: "p2", dota_account_id: 100, aliases_synced_at: null };

type Route = (url: string) => Response | Promise<Response>;
function fakeFetch(route: Route) {
  const urls: string[] = [];
  const fn = (async (input: string | URL | Request) => {
    const url = String(input);
    urls.push(url);
    return route(url);
  }) as unknown as typeof fetch;
  return { fn, urls };
}
const ok = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

function request(body: unknown, init: { method?: string; auth?: boolean } = {}) {
  return new Request("https://f.test/steam-names", {
    method: init.method ?? "POST",
    headers: {
      Origin: ORIGIN,
      "Content-Type": "application/json",
      ...(init.auth === false ? {} : { Authorization: "Bearer tok" }),
    },
    body: init.method === "OPTIONS" || init.method === "GET" ? undefined : JSON.stringify(body),
  });
}

function setup(opts: {
  players?: PlayerRow[];
  env?: Record<string, string>;
  route: Route;
  admin?: AdminLike;
  timeoutMs?: number;
}) {
  const { db, calls } = makeDb(opts.players ?? [P1]);
  const f = fakeFetch(opts.route);
  const handle = createHandler({
    env: opts.env ?? {},
    admin: opts.admin ?? admin(),
    db,
    fetch: f.fn,
    now: () => NOW,
    timeoutMs: opts.timeoutMs,
  });
  return { handle, calls, urls: f.urls };
}

const odRoute =
  (history: () => Response): Route =>
  (url) =>
    url.includes("opendota") ? ok({ profile: { personaname: "Fulano" } }) : history();

afterEach(() => vi.useRealTimers());

describe("steam64", () => {
  it("converte o ID de conta", () => {
    expect(steam64(14891004)).toBe("76561197975156732");
  });
});

describe("parseSteamDate", () => {
  it("entende o formato da Steam e cai em null no resto", () => {
    expect(parseSteamDate("3 Dec, 2026 @ 10:12pm", NOW)).toBe("2026-12-03T22:12:00.000Z");
    expect(parseSteamDate("3 Dec @ 12:05am", NOW)).toBe("2026-12-03T00:05:00.000Z");
    expect(parseSteamDate("ontem", NOW)).toBeNull();
    expect(parseSteamDate(undefined, NOW)).toBeNull();
  });
});

describe("steam-names handler", () => {
  it("corpo grande demais devolve 413 too_large sem tocar no banco", async () => {
    const { handle, calls, urls } = setup({ route: () => ok({}) });
    const res = await handle(request({ accountIds: [1], pad: "x".repeat(MAX_BODY_BYTES + 1) }));
    expect(res.status).toBe(413);
    expect((await res.json()).error).toBe("too_large");
    expect(calls.replaceCurrent).toEqual([]);
    expect(urls).toEqual([]);
  });

  it("com STEAM_API_KEY faz uma chamada em lote ao GetPlayerSummaries", async () => {
    const { handle, calls, urls } = setup({
      players: [P1, P2],
      env: { STEAM_API_KEY: "k" },
      route: (url) => {
        if (url.includes("GetPlayerSummaries")) {
          return ok({
            response: {
              players: [
                { steamid: steam64(14891004), personaname: "Nome Steam" },
                { steamid: steam64(100), personaname: "Outro" },
              ],
            },
          });
        }
        return ok([{ newname: "Antigo", timechanged: "3 Dec, 2026 @ 10:12pm" }]);
      },
    });
    const res = await handle(request({}));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(urls.filter((u) => u.includes("GetPlayerSummaries"))).toHaveLength(1);
    expect(urls.some((u) => u.includes("opendota"))).toBe(false);
    expect(urls.find((u) => u.includes("GetPlayerSummaries"))).toContain(
      `${steam64(14891004)},${steam64(100)}`,
    );
    expect(body.players[0]).toMatchObject({
      playerId: "p1",
      accountId: 14891004,
      current: "Nome Steam",
      currentSource: "steam_api",
      stale: false,
      error: null,
      syncedAt: NOW.toISOString(),
    });
    expect(calls.replaceCurrent).toContainEqual(["p1", "Nome Steam"]);
    expect(calls.upsertHistory[0][1]).toEqual([{ alias: "Antigo", seenAt: "2026-12-03T22:12:00.000Z" }]);
    expect(calls.markSynced).toHaveLength(2);
  });

  it("sem STEAM_API_KEY usa o OpenDota", async () => {
    const { handle, calls, urls } = setup({ route: odRoute(() => ok([])) });
    const body = await (await handle(request({ accountIds: [14891004] }))).json();
    expect(urls.some((u) => u.includes("GetPlayerSummaries"))).toBe(false);
    expect(urls).toContain("https://api.opendota.com/api/players/14891004");
    expect(urls).toContain("https://steamcommunity.com/profiles/76561197975156732/ajaxaliases");
    expect(body.players[0]).toMatchObject({ current: "Fulano", currentSource: "opendota", stale: false });
    expect(calls.replaceCurrent).toEqual([["p1", "Fulano"]]);
  });

  it("histórico [] é válido: sem aliases, marca como sincronizado", async () => {
    const { handle, calls } = setup({ route: odRoute(() => ok([])) });
    const body = await (await handle(request({}))).json();
    expect(calls.upsertHistory).toHaveLength(0);
    expect(calls.markSynced).toHaveLength(1);
    expect(body.players[0].stale).toBe(false);
  });

  it("histórico em HTML: mantém o guardado, stale e steam_unavailable", async () => {
    const { handle, calls } = setup({ route: odRoute(() => new Response("<html>perfil privado</html>", { status: 200 })) });
    const body = await (await handle(request({}))).json();
    expect(body.players[0]).toMatchObject({ stale: true, error: "steam_unavailable", historyCount: 3 });
    expect(calls.upsertHistory).toHaveLength(0);
    expect(calls.markSynced).toHaveLength(0);
  });

  it("histórico com status de erro também fica stale", async () => {
    const { handle } = setup({ route: odRoute(() => new Response("x", { status: 429 })) });
    const body = await (await handle(request({}))).json();
    expect(body.players[0]).toMatchObject({ stale: true, error: "steam_unavailable" });
  });

  it("corta nomes em 64 caracteres, ignora vazios e usa agora quando a data não é entendida", async () => {
    const long = "é".repeat(80);
    const { handle, calls } = setup({
      route: odRoute(() =>
        ok([
          { newname: long, timechanged: "sei lá" },
          { newname: "   ", timechanged: "3 Dec, 2026 @ 10:12pm" },
        ]),
      ),
    });
    await handle(request({}));
    const entries = calls.upsertHistory[0][1];
    expect(entries).toHaveLength(1);
    expect(Array.from(entries[0].alias)).toHaveLength(64);
    expect(entries[0].seenAt).toBe(NOW.toISOString());
  });

  it("pula quem sincronizou há menos de 6 h, a não ser com force", async () => {
    const recent: PlayerRow = { ...P1, aliases_synced_at: new Date(NOW.getTime() - 5 * 3600_000).toISOString() };
    const a = setup({ players: [recent], route: odRoute(() => ok([])) });
    const skipped = await (await a.handle(request({}))).json();
    expect(a.urls).toHaveLength(0);
    expect(skipped.players[0]).toMatchObject({ stale: false, error: null, current: "Guardado", historyCount: 3 });

    const b = setup({ players: [recent], route: odRoute(() => ok([])) });
    await b.handle(request({ force: true }));
    expect(b.urls.length).toBeGreaterThan(0);
    expect(b.calls.markSynced).toHaveLength(1);

    const old: PlayerRow = { ...P1, aliases_synced_at: new Date(NOW.getTime() - 7 * 3600_000).toISOString() };
    const c = setup({ players: [old], route: odRoute(() => ok([])) });
    await c.handle(request({}));
    expect(c.calls.markSynced).toHaveLength(1);
  });

  it("ID não cadastrado dá 400", async () => {
    const { handle, urls } = setup({ route: odRoute(() => ok([])) });
    const res = await handle(request({ accountIds: [14891004, 999] }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("unregistered_account");
    expect(body.message).toContain("999");
    expect(urls).toHaveLength(0);
  });

  it("valida o corpo", async () => {
    const { handle } = setup({ route: odRoute(() => ok([])) });
    for (const bad of [
      { accountIds: [0] },
      { accountIds: [1.5] },
      { accountIds: ["1"] },
      { accountIds: Array.from({ length: 51 }, (_, i) => i + 1) },
      { accountIds: 5 },
      { force: "sim" },
    ]) {
      const res = await handle(request(bad));
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("bad_input");
    }
  });

  it("401 sem token ou sessão inválida, 403 se não é organizador", async () => {
    const route = odRoute(() => ok([]));
    expect((await setup({ route }).handle(request({}, { auth: false }))).status).toBe(401);
    expect((await setup({ route, admin: admin({ user: false }) }).handle(request({}))).status).toBe(401);
    expect((await setup({ route, admin: admin({ isAdmin: false }) }).handle(request({}))).status).toBe(403);
  });

  it("OPTIONS responde o preflight e outros métodos dão 405", async () => {
    const { handle } = setup({ route: odRoute(() => ok([])) });
    const pre = await handle(request(null, { method: "OPTIONS" }));
    expect(pre.status).toBe(204);
    expect(pre.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    expect((await handle(request(null, { method: "GET" }))).status).toBe(405);
  });

  it("timeout: pedido pendurado vira stale sem erro cru", async () => {
    vi.useFakeTimers();
    const hang: Route = (url) => {
      if (url.includes("opendota")) return ok({ profile: { personaname: "Fulano" } });
      return new Promise<Response>(() => {}); // nunca responde
    };
    const f = fakeFetch(hang);
    const withSignal = (async (input: string, init?: RequestInit) => {
      return new Promise<Response>((resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
        Promise.resolve(f.fn(input, init)).then(resolve, reject);
      });
    }) as unknown as typeof fetch;
    const { db, calls } = makeDb([P1]);
    const handle = createHandler({ env: {}, admin: admin(), db, fetch: withSignal, now: () => NOW });
    const pending = handle(request({}));
    await vi.advanceTimersByTimeAsync(6100);
    const res = await pending;
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.players[0]).toMatchObject({ stale: true, error: "steam_unavailable", current: "Fulano" });
    expect(calls.markSynced).toHaveLength(0);
  });
});
