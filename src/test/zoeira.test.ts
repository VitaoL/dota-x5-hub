import { describe, expect, it } from "vitest";
import { FRASES, sortear, TITULOS } from "@/lib/frases";
import type { RecentMatch } from "@/lib/opendota";
import { playerRelationships } from "@/lib/ranking";
import type { Match, MatchStat, Player } from "@/lib/store";
import { buildMatchReport } from "@/lib/partida";
import { buildZoeira } from "@/lib/zoeira";

/** Epoch (s) de uma data/hora no horário de Brasília (UTC-3). */
const brt = (iso: string) => Date.parse(`${iso}-03:00`) / 1000;
const NOW = Date.parse("2026-12-02T20:00:00-03:00");

let id = 1;
const m = (iso: string, won: boolean, deaths = 3): RecentMatch => ({
  matchId: id++,
  heroId: 1,
  kills: 5,
  deaths,
  assists: 5,
  won,
  durationSec: 2400,
  startedAt: brt(iso),
});

describe("zoeira", () => {
  it("acha o dia recorde e zoa quem jogou muito num dia útil", () => {
    // quinta-feira 26/11: 13 partidas, 6 vitórias
    const games = Array.from({ length: 13 }, (_, i) =>
      m(`2026-11-26T${String(9 + i).padStart(2, "0")}:00:00`, i < 6),
    );
    const z = buildZoeira([...games, m("2026-11-30T15:00:00", true)], 30, NOW);
    expect(z.busiest).toMatchObject({ label: "26/11", games: 13, wins: 6, losses: 7, weekday: 4 });
    const fato = "Jogou 13 partidas numa quinta (26/11) e perdeu 7. ";
    expect(z.roasts[0].startsWith(fato)).toBe(true);
    expect(FRASES.diaUtil).toContain(z.roasts[0].slice(fato.length));
    expect(z.games).toBe(14);
    expect(z.hours).toBe(9);
  });

  it("usa o horário de Brasília para dia e madrugada", () => {
    // 02h de Brasília = 05h UTC; tem que contar no mesmo dia em Brasília e como madrugada
    const z = buildZoeira(
      [m("2026-12-01T02:00:00", false), m("2026-12-01T03:00:00", false), m("2026-12-01T04:00:00", false)],
      30,
      NOW,
    );
    expect(z.busiest?.label).toBe("01/12");
    expect(z.lateNight).toBe(3);
    expect(z.roasts.some((r) => r.includes("entre 1h e 5h"))).toBe(true);
  });

  it("conta sequência de derrotas, jogos de hoje e gráfico de 14 dias", () => {
    const today = Array.from({ length: 5 }, (_, i) => m(`2026-12-02T1${i}:00:00`, false));
    const z = buildZoeira(today, 30, NOW);
    expect(z.today).toBe(5);
    expect(z.maxLossStreak).toBe(5);
    expect(z.chart).toHaveLength(14);
    expect(z.chart[13]).toMatchObject({ label: "02/12", games: 5 });
    expect(z.roasts.some((r) => r.startsWith("Hoje já foram 5 partidas. "))).toBe(true);
  });

  it("zoa quem sumiu", () => {
    const z = buildZoeira([], 30, NOW);
    expect(z.busiest).toBeNull();
    expect(z.roasts[0]).toMatch(/^Nenhuma partida em 30 dias\. /);
  });

  it("piada é estável no mesmo dia e muda entre jogadores", () => {
    const games = Array.from({ length: 10 }, (_, i) => m(`2026-11-26T1${i}:00:00`, true));
    const a1 = buildZoeira(games, 30, NOW, "111").roasts[0];
    const a2 = buildZoeira(games, 30, NOW, "111").roasts[0];
    expect(a1).toBe(a2);
    const varios = new Set(["1", "2", "3", "4", "5", "6", "7", "8"].map((s) => buildZoeira(games, 30, NOW, s).roasts[0]));
    expect(varios.size).toBeGreaterThan(1);
  });
});

describe("banco de frases", () => {
  it("tem 15 frases por categoria, sem repetir e sem números", () => {
    for (const [cat, lista] of Object.entries({ ...FRASES, titulos: TITULOS })) {
      expect(lista, cat).toHaveLength(15);
      expect(new Set(lista).size, cat).toBe(15);
      for (const f of lista) expect(f, `${cat}: ${f}`).not.toMatch(/\d/);
    }
  });

  it("sorteio é determinístico", () => {
    expect(sortear(["a", "b", "c"], "x")).toBe(sortear(["a", "b", "c"], "x"));
  });
});

describe("parça, freguês e pai no X5", () => {
  const P = (pid: string): Player => ({ id: pid, nickname: pid, dotaAccountId: null, photo: null, hero: null, description: null });
  const M = (mid: string, winner: "radiant" | "dire"): Match => ({
    id: mid, externalMatchId: mid, title: mid, playedAt: "2026-12-01", durationSec: 1, winner, radiantScore: 0, direScore: 0, createdAt: mid,
  });
  const S = (mid: string, pid: string, team: "radiant" | "dire"): MatchStat => ({
    matchId: mid, playerId: pid, team, heroId: 1, heroName: "", kills: 0, deaths: 0, assists: 0, gpm: 0, xpm: 0, heroDamage: 0, towerDamage: 0, netWorth: 0,
  });

  it("calcula a partir das partidas salvas", () => {
    const players = ["eu", "parca", "fregues", "pai"].map(P);
    const matches = [M("1", "radiant"), M("2", "radiant"), M("3", "dire")];
    const stats = [
      S("1", "eu", "radiant"), S("1", "parca", "radiant"), S("1", "fregues", "dire"),
      S("2", "eu", "radiant"), S("2", "parca", "radiant"), S("2", "fregues", "dire"),
      S("3", "eu", "radiant"), S("3", "pai", "dire"),
    ];
    const rel = playerRelationships("eu", players, matches, stats);
    expect(rel.bestBuddy).toMatchObject({ friend: { id: "parca" }, wins: 2 });
    expect(rel.fregues).toMatchObject({ friend: { id: "fregues" }, wins: 2, games: 2 });
    expect(rel.nemesis).toMatchObject({ friend: { id: "pai" }, losses: 1 });
  });
});

describe("resumo da partida", () => {
  const M: Match = {
    id: "m1", externalMatchId: "1", title: "", playedAt: "2026-12-01", durationSec: 2400, winner: "radiant", radiantScore: 30, direScore: 10, createdAt: "",
  };
  const S = (pid: string, team: "radiant" | "dire", k: number, d: number, a: number, extra: Partial<MatchStat> = {}): MatchStat => ({
    matchId: "m1", playerId: pid, team, heroId: 1, heroName: "", kills: k, deaths: d, assists: a, gpm: 0, xpm: 0, heroDamage: 10000, towerDamage: 0, netWorth: 10000, ...extra,
  });

  it("dá MVP, feeder, árvore, garçom, farm, demolidor e turista", () => {
    const stats = [
      S("mvp", "radiant", 15, 1, 10, { heroDamage: 40000, netWorth: 30000 }),
      S("garcom", "radiant", 3, 2, 20),
      S("arvore", "radiant", 2, 3, 1),
      S("torre", "radiant", 5, 4, 5, { towerDamage: 9000 }),
      S("outro", "radiant", 5, 2, 5),
      S("feeder", "dire", 1, 14, 2),
      S("turista", "dire", 2, 5, 3, { heroDamage: 1500 }),
    ];
    const r = buildMatchReport(M, stats);
    const who = Object.fromEntries(r.awards.map((a) => [a.key, a.playerId]));
    expect(who).toEqual({ mvp: "mvp", feeder: "feeder", arvore: "arvore", garcom: "garcom", farm: "mvp", torre: "torre", turista: "turista" });
    expect(r.teamKills).toEqual({ radiant: 30, dire: 10 });
    expect(r.awards.find((a) => a.key === "arvore")!.fato).toBe("Participou de só 10% das abates do time");
    for (const a of r.awards) expect(FRASES[a.key]).toContain(a.frase);
    expect(buildMatchReport(M, stats).awards.map((a) => a.frase)).toEqual(r.awards.map((a) => a.frase));
  });

  it("sem dados de dano/ouro (partida antiga) não inventa prêmio", () => {
    const stats = [S("a", "radiant", 1, 1, 1, { heroDamage: 0, netWorth: 0 }), S("b", "dire", 0, 1, 0, { heroDamage: 0, netWorth: 0 })];
    const keys = buildMatchReport(M, stats).awards.map((a) => a.key);
    expect(keys).not.toContain("farm");
    expect(keys).not.toContain("torre");
    expect(keys).not.toContain("turista");
  });
});
