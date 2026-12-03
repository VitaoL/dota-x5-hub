import { describe, expect, it } from "vitest";
import { recentForm } from "@/lib/ranking";
import type { Match, MatchStat } from "@/lib/store";

const match = (n: number, winner: "radiant" | "dire"): Match => ({
  id: `m${n}`,
  externalMatchId: String(n),
  title: `m${n}`,
  playedAt: `2026-05-${String(n).padStart(2, "0")}`,
  durationSec: 1800,
  winner,
  radiantScore: 0,
  direScore: 0,
  createdAt: `2026-05-${String(n).padStart(2, "0")}T12:00:00Z`,
});
const stat = (n: number, playerId: string, team: "radiant" | "dire"): MatchStat => ({
  matchId: `m${n}`, playerId, team, heroId: 1, heroName: "Anti-Mage",
  kills: 0, deaths: 0, assists: 0, gpm: 0, xpm: 0, heroDamage: 0, towerDamage: 0, netWorth: 0,
});

describe("recentForm", () => {
  it("sem partidas: vazio e sem sequência", () => {
    expect(recentForm("a", [], [])).toEqual({ results: [], streak: null });
  });

  it("devolve os últimos n do mais antigo para o mais novo e conta a sequência", () => {
    const matches = [match(1, "dire"), match(2, "radiant"), match(3, "radiant"), match(4, "radiant"), match(5, "radiant")];
    const stats = matches.map((_m, i) => stat(i + 1, "a", "radiant"));
    const f = recentForm("a", matches, stats, 3);
    expect(f.results).toEqual([true, true, true]);
    expect(f.streak).toEqual({ kind: "win", count: 4 });
    expect(recentForm("a", matches, stats).results).toEqual([false, true, true, true, true]);
  });

  it("sequência de derrotas e ordem independente da ordem dos arrays", () => {
    const matches = [match(3, "dire"), match(1, "radiant"), match(2, "dire")];
    const stats = [stat(3, "a", "radiant"), stat(1, "a", "radiant"), stat(2, "a", "radiant")];
    const f = recentForm("a", matches, stats);
    expect(f.results).toEqual([true, false, false]);
    expect(f.streak).toEqual({ kind: "loss", count: 2 });
  });

  it("ignora outros jogadores e estatísticas de partidas inexistentes", () => {
    const matches = [match(1, "radiant")];
    const stats = [stat(1, "b", "radiant"), stat(9, "a", "radiant")];
    expect(recentForm("a", matches, stats)).toEqual({ results: [], streak: null });
  });
});
