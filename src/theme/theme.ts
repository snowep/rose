"use client";

import { createTheme } from "@mui/material/styles";

/**
 * Rose design tokens. This is a foundation theme — the full DESIGN.md direction
 * (Council Chamber surfaces, division color coding, dark-first palettes) arrives
 * with the design-system phase. Kept deliberately small until then.
 */
export const roseTheme = createTheme({
  cssVariables: true,
  palette: {
    mode: "dark",
    primary: { main: "#c2185b", light: "#f06292", dark: "#ad1457" },
    secondary: { main: "#7b1fa2", light: "#9c27b0", dark: "#6a1b9a" },
    background: { default: "#121212", paper: "#1e1e1e" },
    divider: "#333333",
    text: { primary: "#ffffff", secondary: "#b0b0b0", disabled: "#666666" },
    success: { main: "#2e7d32" },
    warning: { main: "#f57f17" },
    error: { main: "#c62828" },
    info: { main: "#0277bd" },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h1: { fontSize: "2.5rem", fontWeight: 600 },
    h2: { fontSize: "2rem", fontWeight: 600 },
    h3: { fontSize: "1.5rem", fontWeight: 600 },
    h4: { fontSize: "1.25rem", fontWeight: 600 },
    body1: { fontSize: "1rem", lineHeight: 1.5 },
    body2: { fontSize: "0.875rem", lineHeight: 1.5 },
    caption: { fontSize: "0.75rem", lineHeight: 1.4 },
    overline: {
      fontSize: "0.75rem",
      fontWeight: 500,
      textTransform: "uppercase",
      letterSpacing: "0.1em",
    },
  },
  shape: { borderRadius: 8 },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        // DESIGN.md §14: all motion collapses to 0ms when the user prefers reduced motion
        "@media (prefers-reduced-motion: reduce)": {
          "*, *::before, *::after": {
            animationDuration: "0.01ms !important",
            animationIterationCount: "1 !important",
            transitionDuration: "0.01ms !important",
          },
        },
      },
    },
  },
});
