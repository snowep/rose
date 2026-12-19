// @vitest-environment jsdom
import DiagnosticsPage from "@/app/diagnostics/page";
import { useClaudeCodeStatus } from "@/hooks/useClaudeCodeStatus";
import "@testing-library/jest-dom/vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useClaudeCodeStatus", () => ({
  useClaudeCodeStatus: vi.fn(),
}));

const mockUseClaudeCodeStatus = vi.mocked(useClaudeCodeStatus);

const baseReturn = {
  status: "connected" as const,
  version: "1.52.0",
  error: null,
  lastChecked: "2026-12-08T10:00:00.000Z",
  lastSuccessfulCheck: "2026-12-08T09:55:00.000Z",
  isChecking: false,
  refetch: vi.fn(),
  verify: vi.fn(),
};

beforeEach(() => {
  vi.clearAllMocks();
  mockUseClaudeCodeStatus.mockReturnValue({ ...baseReturn });
});

afterEach(() => {
  vi.resetAllMocks();
});

describe("DiagnosticsPage", () => {
  it("renders connection status, CLI version, result and check times", () => {
    render(<DiagnosticsPage />);

    expect(screen.getByText("Diagnostics")).toBeInTheDocument();
    expect(screen.getByTitle("Claude Code: connected")).toBeInTheDocument();
    expect(screen.getByText("Pass")).toBeInTheDocument();
    expect(screen.getByText(/1\.52\.0/)).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument(); // error explanation empty
    expect(screen.getByText(/2026/)).toBeInTheDocument(); // last check times render the real timestamps
    expect(screen.queryByText("Never")).not.toBeInTheDocument();
  });

  it("shows Fail, the real error explanation and n/a version when disconnected", () => {
    mockUseClaudeCodeStatus.mockReturnValue({
      ...baseReturn,
      status: "disconnected",
      version: null,
      error: "spawn claude ENOENT",
    });

    render(<DiagnosticsPage />);

    expect(screen.getByText("Fail")).toBeInTheDocument();
    expect(screen.getByText("spawn claude ENOENT")).toBeInTheDocument();
    expect(screen.getByText("CLI version n/a")).toBeInTheDocument();
    expect(screen.getByTitle("Claude Code: disconnected")).toBeInTheDocument();
  });

  it("shows Never when no successful check has happened yet", () => {
    mockUseClaudeCodeStatus.mockReturnValue({
      ...baseReturn,
      lastSuccessfulCheck: null,
      lastChecked: null,
    });

    render(<DiagnosticsPage />);

    expect(screen.getByText("Never")).toBeInTheDocument();
  });

  it("disables the rerun button while a check is in flight", () => {
    mockUseClaudeCodeStatus.mockReturnValue({ ...baseReturn, isChecking: true });

    render(<DiagnosticsPage />);

    expect(screen.getByRole("button", { name: /Checking…/ })).toBeDisabled();
  });

  it("calls refetch when the user reruns the diagnostic", async () => {
    const refetch = vi.fn();
    mockUseClaudeCodeStatus.mockReturnValue({ ...baseReturn, refetch });

    render(<DiagnosticsPage />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Rerun diagnostic/ }));
    });

    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
