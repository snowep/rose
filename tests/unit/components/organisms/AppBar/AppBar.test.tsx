// @vitest-environment jsdom
import { AppBar } from "@/components/organisms/AppBar/AppBar";
import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

describe("AppBar", () => {
  it("shows the Claude Code connection indicator when status is provided", () => {
    const onMenuClick = vi.fn() as unknown as () => void;
    render(<AppBar onMenuClick={onMenuClick} claudeCodeStatus="connected" />);

    expect(screen.getByTitle("Claude Code: connected")).toBeInTheDocument();
  });

  it("shows disconnected status when the API reports disconnected", () => {
    const onMenuClick = vi.fn();
    render(<AppBar onMenuClick={onMenuClick} claudeCodeStatus="disconnected" />);

    expect(screen.getByTitle("Claude Code: disconnected")).toBeInTheDocument();
  });

  it("shows nothing when status is null", () => {
    const onMenuClick = vi.fn();
    render(<AppBar onMenuClick={onMenuClick} claudeCodeStatus={null} />);

    expect(screen.queryByTitle("Claude Code: connected")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Claude Code: disconnected")).not.toBeInTheDocument();
  });
});
