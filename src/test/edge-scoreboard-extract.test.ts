// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  createHandler,
  zodToJsonSchema,
  type Deps,
  type ExtractResult,
} from "../../supabase/functions/scoreboard-extract/handler";
import { ScoreboardSchema } from "../../supabase/functions/_shared/scoreboard-schema";
import type { AdminLike } from "../../supabase/functions/_shared/auth";

const ORIGIN = "http://localhost:5173";
const SECRET_DATA = Buffer.from("segredo-da-imagem-xyz").toString("base64");

function fakeAdmin(opts: { user?: string | null; admin?: boolean } = { user: "u1", admin: true }): AdminLike {
  return {
    auth: {
      getUser: async () =>
        opts.user
          ? { data: { user: { id: opts.user } }, error: null }
          : { data: { user: null }, error: { message: "bad" } },
    },
    rpc: async () => ({ data: opts.admin === true, error: null }),
  };
}

const player = (team: "radiant" | "dire", position: number) => ({
  team,
  position,
  name: "Jogador 水",
  nameTruncated: false,
  nameConfidence: "high" as const,
  hero: "Axe",
  level: 20,
  kills: 5,
  deaths: 2,
  assists: 9,
  netWorth: 12300,
  lastHits: 100,
  denies: 5,
  gpm: 500,
  xpm: 600,
  heroDamage: 20000,
  towerDamage: 1000,
  healing: null,
  uncertain: [],
});

const scoreboard = (players: unknown[] = [player("radiant", 1), player("dire", 1)]) => ({
  matchId: "123456",
  durationSec: 2400,
  radiantScore: 30,
  direScore: 20,
  winner: "radiant",
  headerUncertain: [],
  notes: null,
  players,
});

const okResult = (sb: unknown = scoreboard()): ExtractResult => ({
  kind: "ok",
  scoreboard: sb,
  usage: { inputTokens: 1500, outputTokens: 800 },
});

function setup(over: { extract?: Deps["extract"]; env?: Record<string, string>; admin?: AdminLike } = {}) {
  const extract = vi.fn(over.extract ?? (async () => okResult()));
  const env: Record<string, string> = { ANTHROPIC_API_KEY: "k", ...over.env };
  const handler = createHandler({
    env: (n) => env[n],
    admin: over.admin ?? fakeAdmin(),
    extract,
  });
  return { handler, extract };
}

function post(body: unknown, headers: Record<string, string> = {}, raw = false) {
  return new Request("https://f/scoreboard-extract", {
    method: "POST",
    headers: { Origin: ORIGIN, Authorization: "Bearer t", "Content-Type": "application/json", ...headers },
    body: raw ? (body as string) : JSON.stringify(body),
  });
}
const img = (data = SECRET_DATA, mediaType = "image/png") => ({ mediaType, data });

describe("scoreboard-extract handler", () => {
  it("OPTIONS: origem permitida 204, negada 403", async () => {
    const { handler } = setup();
    const ok = await handler(new Request("https://f", { method: "OPTIONS", headers: { Origin: ORIGIN } }));
    expect(ok.status).toBe(204);
    const bad = await handler(new Request("https://f", { method: "OPTIONS", headers: { Origin: "https://evil.com" } }));
    expect(bad.status).toBe(403);
  });

  it("recusa métodos que não são POST, com CORS", async () => {
    const { handler } = setup();
    const res = await handler(new Request("https://f", { method: "GET", headers: { Origin: ORIGIN } }));
    expect(res.status).toBe(405);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
  });

  it("401 sem token e 403 sem ser organizador, sem chamar a IA", async () => {
    const a = setup({ admin: fakeAdmin({ user: null }) });
    expect((await a.handler(post({ images: [img()] }))).status).toBe(401);
    const b = setup({ admin: fakeAdmin({ user: "u2", admin: false }) });
    expect((await b.handler(post({ images: [img()] }))).status).toBe(403);
    const c = setup();
    expect((await c.handler(post({ images: [img()] }, { Authorization: "" }))).status).toBe(401);
    expect(a.extract).not.toHaveBeenCalled();
    expect(b.extract).not.toHaveBeenCalled();
    expect(c.extract).not.toHaveBeenCalled();
  });

  it("400 para corpo inválido", async () => {
    const { handler, extract } = setup();
    const cases: unknown[] = [
      { images: [] },
      { images: [img(), img(), img(), img()] },
      { images: [img(SECRET_DATA, "image/gif")] },
      { images: [{ mediaType: "image/png", data: "não é base64!" }] },
      { images: "x" },
      {},
    ];
    for (const body of cases) {
      const res = await handler(post(body));
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe("bad_input");
    }
    const notJson = await handler(post("{oops", {}, true));
    expect(notJson.status).toBe(400);
    expect(extract).not.toHaveBeenCalled();
  });

  it("413 para imagem acima de 3,5 MB e para corpo acima de 12 MB", async () => {
    const { handler, extract } = setup();
    const big = "A".repeat(4_800_000); // ~3,6 MB decodificados
    const res = await handler(post({ images: [img(big)] }));
    expect(res.status).toBe(413);
    expect((await res.json()).error).toBe("too_large");
    const huge = await handler(post({ images: [img()] }, { "Content-Length": "13000000" }));
    expect(huge.status).toBe(413);
    expect(extract).not.toHaveBeenCalled();
  });

  it("500 missing_secret sem ANTHROPIC_API_KEY, antes de chamar a IA", async () => {
    const { handler, extract } = setup({ env: { ANTHROPIC_API_KEY: "" } });
    const res = await handler(post({ images: [img()] }));
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBe("missing_secret");
    expect(extract).not.toHaveBeenCalled();
  });

  it("recusa da IA vira 502 refusal", async () => {
    const { handler } = setup({ extract: async () => ({ kind: "refusal", category: "cyber" }) });
    const res = await handler(post({ images: [img()] }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe("refusal");
  });

  it("falha da IA vira 502 upstream", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { handler } = setup({ extract: async () => { throw new Error("boom"); } });
    const res = await handler(post({ images: [img()] }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe("upstream");
  });

  it("saída fora do schema vira 502 bad_output", async () => {
    const bad = { ...scoreboard(), winner: "ninguém" };
    const { handler } = setup({ extract: async () => okResult(bad) });
    const res = await handler(post({ images: [img()] }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe("bad_output");
    const nul = setup({ extract: async () => okResult(null) });
    expect((await nul.handler(post({ images: [img()] }))).status).toBe(502);
  });

  it("zero jogadores vira 422 not_scoreboard", async () => {
    const { handler } = setup({ extract: async () => okResult(scoreboard([])) });
    const res = await handler(post({ images: [img()] }));
    expect(res.status).toBe(422);
    expect((await res.json()).error).toBe("not_scoreboard");
  });

  it("sucesso 200 com extração, modelo e uso", async () => {
    const { handler, extract } = setup();
    const res = await handler(post({ images: [img(), img(SECRET_DATA, "image/jpeg")] }));
    expect(res.status).toBe(200);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(ORIGIN);
    const body = await res.json();
    expect(body.model).toBe("claude-opus-5-5");
    expect(body.usage).toEqual({ inputTokens: 1500, outputTokens: 800 });
    expect(body.extraction.players).toHaveLength(2);
    expect(body.extraction.players[0].healing).toBeNull();
    expect(extract).toHaveBeenCalledWith(
      [{ mediaType: "image/png", data: SECRET_DATA }, { mediaType: "image/jpeg", data: SECRET_DATA }],
      "claude-opus-5-5",
    );
  });

  it("SCOREBOARD_MODEL sobrescreve o modelo", async () => {
    const { handler, extract } = setup({ env: { SCOREBOARD_MODEL: "claude-outro" } });
    const res = await handler(post({ images: [img()] }));
    expect((await res.json()).model).toBe("claude-outro");
    expect(extract.mock.calls[0][1]).toBe("claude-outro");
  });

  it("não devolve os dados da imagem em nenhuma resposta de erro", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const variants: Deps["extract"][] = [
      async () => ({ kind: "refusal", category: null }),
      async () => { throw new Error(SECRET_DATA); },
      async () => okResult({ nope: SECRET_DATA }),
      async () => okResult(scoreboard([])),
    ];
    for (const extract of variants) {
      const { handler } = setup({ extract });
      const res = await handler(post({ images: [img()] }));
      expect(res.ok).toBe(false);
      expect(await res.text()).not.toContain(SECRET_DATA);
    }
    const { handler } = setup();
    const res = await handler(post({ images: [img(SECRET_DATA, "image/gif")] }));
    expect(await res.text()).not.toContain(SECRET_DATA);
  });
});

describe("zodToJsonSchema", () => {
  it("descreve o ScoreboardSchema sem campos opcionais", () => {
    const s = zodToJsonSchema(ScoreboardSchema) as any;
    expect(s.type).toBe("object");
    expect(s.additionalProperties).toBe(false);
    expect(s.required).toEqual(Object.keys(s.properties));
    expect(s.properties.winner).toEqual({ anyOf: [{ type: "string", enum: ["radiant", "dire"] }, { type: "null" }] });
    const p = s.properties.players.items;
    expect(p.properties.kills).toEqual({ anyOf: [{ type: "integer" }, { type: "null" }] });
    expect(p.properties.position).toEqual({ type: "integer" });
    expect(p.properties.uncertain).toEqual({ type: "array", items: { type: "string" } });
    expect(p.properties.nameTruncated).toEqual({ type: "boolean" });
    expect(p.required).toHaveLength(Object.keys(p.properties).length);
  });
});
