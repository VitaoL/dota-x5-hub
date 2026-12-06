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

const glb = () => Promise.resolve(new Response(new ArrayBuffer(8), { status: 200 }));

describe("AegisScene", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn(glb));
    h.createAegis.mockClear();
    Object.values(h.handle).forEach((f) => f.mockClear());
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("fica no fallback quando getContext devolve null (sem WebGL)", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const { container } = render(<AegisScene />);
    // Só atmosfera (brilho + brasas): nenhum brasão/escudo em SVG.
    expect(container.querySelector("svg")).toBeNull();
    expect(container.querySelector("path")).toBeNull();
    expect(container.querySelector(".aegis-fb-glow")).not.toBeNull();
    expect(container.querySelectorAll(".aegis-fb-ember").length).toBeGreaterThan(0);
    await new Promise((r) => setTimeout(r, 400));
    expect(fetch).not.toHaveBeenCalled();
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

  it("desmontar durante o download aborta o fetch e não cria cena", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(fakeGl as never);
    let signal: AbortSignal | undefined;
    vi.stubGlobal(
      "fetch",
      vi.fn((_u: unknown, init?: RequestInit) => {
        signal = init?.signal ?? undefined;
        return new Promise<Response>(() => {});
      }),
    );
    const { unmount } = render(<AegisScene />);
    await waitFor(() => expect(signal).toBeDefined());
    expect(signal?.aborted).toBe(false);
    unmount();
    expect(signal?.aborted).toBe(true);
    expect(h.createAegis).not.toHaveBeenCalled();
  });

  it("falha no GLB (404) mantém só o brilho e nunca cria a cena", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(fakeGl as never);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("", { status: 404 }))));
    h.release();
    const { container } = render(<AegisScene />);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 50));
    expect(h.createAegis).not.toHaveBeenCalled();
    expect(container.querySelector("[data-aegis]")?.getAttribute("data-aegis")).toBe("fallback");
    expect(container.querySelector("svg")).toBeNull();
  });

  it("onError síncrono dentro de createAegis descarta o handle e não liga listeners", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(fakeGl as never);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    h.createAegis.mockImplementationOnce((_c?: unknown, o?: unknown) => {
      (o as { onError: (e: unknown) => void }).onError(new Error("GLB inválido"));
      return h.handle;
    });
    const add = vi.spyOn(window, "addEventListener");
    h.release();
    const { container } = render(<AegisScene />);
    await waitFor(() => expect(h.createAegis).toHaveBeenCalledTimes(1), { timeout: 2000 });
    await new Promise((r) => setTimeout(r, 20));
    expect(h.handle.dispose).toHaveBeenCalledTimes(1);
    expect(h.handle.start).not.toHaveBeenCalled();
    expect(add.mock.calls.filter((c) => c[0] === "pointermove").length).toBe(0);
    expect(container.querySelector("[data-aegis]")?.getAttribute("data-aegis")).toBe("fallback");
  });

  it("depois de carregar, inicia a cena com o GLB baixado e desmontar chama dispose", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(fakeGl as never);
    h.release();
    const { unmount } = render(<AegisScene align="right" />);
    await waitFor(() => expect(h.createAegis).toHaveBeenCalledTimes(1), { timeout: 2000 });
    expect(h.createAegis.mock.calls[0]?.[1]).toMatchObject({ align: "right" });
    expect((h.createAegis.mock.calls[0]?.[1] as { modelData: unknown }).modelData).toBeInstanceOf(ArrayBuffer);
    expect(fetch).toHaveBeenCalledTimes(1);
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
