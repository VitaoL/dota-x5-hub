import { describe, expect, it, vi } from "vitest";
import { fetchAllPages } from "@/lib/store";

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
