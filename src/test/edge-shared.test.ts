// @vitest-environment node
import { describe, expect, it } from "vitest";
import { corsHeaders, DEFAULT_ALLOWED_ORIGINS, parseAllowedOrigins, preflight } from "../../supabase/functions/_shared/cors";
import { requireOrganizer, type AdminLike } from "../../supabase/functions/_shared/auth";
import { error, json } from "../../supabase/functions/_shared/http";
import { ScoreboardSchema } from "../../supabase/functions/_shared/scoreboard-schema";

describe("cors", () => {
  const allowed = parseAllowedOrigins("https://a.example.com, https://*.pages.dev");
  it("usa o padrão sem env", () => {
    expect(parseAllowedOrigins(undefined)).toEqual(DEFAULT_ALLOWED_ORIGINS);
    expect(parseAllowedOrigins("  ")).toEqual(DEFAULT_ALLOWED_ORIGINS);
  });
  it("aceita origem exata e wildcard", () => {
    expect(corsHeaders("https://a.example.com", allowed)["Access-Control-Allow-Origin"]).toBe("https://a.example.com");
    expect(corsHeaders("https://x5.pages.dev", allowed)["Access-Control-Allow-Origin"]).toBe("https://x5.pages.dev");
  });
  it("recusa origem fora da lista e wildcard enganoso", () => {
    expect(corsHeaders("https://evil.com", allowed)["Access-Control-Allow-Origin"]).toBeUndefined();
    expect(corsHeaders("https://pages.dev", allowed)["Access-Control-Allow-Origin"]).toBeUndefined();
    expect(corsHeaders("https://x.pages.dev.evil.com", allowed)["Access-Control-Allow-Origin"]).toBeUndefined();
    expect(corsHeaders(null, allowed)["Access-Control-Allow-Origin"]).toBeUndefined();
  });
  it("preflight", () => {
    const ok = preflight(new Request("https://f", { method: "OPTIONS", headers: { Origin: "https://a.example.com" } }), allowed);
    expect(ok.status).toBe(204);
    expect(ok.headers.get("Access-Control-Allow-Headers")).toContain("authorization");
    const bad = preflight(new Request("https://f", { method: "OPTIONS", headers: { Origin: "https://evil.com" } }), allowed);
    expect(bad.status).toBe(403);
  });
});

function fakeAdmin(opts: { user?: string | null; admin?: boolean }): AdminLike {
  return {
    auth: {
      getUser: async () =>
        opts.user
          ? { data: { user: { id: opts.user } }, error: null }
          : { data: { user: null }, error: { message: "bad" } },
    },
    rpc: async () => ({ data: opts.admin ?? false, error: null }),
  };
}
const withAuth = (h?: string) => new Request("https://f", { method: "POST", headers: h ? { Authorization: h } : {} });

describe("requireOrganizer", () => {
  it("401 sem header", async () => {
    const r = await requireOrganizer(withAuth(), fakeAdmin({ user: "u" }));
    expect(r).toBeInstanceOf(Response);
    expect((r as Response).status).toBe(401);
  });
  it("401 com token inválido", async () => {
    const r = await requireOrganizer(withAuth("Bearer x"), fakeAdmin({ user: null }));
    expect((r as Response).status).toBe(401);
  });
  it("403 se não é organizador", async () => {
    const r = await requireOrganizer(withAuth("Bearer x"), fakeAdmin({ user: "u", admin: false }));
    expect((r as Response).status).toBe(403);
  });
  it("devolve o id do organizador", async () => {
    expect(await requireOrganizer(withAuth("Bearer x"), fakeAdmin({ user: "u1", admin: true }))).toBe("u1");
  });
});

describe("http", () => {
  it("error tem {error, message}", async () => {
    const r = error(400, "bad_input", "Ruim.", { "X-A": "1" });
    expect(r.status).toBe(400);
    expect(r.headers.get("X-A")).toBe("1");
    expect(await r.json()).toEqual({ error: "bad_input", message: "Ruim." });
    expect(json(200, { a: 1 }).headers.get("Content-Type")).toContain("application/json");
  });
});

describe("ScoreboardSchema", () => {
  const player = {
    team: "radiant", position: 1, name: "Fulano", nameTruncated: false, nameConfidence: "high",
    hero: "Axe", level: 20, kills: 5, deaths: 2, assists: 7, netWorth: 15000, lastHits: 200,
    denies: 10, gpm: 500, xpm: 600, heroDamage: 20000, towerDamage: null, healing: null, uncertain: [],
  };
  const sample = {
    matchId: "123", durationSec: 2400, radiantScore: 30, direScore: 20, winner: "radiant",
    headerUncertain: [], notes: null, players: [player],
  };
  it("aceita amostra válida", () => {
    expect(ScoreboardSchema.safeParse(sample).success).toBe(true);
  });
  it("rejeita time inválido e mais de 10 jogadores", () => {
    expect(ScoreboardSchema.safeParse({ ...sample, players: [{ ...player, team: "x" }] }).success).toBe(false);
    expect(ScoreboardSchema.safeParse({ ...sample, players: Array(11).fill(player) }).success).toBe(false);
    expect(ScoreboardSchema.safeParse({ ...sample, durationSec: 1.5 }).success).toBe(false);
  });
});
