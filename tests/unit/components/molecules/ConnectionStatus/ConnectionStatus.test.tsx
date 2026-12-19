// @vitest-environment jsdom
import ConnectionStatus from "@/components/molecules/ConnectionStatus/ConnectionStatus";
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

afterEach(() => cleanup());

describe("ConnectionStatus", () => {
  it("renders nothing when status is unknown (no fabricated state)", () => {
    const { container } = render(<ConnectionStatus status={null} />);
    expect(container.children).toHaveLength(0);
  });

  it("renders a green dot and label when connected", () => {
    render(<ConnectionStatus status="connected" label="Claude Code" />);
    expect(screen.getByTitle("Claude Code: connected")).toBeInTheDocument();
    expect(screen.getByText("Claude Code")).toBeInTheDocument();
    expect(screen.getByText("Connected")).toBeInTheDocument();
  });

  it("renders a red dot when disconnected", () => {
    render(<ConnectionStatus status="disconnected" label="Claude Code" />);
    expect(screen.getByTitle("Claude Code: disconnected")).toBeInTheDocument();
    expect(screen.getByText("Disconnected")).toBeInTheDocument();
  });

  it("renders an amber dot when connecting", () => {
    render(<ConnectionStatus status="connecting" label="Claude Code" />);
    expect(screen.getByTitle("Claude Code: connecting")).toBeInTheDocument();
    expect(screen.getByText("Connecting")).toBeInTheDocument();
  });

  it("renders an amber dot when authenticated", () => {
    render(<ConnectionStatus status="Authenticated" label="Claude Code" />);
    expect(screen.getByTitle("Claude Code: Authenticated")).toBeInTheDocument();
    expect(screen.getByText("Authenticated")).toBeInTheDocument();
  });

  it("renders a green dot when verified", () => {
    render(<ConnectionStatus status="Verified" label="Claude Code" />);
    expect(screen.getByTitle("Claude Code: Verified")).toBeInTheDocument();
    expect(screen.getByText("Verified")).toBeInTheDocument();
  });

  it("keeps the accessible tooltip when no visible label is requested", () => {
    render(<ConnectionStatus status="connected" />);
    expect(screen.queryByText("Claude Code")).not.toBeInTheDocument();
    expect(screen.getByTitle("Claude Code: connected")).toBeInTheDocument();
  });
});
