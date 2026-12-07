import { afterEach, describe, expect, it, vi } from "vitest";
import type { HeroInfo } from "@/lib/opendota";
import {
  conferirPlacar,
  heroIdByName,
  lerPlacar,
  montarPartida,
  parseDuration,
  sugerirJogadores,
  type JogadorLido,
  type PlacarLido,
} from "@/lib/placar";
import type { Player } from "@/lib/store";

afterEach(() => vi.unstubAllGlobals());

const heroes: Record<number, HeroInfo> = {
  1: { id: 1, name: "Anti-Mage", img: null, slug: "antimage" },
  44: { id: 44, name: "Phantom Assassin", img: null, slug: "phantom_assassin" },
  39: { id: 39, name: "Queen of Pain", img: null, slug: "queenofpain" },
};

const p = (id: string, nickname: string): Player => ({ id, nickname, dotaAccountId: null, photo: null, hero: null, description: null });

const lido = (team: "radiant" | "dire", nickname: string, k: number, d: number, a: number): JogadorLido => ({
  team,
  nickname,
  heroName: "Anti-Mage",
  kills: k,
  deaths: d,
  assists: a,
  netWorth: 10000,
  gpm: 400,
});

describe("heroIdByName", () => {
  it("acha por nome ignorando maiúscula, acento e pontuação", () => {
    expect(heroIdByName(heroes, "queen of pain")).toBe(39);
    expect(heroIdByName(heroes, "Anti Mage")).toBe(1);
    expect(heroIdByName(heroes, "PHANTOM_ASSASSIN")).toBe(44);
  });
  it("devolve 0 quando não conhece o herói ou a lista ainda não carregou", () => {
    expect(heroIdByName(heroes, "Herói Inventado")).toBe(0);
    expect(heroIdByName(undefined, "Anti-Mage")).toBe(0);
    expect(heroIdByName(heroes, "")).toBe(0);
  });
});

describe("sugerirJogadores", () => {
  const players = [p("a", "Aquino"), p("b", "Duda"), p("c", "Jao Geraldo")];

  it("liga por nome, ignorando a tag do clã e a caixa", () => {
    const out = sugerirJogadores([lido("radiant", "aquino [Oni]", 0, 0, 0), lido("dire", "DUDA", 0, 0, 0)], players);
    expect(out).toEqual(["a", "b"]);
  });
  it("não repete o mesmo jogador em duas linhas", () => {
    const out = sugerirJogadores([lido("radiant", "Duda", 0, 0, 0), lido("dire", "Duda", 0, 0, 0)], players);
    expect(out).toEqual(["b", ""]);
  });
  it("deixa vazio quem não é da galera", () => {
    expect(sugerirJogadores([lido("dire", "Loucura", 0, 0, 0)], players)).toEqual([""]);
  });
  it("não liga por nome curto demais", () => {
    expect(sugerirJogadores([lido("dire", "Du", 0, 0, 0)], [p("x", "Du")])).toEqual(["x"]);
    expect(sugerirJogadores([lido("dire", "Dudaaa", 0, 0, 0)], [p("x", "Du")])).toEqual([""]);
  });
});

describe("parseDuration", () => {
  it("lê mm:ss e h:mm:ss", () => {
    expect(parseDuration("35:39")).toBe(2139);
    expect(parseDuration("1:05:10")).toBe(3910);
  });
  it("recusa texto inválido", () => {
    expect(parseDuration("")).toBeNull();
    expect(parseDuration("35")).toBeNull();
    expect(parseDuration("35:99")).toBeNull();
    expect(parseDuration("abc")).toBeNull();
  });
});

describe("conferirPlacar", () => {
  // Radiant 6+5+9+7+8 = 35 abates / 57 mortes; Dire 14+20+11+5+7 = 57 abates / 35 mortes (print real).
  const radiant = [lido("radiant", "r1", 6, 8, 12), lido("radiant", "r2", 5, 14, 10), lido("radiant", "r3", 9, 11, 8), lido("radiant", "r4", 7, 15, 20), lido("radiant", "r5", 8, 9, 9)];
  const dire = [lido("dire", "d1", 14, 10, 17), lido("dire", "d2", 20, 3, 14), lido("dire", "d3", 11, 6, 18), lido("dire", "d4", 5, 9, 22), lido("dire", "d5", 7, 7, 28)];
  const ok: PlacarLido = { radiantScore: 35, direScore: 57, winner: "dire", players: [...radiant, ...dire] };

  it("não avisa nada quando tudo bate", () => {
    expect(conferirPlacar(ok)).toEqual([]);
  });
  it("avisa quando um abate foi lido errado", () => {
    const bad = { ...ok, players: ok.players.map((x, i) => (i === 0 ? { ...x, kills: 9 } : x)) };
    const avisos = conferirPlacar(bad);
    expect(avisos.some((a) => a.includes("Radiant somam 38"))).toBe(true);
    expect(avisos.some((a) => a.includes("mortes do Dire"))).toBe(true);
  });
  it("avisa quando não são 5 de cada lado", () => {
    expect(conferirPlacar({ ...ok, players: ok.players.slice(1) })[0]).toContain("4 no Radiant");
  });
});

describe("montarPartida", () => {
  it("guarda só quem tem jogador ligado e zera o que o print não mostra", () => {
    const { match, stats } = montarPartida({
      matchId: "9125105042",
      playedAt: "2026-12-06",
      durationSec: 2139,
      winner: "dire",
      radiantScore: 35,
      direScore: 57,
      rows: [
        { ...lido("radiant", "Aquino", 6, 8, 12), playerId: "a", heroId: 1 },
        { ...lido("dire", "Loucura", 20, 3, 14), playerId: "", heroId: 44 },
      ],
    });
    expect(match).toMatchObject({ externalMatchId: "9125105042", title: "X5 #9125105042", winner: "dire" });
    expect(stats).toHaveLength(1);
    expect(stats[0]).toMatchObject({ playerId: "a", heroId: 1, kills: 6, gpm: 400, netWorth: 10000, xpm: 0, heroDamage: 0, towerDamage: 0 });
  });
});

describe("lerPlacar", () => {
  const image = new File([new Uint8Array([137, 80, 78, 71])], "placar.png", { type: "image/png" });
  const geminiOk = (text: string) =>
    ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text }] } }] }) }) as Response;
  const placar = {
    radiantScore: 35,
    direScore: 57,
    winner: "dire",
    players: [{ team: "radiant", nickname: " Peluchin ", heroName: "Underlord", kills: "5", deaths: 14, assists: 10, netWorth: 11576, gpm: 357 }],
  };

  it("manda a chave no cabeçalho, pede JSON e limpa os dados lidos", async () => {
    const fetchMock = vi.fn(async () => geminiOk(JSON.stringify(placar)));
    vi.stubGlobal("fetch", fetchMock);
    const out = await lerPlacar(image, "  minha-chave  ", "gemini-2.5-flash");

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("/models/gemini-2.5-flash:generateContent");
    expect(url).not.toContain("minha-chave");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("minha-chave");
    const sent = JSON.parse(String(init.body));
    expect(sent.generationConfig.responseMimeType).toBe("application/json");
    expect(sent.contents[0].parts[1].inline_data.mime_type).toBe("image/png");

    expect(out.players[0]).toMatchObject({ nickname: "Peluchin", kills: 5, deaths: 14 });
    expect(out.winner).toBe("dire");
  });

  it("exige a chave antes de chamar o Gemini", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(lerPlacar(image, "  ")).rejects.toThrow(/chave/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("traduz o limite grátis e a chave recusada", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 429, json: async () => ({ error: { message: "quota" } }) }) as Response));
    await expect(lerPlacar(image, "k")).rejects.toThrow(/limite grátis/);
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 403, json: async () => ({}) }) as Response));
    await expect(lerPlacar(image, "k")).rejects.toThrow(/recusou a chave/);
  });

  it("falha com mensagem clara quando a resposta não é um placar", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => geminiOk("não sei")));
    await expect(lerPlacar(image, "k")).rejects.toThrow(/não deu para entender/);
    vi.stubGlobal("fetch", vi.fn(async () => geminiOk(JSON.stringify({ radiantScore: 1, direScore: 2, players: [] }))));
    await expect(lerPlacar(image, "k")).rejects.toThrow(/não achou um placar/);
  });
});
