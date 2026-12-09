"use client";

import Box from "@mui/material/Box";
import type { ReactNode } from "react";

interface PageContainerProps {
  children: ReactNode;
  maxWidth?: number | string;
}

export function PageContainer({ children, maxWidth = 1600 }: PageContainerProps) {
  return (
    <Box
      sx={{
        width: "100%",
        maxWidth,
        mx: "auto",
        px: { xs: 2, sm: 3, lg: 4 },
        py: 3,
        minWidth: 0,
      }}
    >
      {children}
    </Box>
  );
}
