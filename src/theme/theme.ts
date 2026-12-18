"use client";

import { createTheme } from "@mui/material/styles";

export const roseNoirBreakpoints = {
  mobile: "(max-width: 767px)",
  tablet: "(min-width: 768px) and (max-width: 1023px)",
  tabletAndUp: "(min-width: 768px)",
  desktop: "(min-width: 1024px)",
} as const;

export const roseTokens = {
  canvas: "#0D0A0C",
  paper: "#161114",
  overlay: "#1F171C",
  elevated: "#291E24",
  rose: "#F0347B",
  roseFilled: "#D01F63",
  roseFilledHover: "#E32970",
  roseOutlineHover: "rgba(240, 52, 123, 0.55)",
  roseSelectedSurface: "rgba(240, 52, 123, 0.14)",
  roseSelectedSurfaceHover: "rgba(240, 52, 123, 0.2)",
  brass: "#E3B341",
  violet: "#A855F7",
  cyan: "#33D6E8",
  text: "#F7F1F4",
  textSecondary: "#C1B6BD",
  divider: "rgba(247, 241, 244, 0.12)",
  motionFast: "150ms",
  motionStandard: "240ms",
  motionComplex: "400ms",
} as const;

const border = "1px solid " + roseTokens.divider;

export const roseTheme = createTheme({
  cssVariables: true,
  spacing: 4,
  palette: {
    mode: "dark",
    primary: {
      main: roseTokens.rose,
      light: "#FF6B9B",
      dark: roseTokens.roseFilled,
      contrastText: "#FFFFFF",
    },
    secondary: {
      main: roseTokens.violet,
      light: "#C084FC",
      dark: "#7C3AED",
      contrastText: "#FFFFFF",
    },
    background: {
      default: roseTokens.canvas,
      paper: roseTokens.paper,
    },
    divider: roseTokens.divider,
    text: {
      primary: roseTokens.text,
      secondary: roseTokens.textSecondary,
      disabled: "#81747C",
    },
    success: { main: "#42D6A4" },
    warning: { main: roseTokens.brass },
    error: { main: "#FF6477" },
    info: { main: roseTokens.cyan },
  },
  typography: {
    fontFamily: "var(--font-inter), Inter, Arial, sans-serif",
    h1: {
      fontFamily: "var(--font-fraunces), Fraunces, Georgia, serif",
      fontSize: "2.5rem",
      fontWeight: 600,
      lineHeight: 1.12,
      letterSpacing: "-0.025em",
    },
    h2: {
      fontFamily: "var(--font-fraunces), Fraunces, Georgia, serif",
      fontSize: "2rem",
      fontWeight: 600,
      lineHeight: 1.18,
      letterSpacing: "-0.02em",
    },
    h3: {
      fontFamily: "var(--font-fraunces), Fraunces, Georgia, serif",
      fontSize: "1.5rem",
      fontWeight: 600,
      lineHeight: 1.25,
    },
    h4: {
      fontFamily: "var(--font-inter), Inter, Arial, sans-serif",
      fontSize: "1.25rem",
      fontWeight: 650,
      lineHeight: 1.3,
    },
    h5: {
      fontFamily: "var(--font-inter), Inter, Arial, sans-serif",
      fontWeight: 650,
    },
    h6: {
      fontFamily: "var(--font-inter), Inter, Arial, sans-serif",
      fontWeight: 650,
    },
    body1: { fontSize: "1rem", lineHeight: 1.55 },
    body2: { fontSize: "0.875rem", lineHeight: 1.5 },
    caption: {
      fontFamily: "var(--font-jetbrains-mono), JetBrains Mono, monospace",
      fontSize: "0.6875rem",
      lineHeight: 1.45,
      letterSpacing: "0.015em",
    },
    overline: {
      fontFamily: "var(--font-jetbrains-mono), JetBrains Mono, monospace",
      fontSize: "0.6875rem",
      fontWeight: 500,
      lineHeight: 1.4,
      textTransform: "uppercase",
      letterSpacing: "0.1em",
    },
    button: {
      fontFamily: "var(--font-inter), Inter, Arial, sans-serif",
      fontWeight: 600,
      textTransform: "none",
      letterSpacing: "0.005em",
    },
  },
  shape: { borderRadius: 12 },
  transitions: {
    duration: {
      shortest: 150,
      shorter: 150,
      short: 150,
      standard: 240,
      complex: 400,
      enteringScreen: 240,
      leavingScreen: 150,
    },
  },
  components: {
    MuiCssBaseline: {
      styleOverrides: {
        body: {
          backgroundColor: roseTokens.canvas,
          color: roseTokens.text,
          fontFamily: "var(--font-inter), Inter, Arial, sans-serif",
        },
        "@media (prefers-reduced-motion: reduce)": {
          "*, *::before, *::after": {
            animationDuration: "0s !important",
            animationIterationCount: "1 !important",
            transitionDuration: "0s !important",
            scrollBehavior: "auto !important",
          },
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          color: roseTokens.text,
          backgroundColor: roseTokens.paper,
          backgroundImage: "none",
          borderBottom: border,
        },
      },
    },
    MuiDrawer: {
      styleOverrides: {
        paper: {
          color: roseTokens.text,
          backgroundColor: roseTokens.paper,
          backgroundImage: "none",
          borderColor: roseTokens.divider,
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
          borderColor: roseTokens.divider,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          border,
          borderRadius: 12,
          backgroundColor: roseTokens.paper,
          backgroundImage: "none",
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        root: {
          minWidth: 44,
          minHeight: 44,
          borderRadius: 8,
          textTransform: "none",
          transitionDuration: roseTokens.motionFast,
          "&:focus-visible": {
            outline: "2px solid " + roseTokens.rose,
            outlineOffset: 2,
          },
          "&.MuiButton-containedPrimary": {
            color: "#FFFFFF",
            backgroundColor: roseTokens.roseFilled,
            "&:hover": { backgroundColor: roseTokens.roseFilledHover },
          },
        },
      },
    },
    MuiIconButton: {
      styleOverrides: {
        root: {
          minWidth: 44,
          minHeight: 44,
          borderRadius: 8,
          "&:focus-visible": {
            outline: "2px solid " + roseTokens.rose,
            outlineOffset: 2,
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          backgroundColor: roseTokens.overlay,
          "& .MuiOutlinedInput-notchedOutline": {
            borderColor: roseTokens.divider,
          },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: roseTokens.roseOutlineHover,
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: roseTokens.rose,
            borderWidth: 1,
          },
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          minHeight: 44,
          borderRadius: 8,
          "&.Mui-selected": {
            color: roseTokens.text,
            backgroundColor: roseTokens.roseSelectedSurface,
          },
          "&.Mui-selected:hover": {
            backgroundColor: roseTokens.roseSelectedSurfaceHover,
          },
          "&:focus-visible": {
            outline: "2px solid " + roseTokens.rose,
            outlineOffset: 2,
          },
        },
      },
    },
    MuiBottomNavigation: {
      styleOverrides: {
        root: {
          color: roseTokens.textSecondary,
          backgroundColor: roseTokens.paper,
          borderTop: border,
        },
      },
    },
    MuiBottomNavigationAction: {
      styleOverrides: {
        root: {
          minWidth: 0,
          maxWidth: "none",
          minHeight: 44,
          padding: "6px 2px",
          color: roseTokens.textSecondary,
          "&.Mui-selected": { color: roseTokens.text },
          "&.Mui-selected .MuiSvgIcon-root": { color: roseTokens.rose },
          "&:focus-visible": {
            outline: "2px solid " + roseTokens.rose,
            outlineOffset: -3,
          },
        },
        label: {
          fontSize: "0.6875rem",
          "&.Mui-selected": { fontSize: "0.6875rem" },
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          backgroundColor: roseTokens.elevated,
          border,
          borderRadius: 12,
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          backgroundColor: roseTokens.overlay,
          backgroundImage: "none",
          border,
          borderRadius: 12,
        },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          color: roseTokens.text,
          backgroundColor: roseTokens.elevated,
          border,
          fontSize: "0.75rem",
        },
      },
    },
  },
});
