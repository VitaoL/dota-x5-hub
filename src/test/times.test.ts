import { describe, expect, it } from "vitest";
import { balanceTeams, forca, leagueAvgKda, teamsWhatsAppText } from "@/lib/times";

const mk = (ratings: number[]) => ratings.map((f, i) => ({ id: `p${i}`, nickname: `Jogador${i}`, forca: f }));

/** Conferência ingênua: menor diferença possível por recursão (incluir/excluir cada jogador). */
function naiveBest(ratings: number[]): number {
  const half = ratings.length / 2;
  const total = ratings.reduce((a, b) => a + b, 0);
  let best = Infinity;
  const go = (i: number, picked: number, sum: number) => {
    if (picked === half) {
      best = Math.min(best, Math.abs(total - 2 * sum));
      return;
    }
    if (i === ratings.length || ratings.length - i < half - picked) return;
    go(i + 1, picked + 1, sum + ratings[i]);
    go(i + 1, picked, sum);
  };
  go(0, 0, 0);
  return best;
}

describe("forca", () => {
  it("quem não jogou vale 50", () => {
    expect(forca({ games: 0, wins: 0, kda: 0 }, 2.5)).toBe(50);
    expect(forca({ games: 0, wins: 0, kda: 0 }, 4.1)).toBe(50);
  });

  it("fica entre 0 e 100 e cresce com vitórias e KDA", () => {
    const fraco = forca({ games: 10, wins: 0, kda: 0.2 }, 2.5);
    const forte = forca({ games: 10, wins: 10, kda: 9, }, 2.5);
    expect(fraco).toBeGreaterThanOrEqual(0);
    expect(forte).toBeLessThanOrEqual(100);
    expect(forte).toBeGreaterThan(fraco);
  });

  it("média da liga ignora quem não jogou", () => {
    expect(leagueAvgKda([])).toBe(2.5);
    expect(leagueAvgKda([{ games: 0, kda: 0 }, { games: 3, kda: 4 }, { games: 2, kda: 2 }])).toBe(3);
  });
});

describe("balanceTeams", () => {
  const cases = [
    [80, 70, 65, 60, 55, 50, 50, 45, 30, 20],
    [91, 12, 55, 54, 73, 31, 48, 66, 50, 62],
    [90, 40, 55, 60, 35, 52],
    [70, 30, 51, 49],
  ];

  it("acha o ótimo igual à conferência ingênua", () => {
    for (const ratings of cases) {
      const r = balanceTeams(mk(ratings), 7);
      expect(naiveBest(ratings)).toBeLessThanOrEqual(r.diff);
      expect(r.diff).toBeLessThanOrEqual(naiveBest(ratings) + 2);
      // o primeiro candidato do sorteio é sempre o ótimo: alguma semente cai nele
      const diffs = Array.from({ length: 40 }, (_, s) => balanceTeams(mk(ratings), s).diff);
      expect(Math.min(...diffs)).toBe(naiveBest(ratings));
    }
  });

  it("times disjuntos de n/2 que cobrem todo mundo", () => {
    for (const ratings of cases) {
      const players = mk(ratings);
      const r = balanceTeams(players, 3);
      expect(r.radiant).toHaveLength(players.length / 2);
      expect(r.dire).toHaveLength(players.length / 2);
      const ids = [...r.radiant, ...r.dire].map((p) => p.id).sort();
      expect(ids).toEqual(players.map((p) => p.id).sort());
      expect(r.candidates).toBeGreaterThan(0);
      expect(r.candidates).toBeLessThanOrEqual(12);
    }
  });

  it("mesma semente, mesmo resultado", () => {
    const a = balanceTeams(mk(cases[0]), 42);
    const b = balanceTeams(mk(cases[0]), 42);
    expect(a).toEqual(b);
  });

  it("notas iguais dão diferença 0", () => {
    expect(balanceTeams(mk(Array(10).fill(50)), 1).diff).toBe(0);
    expect(balanceTeams(mk(Array(4).fill(63)), 9).diff).toBe(0);
  });

  it("re-sortear (seed+1 excluindo a divisão atual) troca a divisão quando dá", () => {
    const players = mk(Array(10).fill(50));
    let seed = 5;
    let current = balanceTeams(players, seed);
    const seen = new Set([current.key]);
    for (let i = 0; i < 5; i++) {
      seed += 1;
      const next = balanceTeams(players, seed, [current.key]);
      expect(next.key).not.toBe(current.key);
      seen.add(next.key);
      current = next;
    }
    expect(seen.size).toBeGreaterThan(1);
  });

  it("rejeita quantidade ímpar ou fora de 4 a 10", () => {
    expect(() => balanceTeams(mk([50, 50, 50]), 1)).toThrow();
    expect(() => balanceTeams(mk(Array(12).fill(50)), 1)).toThrow();
    expect(() => balanceTeams(mk(Array(5).fill(50)), 1)).toThrow();
  });
});

describe("teamsWhatsAppText", () => {
  it("monta o texto com os dois times, totais e diferença", () => {
    const players = [
      { id: "a", nickname: "Ana", forca: 60 },
      { id: "b", nickname: "Beto", forca: 55 },
      { id: "c", nickname: "Caio", forca: 50 },
      { id: "d", nickname: "Duda", forca: 52 },
    ];
    const r = balanceTeams(players, 1);
    expect(teamsWhatsAppText(r, "Season 1")).toMatchInlineSnapshot(`
      "X5 da Galera - Season 1
      Times de hoje:

      RADIANT (Força 107)
      - Beto (55)
      - Duda (52)

      DIRE (Força 110)
      - Ana (60)
      - Caio (50)

      Diferença de Força: 3."
    `);
  });
});
