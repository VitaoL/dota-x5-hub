import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { useRef } from "react";
import { useInView } from "@/lib/fx";
import { CountUp } from "@/components/broadcast/CountUp";
import { TeamBar } from "@/components/broadcast/TeamBar";
import { Streak } from "@/components/broadcast/ResultPips";
import { Reveal } from "@/components/broadcast/Reveal";
import { Ticker } from "@/components/broadcast/Ticker";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function stubReducedMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

function Probe() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  return <div ref={ref}>{inView ? "dentro" : "fora"}</div>;
}

describe("useInView", () => {
  it("sem IntersectionObserver já começa visível", () => {
    vi.stubGlobal("IntersectionObserver", undefined);
    render(<Probe />);
    expect(screen.getByText("dentro")).toBeTruthy();
  });
});

describe("CountUp", () => {
  it("com movimento reduzido mostra o valor final direto", () => {
    stubReducedMotion(true);
    render(<CountUp value={42} />);
    expect(screen.getByText("42")).toBeTruthy();
  });
  it("respeita format e decimals", () => {
    stubReducedMotion(true);
    render(<CountUp value={3.14159} decimals={2} />);
    expect(screen.getByText("3.14")).toBeTruthy();
  });
});

describe("TeamBar", () => {
  it("0 x 0 fica neutro 50/50 e tem aria-label", () => {
    render(<TeamBar radiant={0} dire={0} />);
    const bar = screen.getByRole("img");
    expect(bar.getAttribute("aria-label")).toBe("Radiant 0 x 0 Dire");
    expect(bar.getAttribute("data-neutral")).toBe("true");
    expect((screen.getByRole("img").firstElementChild as HTMLElement).style.width).toBe("50%");
  });
  it("divide proporcional e usa label/format", () => {
    render(<TeamBar radiant={30} dire={10} label="Abates" format={(n) => `${n}k`} />);
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe("Abates: Radiant 30k x 10k Dire");
    expect((screen.getByRole("img").firstElementChild as HTMLElement).style.width).toBe("75%");
  });
});

describe("Streak", () => {
  it("só aparece com 2+ vitórias ou 3+ derrotas", () => {
    expect(render(<Streak kind="win" count={1} />).container.innerHTML).toBe("");
    expect(render(<Streak kind="loss" count={2} />).container.innerHTML).toBe("");
    render(<Streak kind="win" count={3} />);
    expect(screen.getByText(/3 vitórias seguidas/)).toBeTruthy();
  });
});

describe("Reveal / Ticker visíveis sem animação", () => {
  it("Reveal com movimento reduzido renderiza os filhos", () => {
    stubReducedMotion(true);
    render(<Reveal>conteúdo</Reveal>);
    expect(screen.getByText("conteúdo")).toBeTruthy();
  });
  it("Ticker com movimento reduzido lista só os 3 primeiros", () => {
    stubReducedMotion(true);
    const items = ["a", "b", "c", "d"].map((id) => ({ id, content: `item-${id}` }));
    render(<Ticker items={items} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByText("item-d")).toBeNull();
  });
});
