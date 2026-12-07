import { describe, expect, it } from "vitest";
import { autoLinkPlayers, availablePlayers, linkProblem } from "@/lib/link";
import { formatDuration, formatRankTier, parseAccountId, parseMatchId, type OpenDotaMatchPlayer } from "@/lib/opendota";
import { buildStandings, calculateKda, latestChampions, rankingLeader, sortStandings } from "@/lib/ranking";
import { localStore, type Match, type MatchStat, type Player } from "@/lib/store";

const P = (id: string, dota: number | null = null): Player => ({
  id,
  nickname: id,
  dotaAccountId: dota,
  photo: null,
  hero: null,
  description: null,
});
const M = (id: string, winner: "radiant" | "dire", playedAt: string): Match => ({
  id,
  externalMatchId: id,
  title: id,
  playedAt,
  durationSec: 1800,
  winner,
  radiantScore: 30,
  direScore: 20,
  createdAt: playedAt,
});
const S = (matchId: string, playerId: string, team: "radiant" | "dire", k: number, d: number, a: number, heroId = 1): MatchStat => ({
  matchId,
  playerId,
  team,
  heroId,
  heroName: `H${heroId}`,
  kills: k,
  deaths: d,
  assists: a,
  gpm: 0,
  xpm: 0,
  heroDamage: 0,
  towerDamage: 0,
  netWorth: 0,
});

const players = [P("ana", 111), P("bia", 222), P("caio")];
const matches = [M("m1", "radiant", "2026-11-01"), M("m2", "dire", "2026-11-08")];
const stats = [
  S("m1", "ana", "radiant", 10, 2, 5, 14),
  S("m1", "bia", "dire", 3, 8, 4),
  S("m2", "ana", "radiant", 4, 6, 2, 14),
  S("m2", "bia", "dire", 12, 1, 9, 35),
];

describe("ranking do X5", () => {
  it("KDA trata zero mortes como 1", () => {
    expect(calculateKda(10, 0, 5)).toBe(15);
  });

  it("soma jogos, vitórias e heróis por jogador", () => {
    const [ana, bia, caio] = buildStandings(players, matches, stats);
    expect(ana).toMatchObject({ games: 2, wins: 1, kills: 14, deaths: 8, assists: 7 });
    expect(ana.heroes[0]).toMatchObject({ heroId: 14, games: 2 });
    expect(bia).toMatchObject({ games: 2, wins: 1, kills: 15 });
    expect(caio.games).toBe(0);
  });

  it("ranking ignora quem não jogou e ordena pelo critério", () => {
    const sorted = sortStandings(buildStandings(players, matches, stats), "deaths");
    expect(sorted.map((s) => s.player.id)).toEqual(["bia", "ana"]);
  });

  it("líder é null quando ninguém jogou", () => {
    expect(rankingLeader(buildStandings(players, [], []))).toBeNull();
    expect(rankingLeader([])).toBeNull();
  });

  it("líder com só 2 jogadores e 1 partida é o vencedor", () => {
    const duo = [P("ana"), P("bia")];
    const one = [M("m1", "radiant", "2026-11-01")];
    const rows = [S("m1", "ana", "radiant", 1, 1, 1), S("m1", "bia", "dire", 9, 0, 9)];
    expect(rankingLeader(buildStandings(duo, one, rows))?.player.id).toBe("ana");
  });

  it("líder desempata igual ao sortStandings (vitórias, KDA, apelido) e bate com o 1º do pódio", () => {
    // ana e bia empatam em vitórias: o KDA decide, igual ao pódio.
    const standings = buildStandings(players, matches, stats);
    const podiumFirst = sortStandings([...standings], "wins")[0];
    expect(rankingLeader(standings)?.player.id).toBe(podiumFirst.player.id);

    const tied = buildStandings([P("zed"), P("abel")], [M("m1", "radiant", "2026-11-01")], [
      S("m1", "zed", "radiant", 5, 1, 5),
      S("m1", "abel", "radiant", 5, 1, 5),
    ]);
    expect(rankingLeader(tied)?.player.id).toBe("abel");
    expect(rankingLeader(tied)).toBe(sortStandings([...tied], "wins")[0]);
  });

  it("últimos campeões = vencedores da partida mais nova", () => {
    const champs = latestChampions(players, matches, stats);
    expect(champs?.match.id).toBe("m2");
    expect(champs?.players.map((p) => p.id)).toEqual(["bia"]);
  });
});

describe("vínculo da partida com os cadastrados", () => {
  const mp = (slot: number, accountId: number | null) =>
    ({ slot, accountId, team: slot < 128 ? "radiant" : "dire" }) as OpenDotaMatchPlayer;

  it("liga pelo ID do Dota e deixa vazio quem é privado ou desconhecido", () => {
    const links = autoLinkPlayers([mp(0, 111), mp(1, null), mp(128, 222), mp(129, 999)], players);
    expect(links).toEqual({ 0: "ana", 1: "", 128: "bia", 129: "" });
    expect(linkProblem(links)).toBeNull();
  });

  it("não deixa salvar sem ninguém ou com pessoa repetida", () => {
    expect(linkProblem({ 0: "", 1: "" })).toMatch(/Ninguém/);
    expect(linkProblem({ 0: "ana", 1: "ana" })).toMatch(/mesma pessoa/);
  });

  it("a lista de cada linha só mostra quem ainda está livre (e o escolhido dela)", () => {
    const galera = [{ id: "ana" }, { id: "bia" }, { id: "caio" }];
    const escolhidos = ["ana", "bia"];
    expect(availablePlayers(galera, escolhidos, "ana").map((p) => p.id)).toEqual(["ana", "caio"]);
    expect(availablePlayers(galera, escolhidos, "").map((p) => p.id)).toEqual(["caio"]);
    expect(availablePlayers(galera, [], "").map((p) => p.id)).toEqual(["ana", "bia", "caio"]);
  });
});

describe("OpenDota helpers", () => {
  it("aceita Friend ID e Steam64", () => {
    expect(parseAccountId("106863163")).toBe(106863163);
    expect(parseAccountId("76561198067128891")).toBe(106863163);
    expect(parseAccountId("abc")).toBeNull();
  });

  it("aceita Match ID puro ou link da OpenDota", () => {
    expect(parseMatchId(" 8012345678 ")).toBe("8012345678");
    expect(parseMatchId("https://www.opendota.com/matches/8012345678/overview")).toBe("8012345678");
    expect(parseMatchId("123")).toBeNull();
  });

  it("formata medalha e duração", () => {
    expect(formatRankTier(72)).toBe("Divino 2");
    expect(formatRankTier(80)).toBe("Imortal");
    expect(formatDuration(2658)).toBe("44:18");
  });
});

describe("modo local", () => {
  it("cadastra, bloqueia ID repetido e remove partida com as estatísticas", async () => {
    const s = localStore(null);
    await s.savePlayer({ nickname: "Zé", dotaAccountId: 555, photo: null, hero: null, description: null });
    await expect(
      s.savePlayer({ nickname: "Outro", dotaAccountId: 555, photo: null, hero: null, description: null }),
    ).rejects.toThrow(/ID do Dota/);

    const ze = (await s.load()).players.find((p) => p.nickname === "Zé")!;
    const { matchId: _ignored, ...row } = S("x", ze.id, "radiant", 1, 1, 1);
    void _ignored;
    await s.addMatch({ ...M("x", "radiant", "2026-12-01"), externalMatchId: "8000000001" }, [row]);
    await expect(
      s.addMatch({ ...M("y", "radiant", "2026-12-01"), externalMatchId: "8000000001" }, [row]),
    ).rejects.toThrow(/já foi cadastrada/);

    const loaded = await s.load();
    expect(loaded.stats).toHaveLength(1);
    await s.deleteMatch(loaded.matches[0].id);
    const after = await s.load();
    expect(after.matches).toHaveLength(0);
    expect(after.stats).toHaveLength(0);
  });
});
