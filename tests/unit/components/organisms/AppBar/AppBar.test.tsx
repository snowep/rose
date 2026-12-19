// @vitest-environment jsdom
import { AppBar } from "@/components/organisms/AppBar/AppBar";
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => cleanup());

describe("AppBar", () => {
  it("shows the Claude Code connection indicator and visible status when connected", () => {
    const onMenuClick = vi.fn() as unknown as () => void;
    render(<AppBar onMenuClick={onMenuClick} claudeCodeStatus="connected" />);

    expect(
      screen.getByRole("status", { name: "Claude Code Connected" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Connected")).toBeInTheDocument();
  });

  it("shows disconnected status when the API reports disconnected", () => {
    const onMenuClick = vi.fn();
    render(
      <AppBar onMenuClick={onMenuClick} claudeCodeStatus="disconnected" />,
    );

    expect(
      screen.getByRole("status", { name: "Claude Code Disconnected" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Disconnected")).toBeInTheDocument();
  });

  it("shows nothing when status is null", () => {
    const onMenuClick = vi.fn();
    render(<AppBar onMenuClick={onMenuClick} claudeCodeStatus={null} />);

    expect(
      screen.queryByRole("status", { name: /claude code/i }),
    ).not.toBeInTheDocument();
  });

  it("exposes the navigation menu expanded state and controlled region", () => {
    const onMenuClick = vi.fn();
    render(<AppBar onMenuClick={onMenuClick} navigationOpen />);

    const menuButton = screen.getByRole("button", {
      name: "Close navigation menu",
    });
    expect(menuButton).toHaveAttribute("aria-expanded", "true");
    expect(menuButton).toHaveAttribute(
      "aria-controls",
      "rose-primary-navigation",
    );
  });
});
