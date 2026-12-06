import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

const okJson = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;

describe("fetchMatch: data em Brasília", () => {
  const rawMatch = (start: number) => ({
    match_id: 123456789,
    start_time: start,
    duration: 1800,
    radiant_win: true,
    players: [{ account_id: 1, player_slot: 0, hero_id: 1, kills: 1, deaths: 1, assists: 1 }],
  });

  it("partida às 22:30 de Brasília fica no mesmo dia (não vira o dia seguinte em UTC)", async () => {
    // 2026-12-02 22:30 BRT = 2026-12-03 01:30 UTC
    const start = Date.UTC(2026, 11, 3, 1, 30) / 1000;
    vi.stubGlobal("fetch", vi.fn(async () => okJson(rawMatch(start))));
    const { fetchMatch } = await import("@/lib/opendota");
    expect((await fetchMatch("123456789")).playedAt).toBe("2026-12-02");
  });

  it("partida de dia continua no dia certo", async () => {
    // 2026-12-02 15:00 BRT = 18:00 UTC
    const start = Date.UTC(2026, 11, 2, 18, 0) / 1000;
    vi.stubGlobal("fetch", vi.fn(async () => okJson(rawMatch(start))));
    const { fetchMatch } = await import("@/lib/opendota");
    expect((await fetchMatch("123456789")).playedAt).toBe("2026-12-02");
  });
});

describe("loadHeroes", () => {
  const raw = { "1": { id: 1, localized_name: "Anti-Mage", name: "npc_dota_hero_antimage", img: "/a.png?" } };

  it("tenta de novo depois de resposta não-OK, sem guardar a falha em cache", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 500, json: async () => ({}) } as Response)
      .mockResolvedValueOnce(okJson(raw));
    vi.stubGlobal("fetch", fetchMock);
    const { loadHeroes } = await import("@/lib/opendota");
    await expect(loadHeroes()).rejects.toThrow();
    const heroes = await loadHeroes();
    expect(heroes[1].name).toBe("Anti-Mage");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("tenta de novo depois de erro de rede e cacheia o sucesso", async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error("rede")).mockResolvedValue(okJson(raw));
    vi.stubGlobal("fetch", fetchMock);
    const { loadHeroes } = await import("@/lib/opendota");
    await expect(loadHeroes()).rejects.toThrow("rede");
    await loadHeroes();
    await loadHeroes();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
