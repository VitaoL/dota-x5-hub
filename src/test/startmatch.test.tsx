import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const toastMock = vi.hoisted(() => ({ error: vi.fn(), success: vi.fn() }));
vi.mock("sonner", () => ({ toast: toastMock }));

import { StartMatch } from "@/pages/StartMatch";

describe("StartMatch aceitar", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("abre o convite sem passar noopener e não mostra o toast de bloqueio", async () => {
    const fake = { opener: "x" } as unknown as Window;
    const open = vi.spyOn(window, "open").mockReturnValue(fake);
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });

    const { getByText } = render(<StartMatch />);
    fireEvent.click(getByText(/aceitar/i));

    await waitFor(() => expect(toastMock.success).toHaveBeenCalled());
    expect(open.mock.calls[0]).toHaveLength(2);
    expect(fake.opener).toBeNull();
    expect(toastMock.error).not.toHaveBeenCalled();
  });

  it("avisa só quando o navegador realmente bloqueou", async () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockRejectedValue(new Error("no")) } });

    const { getByText } = render(<StartMatch />);
    fireEvent.click(getByText(/aceitar/i));

    await waitFor(() => expect(toastMock.error).toHaveBeenCalledWith(expect.stringContaining("bloqueou")));
  });
});
