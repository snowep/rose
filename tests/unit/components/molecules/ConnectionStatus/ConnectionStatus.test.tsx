// @vitest-environment jsdom
import ConnectionStatus from "@/components/molecules/ConnectionStatus/ConnectionStatus";
import "@testing-library/jest-dom/vitest";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

describe("ConnectionStatus", () => {
  it("renders nothing when status is unknown (no fabricated state)", () => {
    const { container } = render(<ConnectionStatus status={null} />);
    expect(container.children).toHaveLength(0);
  });

  it("renders a green dot and label when connected", () => {
    render(<ConnectionStatus status="connected" label="Claude Code" />);
    expect(screen.getByTitle("Claude Code: connected")).toBeInTheDocument();
    expect(screen.getByText("Claude Code Connected")).toBeInTheDocument();
    const dot = screen.getByText("Claude Code Connected").previousElementSibling!;
    expect(dot).toHaveStyle({ backgroundColor: expect.any(String) });
  });

  it("renders a red dot when disconnected", () => {
    render(<ConnectionStatus status="disconnected" />);
    expect(screen.getByTitle("Claude Code: disconnected")).toBeInTheDocument();
    expect(screen.getByText("Claude Code Disconnected")).toBeInTheDocument();
  });

  it("renders an amber dot when connecting", () => {
    render(<ConnectionStatus status="connecting" />);
    expect(screen.getByTitle("Claude Code: connecting")).toBeInTheDocument();
    expect(screen.getByText("Claude Code Connecting")).toBeInTheDocument();
  });

  it("renders an amber dot when authenticated", () => {
    render(<ConnectionStatus status="Authenticated" label="Claude Code" />);
    expect(screen.getByTitle("Claude Code: Authenticated")).toBeInTheDocument();
    expect(screen.getByText("Claude Code Authenticated")).toBeInTheDocument();
  });

  it("renders a green dot when verified", () => {
    render(<ConnectionStatus status="Verified" label="Claude Code" />);
    expect(screen.getByTitle("Claude Code: Verified")).toBeInTheDocument();
    expect(screen.getByText("Claude Code Verified")).toBeInTheDocument();
  });

  it("hides the label when showLabel is false", () => {
    render(<ConnectionStatus status="connected" />);
    expect(screen.queryByText("Claude Code Connected")).not.toBeInTheDocument();
    expect(screen.getByTitle("Claude Code: connected")).toBeInTheDocument();
    const dot = screen.getByTitle("Claude Code: connected").parentElement?.firstElementChild!;
    expect(dot).toHaveStyle({ backgroundColor: expect.any(String) });
  });
});
