import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Player } from "@/lib/store";

const api = vi.hoisted(() => ({
  printImportAvailable: vi.fn(() => false),
  loadAliases: vi.fn(async () => [] as unknown[]),
  saveConfirmedAliases: vi.fn(async () => undefined),
}));
vi.mock("@/lib/scoreboard/api", () => api);

const fetchPersonaName = vi.hoisted(() => vi.fn<(id: number) => Promise<string | null>>());
vi.mock("@/lib/opendota", () => ({ fetchPersonaName }));

import { carregarNomes, guardarConfirmados, nomesConfirmados, nomesSteam } from "@/lib/placar-nomes";

const p = (id: string, dotaAccountId: number | null): Player => ({ id, nickname: id, dotaAccountId, photo: null, hero: null, description: null });

// Storage em memória (o Node pode esconder o localStorage do jsdom).
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  };
}

describe("nomes para ligar o print", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", memoryStorage());
    Object.defineProperty(window, "localStorage", { value: globalThis.localStorage, configurable: true });
    api.printImportAvailable.mockReturnValue(false);
  });
  afterEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("busca o nome atual da Steam só de quem tem ID e guarda por 6 h", async () => {
    fetchPersonaName.mockImplementation(async (id) => (id === 111 ? "Peluchin" : null));
    const players = [p("a", 111), p("b", 222), p("c", null)];
    const agora = 1_000_000;

    expect(await nomesSteam(players, agora)).toEqual([{ playerId: "a", alias: "Peluchin", source: "steam_current" }]);
    expect(fetchPersonaName).toHaveBeenCalledTimes(2);

    // Dentro de 6 h: "a" vem do cache; "b" (sem nome) tenta de novo.
    fetchPersonaName.mockClear();
    await nomesSteam(players, agora + 60_000);
    expect(fetchPersonaName.mock.calls.map((c) => c[0])).toEqual([222]);

    // Depois de 6 h busca de novo; se a OpenDota falhar, o nome guardado continua valendo.
    fetchPersonaName.mockReset();
    fetchPersonaName.mockResolvedValue(null);
    expect(await nomesSteam(players, agora + 7 * 3600_000)).toEqual([{ playerId: "a", alias: "Peluchin", source: "steam_current" }]);
  });

  it("guarda os nomes confirmados sem repetir e devolve como 'confirmed'", async () => {
    await guardarConfirmados([{ playerId: "a", alias: " Mago " }, { playerId: "a", alias: "Mago" }, { playerId: "b", alias: "" }]);
    await guardarConfirmados([{ playerId: "a", alias: "Mago" }]);
    expect(nomesConfirmados()).toEqual([{ playerId: "a", alias: "Mago", source: "confirmed" }]);
    expect(api.saveConfirmedAliases).not.toHaveBeenCalled();
  });

  it("com o Supabase do print instalado, também lê e grava no banco (e ignora falha)", async () => {
    api.printImportAvailable.mockReturnValue(true);
    api.loadAliases.mockResolvedValue([{ playerId: "a", alias: "NomeAntigo", source: "steam_history", seenAt: "" }]);
    fetchPersonaName.mockResolvedValue(null);
    const nomes = await carregarNomes([p("a", 1), p("b", null)]);
    expect(nomes).toContainEqual(expect.objectContaining({ playerId: "a", alias: "NomeAntigo" }));

    api.saveConfirmedAliases.mockRejectedValueOnce(new Error("relation player_aliases does not exist"));
    await expect(guardarConfirmados([{ playerId: "a", alias: "Mago" }])).resolves.toBeUndefined();
    expect(nomesConfirmados()).toHaveLength(1);
  });

  it("sem migration no banco, carregarNomes segue com o que tem", async () => {
    api.printImportAvailable.mockReturnValue(true);
    api.loadAliases.mockRejectedValue(new Error("relation player_aliases does not exist"));
    fetchPersonaName.mockResolvedValue("Zeus");
    expect(await carregarNomes([p("a", 1)])).toEqual([{ playerId: "a", alias: "Zeus", source: "steam_current" }]);
  });
});
