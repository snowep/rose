import { roseNoirBreakpoints, roseTheme, roseTokens } from "@/theme/theme";
import { describe, expect, it } from "vitest";

describe("Rose Noir theme foundation", () => {
  it("exposes the canonical Rose Noir surfaces and accent tokens", () => {
    expect(roseTokens.canvas).toBe("#0D0A0C");
    expect(roseTokens.paper).toBe("#161114");
    expect(roseTokens.overlay).toBe("#1F171C");
    expect(roseTokens.elevated).toBe("#291E24");
    expect(roseTokens.rose).toBe("#F0347B");
    expect(roseTokens.roseFilled).toBe("#D01F63");
    expect(roseTokens.roseFilledHover).toBe("#E32970");
    expect(roseTokens.roseOutlineHover).toBe("rgba(240, 52, 123, 0.55)");
    expect(roseTokens.roseSelectedSurface).toBe("rgba(240, 52, 123, 0.14)");
    expect(roseTokens.roseSelectedSurfaceHover).toBe("rgba(240, 52, 123, 0.2)");
  });

  it("uses the canonical palette, font families, spacing and shape", () => {
    expect(roseTheme.palette.mode).toBe("dark");
    expect(roseTheme.palette.primary.main).toBe("#F0347B");
    expect(roseTheme.typography.h1.fontFamily).toContain("--font-fraunces");
    expect(roseTheme.typography.body1.fontFamily).toContain("--font-inter");
    expect(roseTheme.typography.caption.fontFamily).toContain("--font-jetbrains-mono");
    expect(roseTheme.spacing(1)).toContain("4px");
    expect(roseTheme.shape.borderRadius).toBe(12);
  });

  it("defines the Rose Noir responsive shell boundaries", () => {
    expect(roseNoirBreakpoints.mobile).toBe("(max-width: 767px)");
    expect(roseNoirBreakpoints.tablet).toBe("(min-width: 768px) and (max-width: 1023px)");
    expect(roseNoirBreakpoints.desktop).toBe("(min-width: 1024px)");
  });

  it("defines the Rose Noir motion timing scale", () => {
    expect(roseTheme.transitions.duration.short).toBe(150);
    expect(roseTheme.transitions.duration.standard).toBe(240);
    expect(roseTheme.transitions.duration.complex).toBe(400);
  });
});
