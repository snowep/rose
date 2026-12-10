"use client";

import Box from "@mui/material/Box";
import type { ReactNode } from "react";

interface PageContainerProps {
  fill?: boolean;
  children: ReactNode;
  maxWidth?: number | string;
}

export function PageContainer({ children, maxWidth = 1600, fill = false }: PageContainerProps) {
  return (
    <Box
      sx={{
        width: "100%",
        maxWidth,
        mx: "auto",
        px: { xs: 2, sm: 3, lg: 4 },
        py: 3,
        minWidth: 0,
        ...(fill && {
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
        }),
      }}
    >
      {children}
    </Box>
  );
}
