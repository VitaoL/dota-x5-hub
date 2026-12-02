import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import App from "@/App";

describe("ProductTour — Opens ONLY when clicking Dúvida", () => {
  it("stays closed on load and opens guided spotlight when clicking Dúvida", () => {
    render(<App />);

    // Must NOT auto-open on initial render
    expect(
      screen.queryByRole("dialog", { name: /Tour Guiado Dota X5 Hub/i }),
    ).not.toBeInTheDocument();

    // Opens Step 1 when clicking Dúvida in the header
    fireEvent.click(screen.getByRole("button", { name: /^Dúvida$/i }));
    expect(screen.getByRole("dialog", { name: /Tour Guiado Dota X5 Hub/i })).toBeInTheDocument();
    expect(screen.getByText(/1\. Classificação Geral & Perfis do X5/i)).toBeInTheDocument();

    // Advance to Step 2 (How to get Steam32 / Friend ID)
    fireEvent.click(screen.getByRole("button", { name: /Próximo/i }));
    expect(screen.getByText(/2\. Como pegar o SEU ID para a OpenDota API/i)).toBeInTheDocument();
    expect(screen.getByText(/Expor dados públicos de partidas/i)).toBeInTheDocument();

    // Advance to Step 3 (How to get Match ID — also auto-switches tab to matches!)
    fireEvent.click(screen.getByRole("button", { name: /Próximo/i }));
    expect(screen.getByText(/3\. Como copiar o ID da Partida \(Match ID\)/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Copiar ID da Partida/i).length).toBeGreaterThanOrEqual(2);

    // Close tour
    fireEvent.click(screen.getByRole("button", { name: /Fechar tour guiado/i }));
    expect(
      screen.queryByRole("dialog", { name: /Tour Guiado Dota X5 Hub/i }),
    ).not.toBeInTheDocument();
  });
});
