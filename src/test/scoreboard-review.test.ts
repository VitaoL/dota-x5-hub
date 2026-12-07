import { describe, expect, it } from "vitest";
import type { HeroInfo } from "@/lib/opendota";
import { matchHero } from "@/lib/scoreboard/heroes";
import {
  buildPrintMatch,
  buildReviewState,
  killSumMismatch,
  printFingerprint,
  reviewProblem,
  sanitizeStat,
  slotOf,
  updateRow,
} from "@/lib/scoreboard/review";
import type { Scoreboard } from "@/lib/scoreboard/types";

const H = (id: number, name: string, slug: string): HeroInfo => ({ id, name, img: null, slug });
const heroes: Record<number, HeroInfo> = {
  1: H(1, "Anti-Mage", "antimage"),
  2: H(2, "Axe", "axe"),
  3: H(3, "Pudge", "pudge"),
  11: H(11, "Shadow Fiend", "nevermore"),
  34: H(34, "Tinker", "tinker"),
  43: H(43, "Death Prophet", "death_prophet"),
  45: H(45, "Pugna", "pugna"),
  76: H(76, "Outworld Destroyer", "obsidian_destroyer"),
  33: H(33, "Enigma", "enigma"),
  50: H(50, "Dazzle", "dazzle"),
  53: H(53, "Nature's Prophet", "furion"),
  78: H(78, "Brewmaster", "brewmaster"),
  42: H(42, "Wraith King", "skeleton_king"),
  51: H(51, "Clockwerk", "rattletrap"),
  36: H(36, "Necrophos", "necrolyte"),
  91: H(91, "Io", "wisp"),
  97: H(97, "Magnus", "magnataur"),
  83: H(83, "Treant Protector", "treant"),
  22: H(22, "Zeus", "zuus"),
};

type P = Scoreboard["players"][number];
const player = (team: "radiant" | "dire", position: number, over: Partial<P> = {}): P => ({
  team,
  position,
  name: `${team}${position}`,
  nameTruncated: false,
  nameConfidence: "high",
  hero: "Axe",
  level: 20,
  kills: 2,
  deaths: 3,
  assists: 4,
  netWorth: 15000,
  lastHits: 200,
  denies: 10,
  gpm: 500,
  xpm: 600,
  heroDamage: 20000,
  towerDamage: 3000,
  healing: 0,
  uncertain: [],
  ...over,
});

const heroList = ["Anti-Mage", "Axe", "Pudge", "Tinker", "Pugna"];
function board(over: Partial<Scoreboard> = {}): Scoreboard {
  const players = [
    ...heroList.map((h, i) => player("radiant", i + 1, { hero: h })),
    ...heroList.map((h, i) => player("dire", i + 1, { hero: h })),
  ];
  return {
    matchId: "8123456789",
    durationSec: 2400,
    radiantScore: 10,
    direScore: 10,
    winner: "radiant",
    headerUncertain: [],
    notes: null,
    players,
    ...over,
  };
}

const links = { 0: "p1", 128: "p2" };

describe("slots", () => {
  it("Radiant 0-4 e Dire 128-132 pela posição", () => {
    expect(slotOf("radiant", 1)).toBe(0);
    expect(slotOf("radiant", 5)).toBe(4);
    expect(slotOf("dire", 1)).toBe(128);
    expect(slotOf("dire", 5)).toBe(132);
    const s = buildReviewState(board(), heroes);
    expect(s.rows.map((r) => r.slot)).toEqual([0, 1, 2, 3, 4, 128, 129, 130, 131, 132]);
  });

  it("posição repetida ocupa o próximo slot livre do time", () => {
    const sb = board();
    sb.players = [player("radiant", 1), player("radiant", 1, { name: "dup" })];
    const s = buildReviewState(sb, heroes);
    expect(s.rows.map((r) => r.slot)).toEqual([0, 1]);
  });
});

describe("range checks", () => {
  it("fora da faixa vira null e incerto", () => {
    expect(sanitizeStat("kills", 100)).toEqual({ value: null, bad: true });
    expect(sanitizeStat("kills", 99)).toEqual({ value: 99, bad: false });
    expect(sanitizeStat("level", 0).value).toBeNull();
    expect(sanitizeStat("level", 31).value).toBeNull();
    expect(sanitizeStat("netWorth", 150_001).value).toBeNull();
    expect(sanitizeStat("gpm", 3001).value).toBeNull();
    expect(sanitizeStat("heroDamage", 300_001).value).toBeNull();
    expect(sanitizeStat("kills", null)).toEqual({ value: null, bad: false });
  });

  it("linha e cabeçalho fora da faixa", () => {
    const sb = board({ durationSec: 30 });
    sb.players[0] = player("radiant", 1, { kills: 150, gpm: 9999 });
    const s = buildReviewState(sb, heroes);
    expect(s.durationSec).toBeNull();
    expect(s.headerUncertain).toContain("durationSec");
    expect(s.rows[0].kills).toBeNull();
    expect(s.rows[0].gpm).toBeNull();
    expect(s.rows[0].uncertain).toEqual(expect.arrayContaining(["kills", "gpm"]));
  });

  it("duração máxima", () => {
    expect(buildReviewState(board({ durationSec: 14_401 }), heroes).durationSec).toBeNull();
    expect(buildReviewState(board({ durationSec: 14_400 }), heroes).durationSec).toBe(14_400);
  });
});

describe("placar e soma de abates", () => {
  it("soma diferente do placar marca o placar como incerto", () => {
    const s = buildReviewState(board({ radiantScore: 12 }), heroes);
    expect(killSumMismatch(s)).toEqual({ radiant: true, dire: false });
    expect(s.headerUncertain).toContain("radiantScore");
    expect(s.headerUncertain).not.toContain("direScore");
    expect(s.radiantScore).toBe(12);
  });

  it("soma igual não marca nada", () => {
    expect(buildReviewState(board(), heroes).headerUncertain).toEqual([]);
  });

  it("placar ausente usa a soma dos 5 jogadores, marcada como incerta", () => {
    const s = buildReviewState(board({ radiantScore: null, direScore: null }), heroes);
    expect(s.radiantScore).toBe(10);
    expect(s.direScore).toBe(10);
    expect(s.headerUncertain).toEqual(expect.arrayContaining(["radiantScore", "direScore"]));
  });

  it("sem como somar, o placar fica null", () => {
    const sb = board({ radiantScore: null });
    sb.players[0] = player("radiant", 1, { kills: null });
    expect(buildReviewState(sb, heroes).radiantScore).toBeNull();
    const sb2 = board({ radiantScore: null });
    sb2.players = sb2.players.slice(1);
    expect(buildReviewState(sb2, heroes).radiantScore).toBeNull();
  });
});

describe("fingerprint", () => {
  it("formato e ordem independente", () => {
    const s = buildReviewState(board(), heroes);
    // Anti-Mage 1, Axe 2, Pudge 3, Tinker 34, Pugna 45
    expect(printFingerprint(s)).toBe("p:2400:10-10:1,2,3,34,45:1,2,3,34,45");
    const sb = board();
    sb.players = [...sb.players].reverse();
    expect(printFingerprint(buildReviewState(sb, heroes))).toBe(printFingerprint(s));
    const shuffled = { ...s, rows: [...s.rows].reverse() };
    expect(printFingerprint(shuffled)).toBe(printFingerprint(s));
  });

  it("muda quando o resultado muda", () => {
    const a = buildReviewState(board(), heroes);
    const b = buildReviewState(board({ durationSec: 2401 }), heroes);
    expect(printFingerprint(a)).not.toBe(printFingerprint(b));
  });
});

describe("reviewProblem", () => {
  const ok = () => buildReviewState(board(), heroes);

  it("tudo certo", () => {
    expect(reviewProblem(ok(), links)).toBeNull();
  });

  it("sem vencedor", () => {
    expect(reviewProblem({ ...ok(), winner: null }, links)).toMatch(/venceu/);
  });

  it("sem placar", () => {
    expect(reviewProblem({ ...ok(), direScore: null }, links)).toMatch(/placar/);
  });

  it("sem duração", () => {
    expect(reviewProblem({ ...ok(), durationSec: null }, links)).toMatch(/duração/);
  });

  it("ninguém ligado e jogador repetido", () => {
    expect(reviewProblem(ok(), {})).toMatch(/Ninguém/);
    expect(reviewProblem(ok(), { 0: "p1", 1: "p1" })).toMatch(/mesma pessoa/);
  });

  it("linha ligada sem herói", () => {
    const s = updateRow(ok(), 0, { heroId: 0 });
    expect(reviewProblem(s, links)).toMatch(/herói de radiant1/);
  });

  it("linha ligada sem estatística lista o que falta", () => {
    let s = updateRow(ok(), 128, { gpm: null, towerDamage: null });
    expect(reviewProblem(s, links)).toMatch(/dire1.*GPM, dano em torres/);
    s = updateRow(ok(), 0, { netWorth: null });
    expect(reviewProblem(s, links)).toMatch(/patrimônio/);
  });

  it("linha NÃO ligada com dado faltando não bloqueia", () => {
    const s = updateRow(ok(), 1, { kills: null, heroId: 0 });
    expect(reviewProblem(s, links)).toBeNull();
  });

  it("cabeçalho digitado fora da faixa bloqueia", () => {
    expect(reviewProblem({ ...ok(), durationSec: 5 }, links)).toMatch(/Duração fora do normal/);
    expect(reviewProblem({ ...ok(), durationSec: 999 * 60 }, links)).toMatch(/Duração fora do normal/);
    expect(reviewProblem({ ...ok(), radiantScore: 500 }, links)).toMatch(/Placar.*fora do normal/);
    expect(reviewProblem({ ...ok(), direScore: -1 }, links)).toMatch(/Placar.*fora do normal/);
  });

  it("estatística digitada fora da faixa em linha ligada bloqueia", () => {
    const s = updateRow(ok(), 0, { kills: 9_999_999 });
    expect(reviewProblem(s, links)).toMatch(/Abates de radiant1 fora do normal \(0–99\)/);
  });

  it("estatística fora da faixa em linha NÃO ligada não bloqueia", () => {
    const s = updateRow(ok(), 1, { kills: 9_999_999 });
    expect(reviewProblem(s, links)).toBeNull();
  });

  it("Match ID digitado inválido bloqueia; vazio ou válido passa", () => {
    expect(reviewProblem({ ...ok(), matchId: "123" }, links)).toMatch(/Match ID inválido/);
    expect(reviewProblem({ ...ok(), matchId: "abc" }, links)).toMatch(/Match ID inválido/);
    expect(reviewProblem({ ...ok(), matchId: "" }, links)).toBeNull();
    expect(reviewProblem({ ...ok(), matchId: "8123456789" }, links)).toBeNull();
  });

  it("slot ligado que não existe", () => {
    expect(reviewProblem(ok(), { 77: "p1" })).toMatch(/não existe/);
  });

  it("editar remove a marca de incerteza", () => {
    const sb = board();
    sb.players[0] = player("radiant", 1, { kills: 500 });
    const s = buildReviewState(sb, heroes);
    expect(s.rows[0].uncertain).toContain("kills");
    expect(updateRow(s, 0, { kills: 5 }).rows[0].uncertain).not.toContain("kills");
  });
});

describe("buildPrintMatch", () => {
  const s = buildReviewState(board(), heroes);

  it("com Match ID", () => {
    const { match, stats } = buildPrintMatch(s, links, heroes, { date: "2026-12-06" });
    expect(match).toMatchObject({
      externalMatchId: "8123456789",
      title: "X5 #8123456789",
      playedAt: "2026-12-06",
      durationSec: 2400,
      winner: "radiant",
      radiantScore: 10,
      direScore: 10,
      source: "print",
      printFingerprint: "p:2400:10-10:1,2,3,34,45:1,2,3,34,45",
    });
    expect(stats).toHaveLength(2);
    expect(stats[0]).toEqual({
      playerId: "p1",
      team: "radiant",
      heroId: 1,
      heroName: "Anti-Mage",
      kills: 2,
      deaths: 3,
      assists: 4,
      gpm: 500,
      xpm: 600,
      heroDamage: 20000,
      towerDamage: 3000,
      netWorth: 15000,
    });
    expect(stats[1]).toMatchObject({ playerId: "p2", team: "dire" });
  });

  it("sem Match ID usa a data no título e ID vazio", () => {
    const noId = buildReviewState(board({ matchId: null }), heroes);
    const { match } = buildPrintMatch(noId, links, heroes, { date: "2026-03-09" });
    expect(match.externalMatchId).toBe("");
    expect(match.title).toBe("X5 09/03");
  });

  it("data padrão é hoje no horário de Brasília", () => {
    const { match } = buildPrintMatch(s, links, heroes, { now: Date.UTC(2026, 11, 6, 15) });
    expect(match.playedAt).toBe("2026-12-06");
  });

  it("herói fora do mapa fica com nome vazio", () => {
    const { stats } = buildPrintMatch(s, links, {}, { date: "2026-12-06" });
    expect(stats[0].heroName).toBe("");
  });

  it("não deixa salvar com problema", () => {
    expect(() => buildPrintMatch({ ...s, winner: null }, links, heroes)).toThrow(/venceu/);
  });
});

describe("matchHero", () => {
  it("nome exato, ignorando caixa, acento e pontuação", () => {
    expect(matchHero("Anti-Mage", heroes)).toBe(1);
    expect(matchHero("anti mage", heroes)).toBe(1);
    expect(matchHero("Nature's Prophet", heroes)).toBe(53);
  });

  it("slug interno", () => {
    expect(matchHero("nevermore", heroes)).toBe(11);
    expect(matchHero("death_prophet", heroes)).toBe(43);
  });

  it("apelidos de heróis renomeados", () => {
    expect(matchHero("Outworld Devourer", heroes)).toBe(76);
    expect(matchHero("Obsidian Destroyer", heroes)).toBe(76);
    expect(matchHero("Furion", heroes)).toBe(53);
    expect(matchHero("Skeleton King", heroes)).toBe(42);
    expect(matchHero("Rattletrap", heroes)).toBe(51);
    expect(matchHero("Necrolyte", heroes)).toBe(36);
    expect(matchHero("Wisp", heroes)).toBe(91);
    expect(matchHero("Magnataur", heroes)).toBe(97);
    expect(matchHero("Treant", heroes)).toBe(83);
    expect(matchHero("Zuus", heroes)).toBe(22);
  });

  it("apelido: o nome atual da lista é "+"Outworld Devourer"+" quando é o caso", () => {
    const alt = { 76: H(76, "Outworld Devourer", "obsidian_destroyer") };
    expect(matchHero("Outworld Destroyer", alt)).toBe(76);
  });

  it("erro de digitação", () => {
    expect(matchHero("Brewmastre", heroes)).toBe(78);
    expect(matchHero("Dazle", heroes)).toBe(50);
  });

  it("desconhecido, vazio ou sem mapa", () => {
    expect(matchHero("Heroi Inexistente Total", heroes)).toBe(0);
    expect(matchHero(null, heroes)).toBe(0);
    expect(matchHero("", heroes)).toBe(0);
    expect(matchHero("Axe", undefined)).toBe(0);
  });
});
