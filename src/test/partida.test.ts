import { describe, expect, it } from "vitest";
import type { Match, MatchStat } from "@/lib/store";
import { buildMatchReport, pickMvp } from "@/lib/partida";

const M = (extra: Partial<Match> = {}): Match => ({
  id: "m1", externalMatchId: "1", title: "", playedAt: "2026-12-01", durationSec: 2400, winner: "radiant", radiantScore: 20, direScore: 20, createdAt: "", ...extra,
});
const S = (pid: string, team: "radiant" | "dire", k: number, d: number, a: number, extra: Partial<MatchStat> = {}): MatchStat => ({
  matchId: "m1", playerId: pid, team, heroId: 1, heroName: "", kills: k, deaths: d, assists: a, gpm: 0, xpm: 0, heroDamage: 0, towerDamage: 0, netWorth: 0, ...extra,
});

describe("participação nos abates", () => {
  it("com vínculos parciais usa o placar da partida como total do time", () => {
    // só 1 jogador cadastrado no radiant: 2 abates + 1 assistência de 20 abates do time = 15%
    const r = buildMatchReport(M(), [S("a", "radiant", 2, 1, 1)]);
    expect(r.teamKills).toEqual({ radiant: 20, dire: 20 });
    expect(r.rows[0].participation).toBe(15);
  });

  it("sem placar (0) cai para a soma dos abates salvos", () => {
    const r = buildMatchReport(M({ radiantScore: 0, direScore: 0 }), [S("a", "radiant", 2, 1, 1), S("b", "radiant", 3, 1, 0)]);
    expect(r.teamKills).toEqual({ radiant: 5, dire: 0 });
    expect(r.rows[0].participation).toBe(60);
  });

  it("limita a participação em 100%", () => {
    const r = buildMatchReport(M({ radiantScore: 3 }), [S("a", "radiant", 3, 0, 5)]);
    expect(r.rows[0].participation).toBe(100);
  });

  it("o portão do contador de árvores usa o placar da partida", () => {
    // soma das linhas = 2 (< 5), mas o time fez 20 abates: o contador de árvores vale
    const stats = [S("a", "radiant", 1, 1, 0), S("b", "radiant", 1, 1, 0)];
    expect(buildMatchReport(M(), stats).awards.some((a) => a.key === "arvore")).toBe(true);
    // placar baixo e sem briga: não vale
    expect(buildMatchReport(M({ radiantScore: 4 }), stats).awards.some((a) => a.key === "arvore")).toBe(false);
  });
});

describe("feeder", () => {
  it("empate em mortes vai para o menor KDA", () => {
    const stats = [S("bom", "dire", 10, 8, 10), S("ruim", "dire", 0, 8, 1), S("x", "radiant", 1, 1, 1)];
    const feeder = buildMatchReport(M(), stats).awards.find((a) => a.key === "feeder");
    expect(feeder?.playerId).toBe("ruim");
  });

  it("garçom empatado continua indo para o maior KDA", () => {
    const stats = [S("bom", "radiant", 10, 1, 7), S("ruim", "radiant", 0, 8, 7)];
    expect(buildMatchReport(M(), stats).awards.find((a) => a.key === "garcom")?.playerId).toBe("bom");
  });
});

describe("MVP", () => {
  it("empate de KDA é decidido pelo dano em herói", () => {
    const stats = [
      S("a", "radiant", 5, 1, 5, { heroDamage: 10000 }),
      S("b", "radiant", 10, 1, 0, { heroDamage: 30000 }),
      S("c", "dire", 20, 0, 20, { heroDamage: 90000 }),
    ];
    expect(pickMvp(M(), stats)?.playerId).toBe("b");
  });

  it("só considera o time vencedor e devolve undefined sem jogadores", () => {
    expect(pickMvp(M({ winner: "dire" }), [S("a", "radiant", 9, 0, 9)])).toBeUndefined();
  });

  it("usa KDA sem arredondar e concorda com o prêmio da página", () => {
    // 3.125 e 3.0 arredondam para 3.1 e 3.0; a definição única usa o valor real
    const stats = [
      S("a", "radiant", 10, 8, 14, { heroDamage: 1000 }), // 24/8 = 3.0
      S("b", "radiant", 13, 7, 8, { heroDamage: 99000 }), // 21/7 = 3.0
      S("c", "radiant", 25, 8, 0, { heroDamage: 5000 }), // 25/8 = 3.125
      S("d", "dire", 1, 9, 1),
    ];
    const award = buildMatchReport(M(), stats).awards.find((a) => a.key === "mvp");
    expect(award?.playerId).toBe("c");
    expect(pickMvp(M(), stats)?.playerId).toBe(award?.playerId);
  });
});
