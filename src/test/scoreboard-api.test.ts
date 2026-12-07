import { afterEach, describe, expect, it, vi } from "vitest";
import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from "@supabase/supabase-js";
import { decodedBytes, fitSize } from "@/lib/scoreboard/image";

const httpErr = (status: number, body?: unknown) =>
  new FunctionsHttpError(
    new Response(body === undefined ? "<html>" : JSON.stringify(body), { status }),
  );

async function load(opts: { mode?: string; supabase?: unknown } = {}) {
  vi.resetModules();
  vi.doMock("@/lib/supabase", () => ({ supabase: "supabase" in opts ? opts.supabase : {} }));
  vi.doMock("@/lib/store", () => ({
    store: { mode: opts.mode ?? "supabase" },
    fetchAllPages: async (page: (a: number, b: number) => Promise<{ data: unknown[] | null; error: unknown }>) => {
      const { data } = await page(0, 999);
      return data ?? [];
    },
  }));
  return import("@/lib/scoreboard/api");
}

afterEach(() => {
  vi.doUnmock("@/lib/supabase");
  vi.doUnmock("@/lib/store");
});

describe("printImportAvailable", () => {
  it("só no modo supabase com cliente", async () => {
    expect((await load()).printImportAvailable()).toBe(true);
    expect((await load({ mode: "local" })).printImportAvailable()).toBe(false);
    expect((await load({ mode: "demo" })).printImportAvailable()).toBe(false);
    expect((await load({ supabase: null })).printImportAvailable()).toBe(false);
  });
});

describe("mapeamento de erros", () => {
  const codes = [
    "unauthorized",
    "forbidden",
    "too_large",
    "not_scoreboard",
    "refusal",
    "bad_output",
    "upstream",
    "missing_secret",
    "bad_input",
  ];
  for (const code of codes) {
    it(`usa o código ${code} do corpo`, async () => {
      const { toImportError } = await load();
      const e = await toImportError(httpErr(400, { error: code, message: "msg do servidor" }));
      expect(e.name).toBe("ImportError");
      expect(e.code).toBe(code);
      expect(e.message).toBe("msg do servidor");
    });
  }

  it("sem mensagem no corpo usa o texto padrão em português", async () => {
    const { toImportError } = await load();
    const e = await toImportError(httpErr(403, { error: "forbidden" }));
    expect(e.code).toBe("forbidden");
    expect(e.message).toMatch(/organizador/);
  });

  it("404 vira função não instalada", async () => {
    const { toImportError } = await load();
    const e = await toImportError(httpErr(404));
    expect(e.code).toBe("not_deployed");
    expect(e.message).toBe("O servidor de importação ainda não foi instalado. Fala com o organizador.");
  });

  it("falha de rede e relay", async () => {
    const { toImportError } = await load();
    expect((await toImportError(new FunctionsFetchError(new TypeError("x")))).code).toBe("network");
    expect((await toImportError(new FunctionsRelayError(new Error("x")))).code).toBe("upstream");
  });

  it("extractScoreboard lança ImportError quando o invoke falha", async () => {
    const invoke = vi.fn(async () => ({ data: null, error: httpErr(422, { error: "not_scoreboard", message: "x" }) }));
    const api = await load({ supabase: { functions: { invoke } } });
    await expect(api.extractScoreboard([{ mediaType: "image/jpeg", data: "AA" }])).rejects.toMatchObject({
      code: "not_scoreboard",
    });
    expect(invoke).toHaveBeenCalledWith("scoreboard-extract", {
      body: { images: [{ mediaType: "image/jpeg", data: "AA" }] },
    });
  });

  it("extractScoreboard devolve os dados em caso de sucesso", async () => {
    const payload = { extraction: { players: [] }, model: "m", usage: { inputTokens: 1, outputTokens: 2 } };
    const invoke = vi.fn(async () => ({ data: payload, error: null }));
    const api = await load({ supabase: { functions: { invoke } } });
    expect(await api.extractScoreboard([])).toEqual(payload);
  });
});

describe("saveConfirmedAliases", () => {
  it("apara, limita a 64, ignora vazios e grava como confirmed", async () => {
    const upsert = vi.fn(async () => ({ error: null }));
    const from = vi.fn(() => ({ upsert }));
    const api = await load({ supabase: { from } });
    await api.saveConfirmedAliases([
      { playerId: "p1", alias: "  Fulano  " },
      { playerId: "p2", alias: "   " },
      { playerId: "p3", alias: "x".repeat(80) },
      { playerId: "p1", alias: "Fulano" },
    ]);
    expect(from).toHaveBeenCalledWith("player_aliases");
    const [rows, opts] = upsert.mock.calls[0] as unknown as [Record<string, string>[], unknown];
    expect(opts).toEqual({ onConflict: "player_id,source,alias" });
    expect(rows.map((r) => [r.player_id, r.alias.length, r.source])).toEqual([
      ["p1", 6, "confirmed"],
      ["p3", 64, "confirmed"],
    ]);
    expect(Number.isNaN(Date.parse(rows[0].seen_at))).toBe(false);
  });

  it("corta por pontos de código sem partir emoji", async () => {
    const upsert = vi.fn(async () => ({ error: null }));
    const api = await load({ supabase: { from: () => ({ upsert }) } });
    await api.saveConfirmedAliases([{ playerId: "p", alias: "😀".repeat(70) }]);
    const [rows] = upsert.mock.calls[0] as unknown as [Record<string, string>[]];
    expect(Array.from(rows[0].alias).length).toBe(64);
    expect(rows[0].alias).toBe("😀".repeat(64));
  });

  it("sem pares válidos não chama o banco", async () => {
    const from = vi.fn();
    const api = await load({ supabase: { from } });
    await api.saveConfirmedAliases([{ playerId: "p", alias: " " }]);
    expect(from).not.toHaveBeenCalled();
  });
});

describe("loadAliases", () => {
  it("mapeia snake_case para camelCase", async () => {
    const range = vi.fn(async () => ({
      data: [{ player_id: "p1", alias: "A", source: "steam_current", seen_at: "2026-01-01T00:00:00Z" }],
      error: null,
    }));
    const from = vi.fn(() => ({ select: () => ({ order: () => ({ range }) }) }));
    const api = await load({ supabase: { from } });
    expect(await api.loadAliases()).toEqual([
      { playerId: "p1", alias: "A", source: "steam_current", seenAt: "2026-01-01T00:00:00Z" },
    ]);
  });
});

describe("fitSize", () => {
  it("não amplia", () => {
    expect(fitSize(1920, 1080)).toEqual({ width: 1920, height: 1080 });
  });
  it("reduz o lado maior para 2576 mantendo a proporção", () => {
    expect(fitSize(5152, 2576)).toEqual({ width: 2576, height: 1288 });
    expect(fitSize(1000, 5000, 2500)).toEqual({ width: 500, height: 2500 });
  });
});

describe("decodedBytes", () => {
  it("converte o tamanho do base64 em bytes", () => {
    expect(decodedBytes("")).toBe(0);
    expect(decodedBytes("QUJD")).toBe(3);
    expect(decodedBytes("QUI=")).toBe(2);
    expect(decodedBytes("QQ==")).toBe(1);
  });
});
