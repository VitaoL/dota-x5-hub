import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchAllPages, localStore } from "@/lib/store";

const rows = (n: number, start = 0) => Array.from({ length: n }, (_, i) => start + i);
const fake = (all: number[]) =>
  vi.fn(async (from: number, to: number) => ({ data: all.slice(from, to + 1), error: null }));

describe("fetchAllPages", () => {
  it("junta todas as páginas e para na página curta", async () => {
    const page = fake(rows(25));
    expect(await fetchAllPages(page, 10)).toEqual(rows(25));
    expect(page.mock.calls).toEqual([[0, 9], [10, 19], [20, 29]]);
  });

  it("com total múltiplo do tamanho, pede uma página extra vazia", async () => {
    const page = fake(rows(20));
    expect(await fetchAllPages(page, 10)).toEqual(rows(20));
    expect(page).toHaveBeenCalledTimes(3);
  });

  it("tabela vazia faz uma só chamada", async () => {
    const page = fake([]);
    expect(await fetchAllPages(page, 10)).toEqual([]);
    expect(page).toHaveBeenCalledTimes(1);
  });

  it("propaga o erro do servidor", async () => {
    const page = vi.fn(async () => ({ data: null, error: { message: "falhou" } }));
    await expect(fetchAllPages(page, 10)).rejects.toThrow("falhou");
  });
});

const baseMatch = {
  externalMatchId: "",
  title: "X5",
  playedAt: "2026-12-06",
  durationSec: 1800,
  winner: "radiant" as const,
  radiantScore: 30,
  direScore: 20,
};
const memoryStorage = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  } as unknown as Storage;
};
const emptyLocal = () => localStore(memoryStorage(), { seed: () => ({ players: [], matches: [], stats: [] }) });

describe("localStore.addMatch duplicados", () => {
  it("IDs vazios não colidem entre si", async () => {
    const s = emptyLocal();
    await s.addMatch({ ...baseMatch, source: "print" }, []);
    await s.addMatch({ ...baseMatch, source: "print" }, []);
    expect((await s.load()).matches).toHaveLength(2);
  });

  it("mesmo ID não vazio colide", async () => {
    const s = emptyLocal();
    await s.addMatch({ ...baseMatch, externalMatchId: "123" }, []);
    await expect(s.addMatch({ ...baseMatch, externalMatchId: "123" }, [])).rejects.toThrow("já foi cadastrada");
  });

  it("mesma impressão digital colide, mesmo sem ID", async () => {
    const s = emptyLocal();
    await s.addMatch({ ...baseMatch, source: "print", printFingerprint: "p:1" }, []);
    await expect(
      s.addMatch({ ...baseMatch, source: "print", printFingerprint: "p:1" }, []),
    ).rejects.toThrow("já foi cadastrada");
  });

  it("impressões digitais diferentes não colidem", async () => {
    const s = emptyLocal();
    await s.addMatch({ ...baseMatch, source: "print", printFingerprint: "p:1" }, []);
    await s.addMatch({ ...baseMatch, source: "print", printFingerprint: "p:2" }, []);
    expect((await s.load()).matches).toHaveLength(2);
  });
});

describe("supabaseStore.addMatch", () => {
  async function setup(insertError: { message: string; code?: string } | null = null) {
    vi.resetModules();
    const inserts: Record<string, unknown>[] = [];
    const from = (table: string) => ({
      insert: (row: unknown) => {
        if (table === "matches") inserts.push(row as Record<string, unknown>);
        const res = { data: null, error: table === "matches" ? insertError : null };
        return Object.assign(Promise.resolve(res), {
          select: () => ({ single: async () => ({ data: { id: "m1" }, error: insertError }) }),
        });
      },
    });
    vi.doMock("@/lib/supabase", () => ({ supabase: { from } }));
    const mod = await import("@/lib/store");
    return { store: mod.store, inserts };
  }
  afterEach(() => vi.doUnmock("@/lib/supabase"));

  it("print sem ID grava external_match_id null, source e fingerprint", async () => {
    const { store, inserts } = await setup();
    await store.addMatch({ ...baseMatch, source: "print", printFingerprint: "p:1" }, []);
    expect(inserts[0]).toMatchObject({ external_match_id: null, source: "print", print_fingerprint: "p:1" });
  });

  it("importação por ID não envia as colunas novas", async () => {
    const { store, inserts } = await setup();
    await store.addMatch({ ...baseMatch, externalMatchId: "42" }, []);
    expect(inserts[0].external_match_id).toBe(42);
    expect(inserts[0]).not.toHaveProperty("source");
    expect(inserts[0]).not.toHaveProperty("print_fingerprint");
  });

  it("violação única vira mensagem de duplicada", async () => {
    const { store } = await setup({ message: "dup", code: "23505" });
    await expect(store.addMatch({ ...baseMatch, source: "print", printFingerprint: "p:1" }, [])).rejects.toThrow(
      "Essa partida já foi cadastrada.",
    );
  });
});
