import { describe, expect, it } from "vitest";
import { SCENARIO_MATCHES, SCENARIO_PLAYERS, SCENARIO_STATS } from "@/data/scenario";
import { formatDuration, formatRankTier } from "@/lib/opendota";
import {
  balanceLobbyTeams,
  buildStandings,
  calculateKda,
  computeHeadToHead,
  sortStandings,
} from "@/lib/ranking";

describe("Dota X5 Hub — Ranking, OpenDota & Friend Synergy", () => {
  it("calculates KDA flooring deaths at 1", () => {
    expect(calculateKda(10, 0, 5)).toBe(15);
    expect(calculateKda(16, 3, 19)).toBeCloseTo(11.67, 2);
  });

  it("builds standings and sorts by KDA accurately", () => {
    const standings = buildStandings(SCENARIO_PLAYERS, SCENARIO_MATCHES, SCENARIO_STATS);
    const byKda = sortStandings(standings, "kda");
    expect(byKda).toHaveLength(10);
    expect(byKda[0].kda).toBeGreaterThanOrEqual(byKda[1].kda);
    expect(byKda[0].heroesPlayed.length).toBeGreaterThan(0);
  });

  it("computes friend synergy (same team) and rivalry (opposite team)", () => {
    const h2h = computeHeadToHead("p-victor", "p-bruneca", SCENARIO_MATCHES, SCENARIO_STATS);
    expect(h2h.togetherGames).toBe(2);
    expect(h2h.togetherWins).toBe(2);
    expect(h2h.togetherWinrate).toBe(100);
    expect(h2h.versusGames).toBe(1);
    expect(h2h.bWinsVersusA).toBe(1);
  });

  it("balances 10 players into 5v5 teams with close power totals", () => {
    const standings = buildStandings(SCENARIO_PLAYERS, SCENARIO_MATCHES, SCENARIO_STATS);
    const balanced = balanceLobbyTeams(standings, "balanced");
    expect(balanced.radiant).toHaveLength(5);
    expect(balanced.dire).toHaveLength(5);
    expect(Math.abs(balanced.radiantWinProb - 50)).toBeLessThan(8);
  });

  it("formats OpenDota rank tiers and durations cleanly", () => {
    expect(formatRankTier(72)).toBe("Divino 2");
    expect(formatRankTier(80)).toBe("Imortal");
    expect(formatDuration(2658)).toBe("44:18");
  });
});
