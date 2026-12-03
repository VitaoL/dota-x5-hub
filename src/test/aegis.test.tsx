import { act, cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => {
  let release: () => void = () => {};
  const gate = new Promise<void>((r) => {
    release = r;
  });
  const handle = {
    start: vi.fn(),
    stop: vi.fn(),
    setPointer: vi.fn(),
    resize: vi.fn(),
    dispose: vi.fn(),
  };
  const createAegis = vi.fn((_c?: unknown, _o?: unknown) => handle);
  return { gate, release: () => release(), handle, createAegis };
});

vi.mock("@/components/aegis/aegis-three", async () => {
  await h.gate;
  return { createAegis: h.createAegis };
});

import { AegisScene } from "@/components/aegis/AegisScene";

const fakeGl = { getExtension: () => null };

describe("AegisScene", () => {
  beforeEach(() => {
    h.createAegis.mockClear();
    Object.values(h.handle).forEach((f) => f.mockClear());
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("fica no fallback quando getContext devolve null (sem WebGL)", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const { container } = render(<AegisScene />);
    expect(container.querySelector("svg")).not.toBeNull();
    await new Promise((r) => setTimeout(r, 400));
    expect(h.createAegis).not.toHaveBeenCalled();
    expect(container.querySelector("[data-aegis]")?.getAttribute("data-aegis")).toBe("fallback");
  });

  it("desmontar antes do import resolver não cria cena nem deixa listeners/rAF", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(fakeGl as never);
    const raf = vi.spyOn(window, "requestAnimationFrame");
    const add = vi.spyOn(document, "addEventListener");
    const remove = vi.spyOn(document, "removeEventListener");
    const { unmount, container } = render(<AegisScene />);
    await waitFor(() => expect(container.querySelector("[data-aegis]")?.getAttribute("data-aegis")).toBe("loading"), {
      timeout: 2000,
    });
    unmount();
    await act(async () => {
      h.release();
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(h.createAegis).not.toHaveBeenCalled();
    expect(raf).not.toHaveBeenCalled();
    const added = add.mock.calls.filter((c) => c[0] === "visibilitychange").length;
    const removed = remove.mock.calls.filter((c) => c[0] === "visibilitychange").length;
    expect(removed).toBe(added);
  });

  it("depois de carregar, inicia a cena e desmontar chama stop + dispose", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(fakeGl as never);
    h.release();
    const { unmount } = render(<AegisScene align="right" />);
    await waitFor(() => expect(h.createAegis).toHaveBeenCalledTimes(1), { timeout: 2000 });
    expect(h.createAegis.mock.calls[0]?.[1]).toMatchObject({ align: "right" });
    expect(h.handle.start).toHaveBeenCalled();
    unmount();
    expect(h.handle.dispose).toHaveBeenCalledTimes(1);
  });
});

describe("computeFit (enquadramento do modelo)", () => {
  // O módulo real é mockado acima; importa a implementação de verdade só para o helper puro.
  it("centraliza na caixa e escala pelo eixo mais restritivo", async () => {
    const { computeFit } = await vi.importActual<typeof import("@/components/aegis/aegis-three")>(
      "@/components/aegis/aegis-three",
    );
    const fit = { height: 3, width: 3 };
    const a = computeFit({ x: -0.93, y: 0, z: -0.25 }, { x: 0.94, y: 1.85, z: 0.23 }, fit);
    expect(a.center.x).toBeCloseTo(0.005);
    expect(a.center.y).toBeCloseTo(0.925);
    expect(a.scale).toBeCloseTo(3 / 1.87, 5); // largura é o limite (1.87 > 1.85)
    const b = computeFit({ x: -1, y: 0, z: 0 }, { x: 1, y: 4, z: 0 }, fit);
    expect(b.scale).toBeCloseTo(0.75, 5); // altura é o limite
  });
});
