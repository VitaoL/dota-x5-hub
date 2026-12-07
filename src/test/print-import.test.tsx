import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Match, X5Data } from "@/lib/store";

const toastMock = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn(), warning: vi.fn() }));
vi.mock("sonner", () => ({ toast: toastMock }));

const NAMES = ["Anti-Mage", "Axe", "Bane", "Bloodseeker", "Crystal Maiden", "Drow Ranger", "Earthshaker", "Juggernaut", "Mirana", "Morphling"];
const HEROES = Object.fromEntries(NAMES.map((name, i) => [i + 1, { id: i + 1, name, img: null, slug: null }]));

const mountState = vi.hoisted(() => ({ mounted: true }));

const heroesState = vi.hoisted(() => ({
  data: undefined as unknown,
  isLoading: false,
  isError: false,
  isFetching: false,
  refetch: vi.fn(),
}));

vi.mock("@/lib/hooks", () => ({
  useHeroes: () => heroesState,
  useX5Mutation: (fn: (arg: unknown) => Promise<void>) => ({
    isPending: false,
    // Como o TanStack Query v5: a mutação sempre roda; os callbacks do mutate só valem com o componente montado.
    mutate: (arg: unknown, opts?: { onSuccess?: () => void; onError?: (e: Error) => void }) => {
      fn(arg).then(
        () => {
          if (mountState.mounted) opts?.onSuccess?.();
        },
        (e) => {
          if (mountState.mounted) opts?.onError?.(e);
        },
      );
    },
  }),
}));

const api = vi.hoisted(() => ({
  printImportAvailable: vi.fn(() => true),
  extractScoreboard: vi.fn(),
  refreshSteamNames: vi.fn(),
  loadAliases: vi.fn(),
  saveConfirmedAliases: vi.fn(),
  toImportError: vi.fn(async (e: unknown) => (e instanceof Error ? e : new Error("x"))),
}));
vi.mock("@/lib/scoreboard/api", () => api);
vi.mock("@/lib/scoreboard/image", () => ({
  MAX_IMAGES: 3,
  prepareImages: vi.fn(async (files: unknown[]) => files.map(() => ({ mediaType: "image/jpeg", data: "AAAA", width: 1, height: 1 }))),
}));

const fetchMatch = vi.hoisted(() => vi.fn());
vi.mock("@/lib/opendota", async (orig) => ({ ...(await orig<typeof import("@/lib/opendota")>()), fetchMatch }));

import { store } from "@/lib/store";
import { PrintImport } from "@/components/import/PrintImport";
import { Matches } from "@/pages/Matches";

const hubPlayers = ["p1", "p2", "p3", "p4"].map((id, i) => ({
  id,
  nickname: ["Zeusinho", "Velhinho", "Brutalidade", "Outro"][i],
  dotaAccountId: null,
  photo: null,
  hero: null,
  description: null,
}));

function row(team: "radiant" | "dire", position: number, name: string, heroId: number, over: Record<string, unknown> = {}) {
  return {
    team, position, name, nameTruncated: false, nameConfidence: "high", hero: NAMES[heroId - 1],
    level: 20, kills: team === "radiant" ? 5 : 3, deaths: 2, assists: 4, netWorth: 15000, lastHits: 200, denies: 10,
    gpm: 500, xpm: 600, heroDamage: 20000, towerDamage: 3000, healing: 0, uncertain: [], ...over,
  };
}

function scoreboard() {
  const names = ["Zeus Master", "OldNick", "Brutalidadee", "Stranger1", "Stranger2", "Stranger3", "Stranger4", "Stranger5", "Stranger6", "Stranger7"];
  const players = names.map((n, i) =>
    row(i < 5 ? "radiant" : "dire", (i % 5) + 1, n, i + 1, i === 0 ? { xpm: null } : {}),
  );
  return {
    extraction: { matchId: null, durationSec: 2400, radiantScore: 25, direScore: 15, winner: "radiant", headerUncertain: [], notes: null, players },
    model: "m",
    usage: { inputTokens: 1, outputTokens: 1 },
  };
}

function dataWith(matches: Match[] = []): X5Data {
  return { players: hubPlayers, matches, stats: [] };
}

async function openPrintAndRead() {
  // A aba "Por print" está escondida em Partidas (PRINT_COM_SERVIDOR); o componente é testado direto.
  const utils = render(<PrintImport data={dataWith()} />);
  const input = await screen.findByTestId("print-file-input");
  fireEvent.change(input, { target: { files: [new File(["x"], "a.png", { type: "image/png" })] } });
  fireEvent.click(screen.getByRole("button", { name: /Ler placar/ }));
  await screen.findByText("Nome exato");
  return utils;
}

describe("importar por print", () => {
  beforeEach(() => {
    mountState.mounted = true;
    Object.assign(heroesState, { data: HEROES, isLoading: false, isError: false, isFetching: false });
    URL.createObjectURL = vi.fn(() => "blob:test");
    URL.revokeObjectURL = vi.fn();
    api.printImportAvailable.mockReturnValue(true);
    api.refreshSteamNames.mockResolvedValue({ players: [{ playerId: "p1", error: null }] });
    api.loadAliases.mockResolvedValue([
      { playerId: "p1", alias: "Zeus Master", source: "steam_current", seenAt: "" },
      { playerId: "p2", alias: "OldNick", source: "steam_history", seenAt: "" },
    ]);
    api.extractScoreboard.mockResolvedValue(scoreboard());
    api.saveConfirmedAliases.mockResolvedValue(undefined);
    vi.spyOn(store, "addMatch").mockResolvedValue(undefined);
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("no modo local mostra o aviso", () => {
    api.printImportAvailable.mockReturnValue(false);
    render(<PrintImport data={dataWith()} />);
    expect(screen.getByText(/precisa do servidor do site/)).toBeTruthy();
  });

  it("mostra as linhas e as etiquetas de confiança", async () => {
    await openPrintAndRead();
    expect(screen.getByText("Nome exato")).toBeTruthy();
    expect(screen.getByText("Nome antigo")).toBeTruthy();
    expect(screen.getByText(/Parecido — confira/)).toBeTruthy();
    expect(screen.getAllByText("Sem par").length).toBeGreaterThan(0);
    expect(screen.getByText("Stranger7")).toBeTruthy();
  });

  it("bloqueia o salvamento com campo obrigatório vazio e libera ao preencher", async () => {
    await openPrintAndRead();
    const save = screen.getByRole("button", { name: "Salvar no mural" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(screen.getByText(/Faltam números de Zeus Master: XPM/)).toBeTruthy();
    expect(screen.getByText(/Faltam xpm — manda o print da parte da direita/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("XPM de Zeus Master"), { target: { value: "610" } });
    expect((screen.getByRole("button", { name: "Salvar no mural" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("salva como print e depois lembra os nomes", async () => {
    await openPrintAndRead();
    fireEvent.change(screen.getByLabelText("XPM de Zeus Master"), { target: { value: "610" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar no mural" }));
    await waitFor(() => expect(api.saveConfirmedAliases).toHaveBeenCalled());
    const [match, stats] = vi.mocked(store.addMatch).mock.calls[0];
    expect(match.source).toBe("print");
    expect(stats).toHaveLength(3);
    const pairs = api.saveConfirmedAliases.mock.calls[0][0] as { playerId: string; alias: string }[];
    expect(pairs).toContainEqual({ playerId: "p1", alias: "Zeus Master" });
    expect(vi.mocked(store.addMatch).mock.invocationCallOrder[0]).toBeLessThan(api.saveConfirmedAliases.mock.invocationCallOrder[0]);
  });

  it("lembra os nomes mesmo se a tela for fechada logo após salvar", async () => {
    const { unmount } = await openPrintAndRead();
    fireEvent.change(screen.getByLabelText("XPM de Zeus Master"), { target: { value: "610" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar no mural" }));
    mountState.mounted = false;
    unmount();
    await waitFor(() => expect(api.saveConfirmedAliases).toHaveBeenCalled());
    const pairs = api.saveConfirmedAliases.mock.calls[0][0] as { playerId: string; alias: string }[];
    expect(pairs).toContainEqual({ playerId: "p1", alias: "Zeus Master" });
  });

  it("avisa quando a lista de heróis não carrega e deixa tentar de novo", async () => {
    Object.assign(heroesState, { data: undefined, isError: true });
    await openPrintAndRead();
    expect(screen.getByText("Não deu pra carregar a lista de heróis da OpenDota. Tenta de novo daqui a pouco.")).toBeTruthy();
    expect(screen.getByText("Lido no print: Anti-Mage")).toBeTruthy();
    expect(screen.getAllByText("Herói não identificado").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: /Tentar de novo/ }));
    expect(heroesState.refetch).toHaveBeenCalled();
  });

  it("impressão digital repetida bloqueia o salvamento", async () => {
    const dup = { id: "m1", externalMatchId: "", title: "x", playedAt: "2026-01-01", durationSec: 2400, winner: "radiant", radiantScore: 25, direScore: 15, createdAt: "", printFingerprint: "p:2400:25-15:1,2,3,4,5:6,7,8,9,10" } as Match;
    render(<PrintImport data={dataWith([dup])} />);
    fireEvent.change(await screen.findByTestId("print-file-input"), { target: { files: [new File(["x"], "a.png", { type: "image/png" })] } });
    fireEvent.click(screen.getByRole("button", { name: /Ler placar/ }));
    await screen.findByText("Nome exato");
    fireEvent.change(screen.getByLabelText("XPM de Zeus Master"), { target: { value: "610" } });
    expect(screen.getByText(/já está no mural/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Salvar no mural" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("importar por Match ID (sem regressão)", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("continua sendo o modo padrão e busca a partida", async () => {
    fetchMatch.mockResolvedValue({
      matchId: 8012345678, playedAt: "2026-12-01", durationSec: 2000, winner: "dire", radiantScore: 10, direScore: 30,
      players: [{ slot: 0, team: "radiant", accountId: null, personaName: "Fulano", heroId: 1, kills: 1, deaths: 1, assists: 1, gpm: 1, xpm: 1, heroDamage: 1, towerDamage: 1, netWorth: 1 }],
    });
    render(<Matches data={dataWith()} isAdmin />);
    // A aba "Por print" (servidor) fica escondida até o Supabase ser instalado.
    expect(screen.queryByRole("button", { name: "Por print" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Match ID ou link da OpenDota"), { target: { value: "8012345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    await screen.findByText(/ligados pelo ID do Dota/);
    expect(fetchMatch).toHaveBeenCalledWith("8012345678");
  });

  it("quem já foi escolhido num slot some da lista dos outros", async () => {
    const mp = (slot: number, personaName: string) => ({
      slot, team: slot < 128 ? "radiant" : "dire", accountId: null, personaName, heroId: 1,
      kills: 1, deaths: 1, assists: 1, gpm: 1, xpm: 1, heroDamage: 1, towerDamage: 1, netWorth: 1,
    });
    fetchMatch.mockResolvedValue({
      matchId: 8012345678, playedAt: "2026-12-01", durationSec: 2000, winner: "dire", radiantScore: 10, direScore: 30,
      players: [mp(0, "Fulano"), mp(128, "Ciclano")],
    });
    render(<Matches data={dataWith()} isAdmin />);
    fireEvent.change(screen.getByLabelText("Match ID ou link da OpenDota"), { target: { value: "8012345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    await screen.findByText(/ligados pelo ID do Dota/);

    const opcoes = (el: HTMLElement) => Array.from((el as HTMLSelectElement).options).map((o) => o.textContent);
    const [primeiro, segundo] = screen.getAllByRole("combobox");
    expect(opcoes(segundo)).toContain("Zeusinho");
    fireEvent.change(primeiro, { target: { value: "p1" } });
    expect(opcoes(screen.getAllByRole("combobox")[1])).not.toContain("Zeusinho");
    expect(opcoes(screen.getAllByRole("combobox")[0])).toContain("Zeusinho");
  });
});
