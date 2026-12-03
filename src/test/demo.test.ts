import { describe, expect, it } from "vitest";
import { buildDemoData } from "@/lib/demo";
import { buildMatchReport } from "@/lib/partida";
import { recentForm } from "@/lib/ranking";
import { localStore } from "@/lib/store";

const NOW = Date.UTC(2026, 5, 15, 15, 0, 0);
const data = buildDemoData(NOW);
const rowsOf = (matchId: string) => data.stats.filter((s) => s.matchId === matchId);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("buildDemoData", () => {
  it("tem 16 jogadores, 10 partidas e Purganja nunca joga", () => {
    expect(data.players).toHaveLength(16);
    expect(data.matches).toHaveLength(10);
    const purganja = data.players.find((p) => p.nickname === "Purganja")!;
    expect(data.stats.some((s) => s.playerId === purganja.id)).toBe(false);
    expect(data.players[0]).toMatchObject({ id: "demo-p-01", nickname: "Aquino", dotaAccountId: 14891004 });
    expect(data.matches[0].id).toBe("demo-m-01");
    expect(data.matches[0].externalMatchId).toBe("9900000001");
  });

  it("cada partida tem 5+5 jogadores e heróis distintos", () => {
    for (const m of data.matches) {
      const rows = rowsOf(m.id);
      expect(rows).toHaveLength(10);
      expect(new Set(rows.map((r) => r.playerId)).size).toBe(10);
      expect(new Set(rows.map((r) => r.heroId)).size).toBe(10);
      expect(rows.filter((r) => r.team === "radiant")).toHaveLength(5);
    }
  });

  it("placar, mortes e patrimônio fazem sentido", () => {
    for (const m of data.matches) {
      const rows = rowsOf(m.id);
      const team = (t: "radiant" | "dire") => rows.filter((r) => r.team === t);
      expect(sum(team("radiant").map((r) => r.kills))).toBe(m.radiantScore);
      expect(sum(team("dire").map((r) => r.kills))).toBe(m.direScore);
      const rd = sum(team("radiant").map((r) => r.deaths));
      const dd = sum(team("dire").map((r) => r.deaths));
      expect(rd).toBeGreaterThanOrEqual(m.direScore);
      expect(rd).toBeLessThanOrEqual(m.direScore + 2);
      expect(dd).toBeGreaterThanOrEqual(m.radiantScore);
      expect(dd).toBeLessThanOrEqual(m.radiantScore + 2);
      for (const r of rows) {
        const base = (r.gpm * m.durationSec) / 60;
        expect(r.netWorth).toBeGreaterThanOrEqual(0.8 * base);
        expect(r.netWorth).toBeLessThanOrEqual(1.25 * base);
      }
    }
  });

  it("as datas cobrem as últimas semanas, sem repetir partida", () => {
    const days = data.matches.map((m) => m.playedAt).sort();
    expect(days[0] < days[9]).toBe(true);
    expect(new Set(data.matches.map((m) => m.externalMatchId)).size).toBe(10);
  });

  it("tem goleada, jogo apertado, feeder, árvore e todos os prêmios", () => {
    const diffs = data.matches.map((m) => Math.abs(m.radiantScore - m.direScore));
    expect(diffs.some((d) => d >= 20)).toBe(true);
    expect(diffs.some((d) => d <= 3)).toBe(true);
    expect(data.stats.some((s) => s.deaths >= 12)).toBe(true);
    const keys = new Set(data.matches.flatMap((m) => buildMatchReport(m, data.stats).awards.map((a) => a.key)));
    for (const k of ["mvp", "feeder", "arvore", "garcom", "farm", "torre", "turista"]) expect(keys.has(k as never)).toBe(true);
  });

  it("os dois lados vencem pelo menos 3 vezes e alguém tem 4+ vitórias seguidas", () => {
    expect(data.matches.filter((m) => m.winner === "radiant").length).toBeGreaterThanOrEqual(3);
    expect(data.matches.filter((m) => m.winner === "dire").length).toBeGreaterThanOrEqual(3);
    const best = Math.max(
      ...data.players.map((p) => {
        const f = recentForm(p.id, data.matches, data.stats);
        return f.streak?.kind === "win" ? f.streak.count : 0;
      }),
    );
    expect(best).toBeGreaterThanOrEqual(4);
  });

  it("é determinístico para o mesmo nowMs", () => {
    expect(buildDemoData(NOW)).toEqual(data);
    expect(buildDemoData(NOW + 86_400_000).matches[9].playedAt).not.toBe(data.matches[9].playedAt);
  });
});

describe("localStore em modo demo", () => {
  it("usa chave e semente próprias, sem tocar nos dados locais", async () => {
    const mem = new Map<string, string>();
    const storage = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
    } as unknown as Storage;
    const s = localStore(storage, { key: "x5-hub:demo:v1", seed: () => data, mode: "demo" });
    expect(s.mode).toBe("demo");
    expect((await s.load()).matches).toHaveLength(10);
    expect([...mem.keys()]).toEqual(["x5-hub:demo:v1"]);
  });
});
