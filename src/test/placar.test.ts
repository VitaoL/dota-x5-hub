import { afterEach, describe, expect, it, vi } from "vitest";
import type { HeroInfo } from "@/lib/opendota";
import {
  conferirPlacar,
  heroIdByName,
  lerPlacar,
  ligarJogadores,
  MODELOS_GEMINI,
  montarPartida,
  parseDuration,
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

describe("ligarJogadores", () => {
  const players = [p("a", "Aquino"), p("b", "Duda"), p("c", "Jao Geraldo")];
  const ids = (out: ReturnType<typeof ligarJogadores>) => out.map((m) => m.playerId);

  it("liga pelo apelido do site, ignorando a tag do clã e a caixa (mas só como 'parecido')", () => {
    const out = ligarJogadores([lido("radiant", "aquino [Oni]", 0, 0, 0), lido("dire", "DUDA", 0, 0, 0)], players);
    expect(ids(out)).toEqual(["a", "b"]);
    expect(out.map((m) => m.level)).toEqual(["fuzzy", "fuzzy"]);
  });
  it("liga pelo nome atual da Steam como nome exato", () => {
    const out = ligarJogadores([lido("dire", "xX_Peluchin_Xx", 0, 0, 0)], players, [
      { playerId: "c", alias: "xX_Peluchin_Xx", source: "steam_current" },
    ]);
    expect(out[0]).toMatchObject({ playerId: "c", level: "exact" });
  });
  it("liga por nome confirmado antes, mesmo sem parecer com o apelido", () => {
    const out = ligarJogadores([lido("radiant", "Mago Supremo", 0, 0, 0)], players, [
      { playerId: "b", alias: "Mago Supremo", source: "confirmed" },
    ]);
    expect(out[0]).toMatchObject({ playerId: "b", level: "exact" });
  });
  it("não repete o mesmo jogador em duas linhas", () => {
    const out = ligarJogadores([lido("radiant", "Duda", 0, 0, 0), lido("dire", "Duda", 0, 0, 0)], players);
    expect(ids(out).filter((x) => x === "b")).toHaveLength(1);
    expect(ids(out)).toContain(null);
  });
  it("deixa sem par quem não é da galera", () => {
    expect(ligarJogadores([lido("dire", "Loucura", 0, 0, 0)], players)[0]).toMatchObject({ playerId: null, level: "none" });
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

  const erro = (status: number, message = "") =>
    ({ ok: false, status, json: async () => ({ error: { message } }) }) as Response;
  const cheio = () => erro(503, "This model is currently experiencing high demand.");
  const modeloDe = (call: unknown[]) => String(call[0]).match(/models\/([^:]+):/)?.[1];
  const rapido = { esperaMs: 0 };

  it("manda a chave no cabeçalho, pede JSON e limpa os dados lidos", async () => {
    const fetchMock = vi.fn(async () => geminiOk(JSON.stringify(placar)));
    vi.stubGlobal("fetch", fetchMock);
    const out = await lerPlacar(image, "  minha-chave  ", rapido);

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain(`/models/${MODELOS_GEMINI[0]}:generateContent`);
    expect(url).not.toContain("minha-chave");
    expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("minha-chave");
    const sent = JSON.parse(String(init.body));
    expect(sent.generationConfig.responseMimeType).toBe("application/json");
    expect(sent.generationConfig.thinkingConfig).toEqual({ thinkingLevel: "low" });
    expect(sent.contents[0].parts[1].inline_data.mime_type).toBe("image/png");

    expect(out.modelo).toBe(MODELOS_GEMINI[0]);
    expect(out.placar.players[0]).toMatchObject({ nickname: "Peluchin", kills: 5, deaths: 14 });
    expect(out.placar.winner).toBe("dire");
  });

  it("exige a chave antes de chamar o Gemini", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(lerPlacar(image, "  ")).rejects.toThrow(/chave/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("com high demand passa pro modelo de baixo, na ordem", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(cheio()).mockResolvedValueOnce(erro(429, "quota")).mockResolvedValue(geminiOk(JSON.stringify(placar)));
    vi.stubGlobal("fetch", fetchMock);
    const tentativas: number[] = [];
    const out = await lerPlacar(image, "k", { ...rapido, onTentativa: (t) => tentativas.push(t.numero) });
    expect(fetchMock.mock.calls.map(modeloDe)).toEqual([...MODELOS_GEMINI]);
    expect(out.modelo).toBe(MODELOS_GEMINI[2]);
    expect(tentativas).toEqual([1, 2, 3]);
  });

  it("depois do último modelo recomeça o ciclo, até 3 voltas", async () => {
    const fetchMock = vi.fn(async () => cheio());
    vi.stubGlobal("fetch", fetchMock);
    await expect(lerPlacar(image, "k", rapido)).rejects.toThrow(/muita procura/);
    expect(fetchMock).toHaveBeenCalledTimes(MODELOS_GEMINI.length * 3);
    expect(fetchMock.mock.calls.slice(3, 6).map(modeloDe)).toEqual([...MODELOS_GEMINI]);
  });

  it("acerta na segunda volta", async () => {
    const fetchMock = vi.fn();
    for (let i = 0; i < MODELOS_GEMINI.length; i++) fetchMock.mockResolvedValueOnce(cheio());
    fetchMock.mockResolvedValue(geminiOk(JSON.stringify(placar)));
    vi.stubGlobal("fetch", fetchMock);
    const out = await lerPlacar(image, "k", rapido);
    expect(fetchMock).toHaveBeenCalledTimes(MODELOS_GEMINI.length + 1);
    expect(out.modelo).toBe(MODELOS_GEMINI[0]);
  });

  it("chave recusada para na hora, sem tentar os outros", async () => {
    const fetchMock = vi.fn(async () => erro(403));
    vi.stubGlobal("fetch", fetchMock);
    await expect(lerPlacar(image, "k", rapido)).rejects.toThrow(/recusou a chave/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.stubGlobal("fetch", vi.fn(async () => erro(400, "API key not valid")));
    await expect(lerPlacar(image, "k", rapido)).rejects.toThrow(/Chave do Gemini inválida/);
  });

  it("modelo que recusa a saída estruturada tenta de novo só com o prompt, e aceita JSON com ```", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(erro(400, "JSON mode is not enabled for this model"))
      .mockResolvedValue(geminiOk("```json\n" + JSON.stringify(placar) + "\n```"));
    vi.stubGlobal("fetch", fetchMock);
    const out = await lerPlacar(image, "k", rapido);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls.map(modeloDe)).toEqual([MODELOS_GEMINI[0], MODELOS_GEMINI[0]]);
    const segunda = JSON.parse(String((fetchMock.mock.calls[1] as [string, RequestInit])[1].body));
    expect(segunda.generationConfig.responseSchema).toBeUndefined();
    expect(segunda.generationConfig.thinkingConfig).toBeUndefined();
    expect(out.placar.players).toHaveLength(1);
  });

  it("ignora a parte de raciocínio do modelo", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: "pensando {x}", thought: true }, { text: JSON.stringify(placar) }] } }] }) }) as Response),
    );
    expect((await lerPlacar(image, "k", rapido)).placar.radiantScore).toBe(35);
  });

  it("quando nenhum modelo acha placar, não repete o ciclo à toa", async () => {
    const fetchMock = vi.fn(async () => geminiOk("não sei"));
    vi.stubGlobal("fetch", fetchMock);
    await expect(lerPlacar(image, "k", rapido)).rejects.toThrow(/não deu para entender/);
    expect(fetchMock).toHaveBeenCalledTimes(MODELOS_GEMINI.length);
    vi.stubGlobal("fetch", vi.fn(async () => geminiOk(JSON.stringify({ radiantScore: 1, direScore: 2, players: [] }))));
    await expect(lerPlacar(image, "k", rapido)).rejects.toThrow(/não achou um placar/);
  });
});
