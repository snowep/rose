"use client";

import { roseTheme } from "@/theme/theme";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v15-appRouter";
import CssBaseline from "@mui/material/CssBaseline";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import type { ReactNode } from "react";

export default function ThemeRegistry({
  children,
  fontFamily,
}: {
  children: ReactNode;
  fontFamily?: string;
}) {
  const theme = createTheme(roseTheme, {
    typography: {
      fontFamily,
    },
  });

  return (
    <AppRouterCacheProvider options={{ key: "mui" }}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        {children}
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
