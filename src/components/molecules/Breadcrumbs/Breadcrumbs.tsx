"use client";

import { getBreadcrumbs } from "@/config/navigation";
import { ChevronRight as ChevronRightIcon } from "@mui/icons-material";
import { Box, Breadcrumbs as MuiBreadcrumbs, Typography } from "@mui/material";
import { styled } from "@mui/material/styles";
import Link from "next/link";
import { usePathname } from "next/navigation";

const StyledBreadcrumbs = styled(MuiBreadcrumbs)(({ theme }) => ({
  flexWrap: "wrap",
  gap: theme.spacing(0.5),
  "& .MuiBreadcrumbs-separator": {
    color: theme.palette.text.disabled,
    fontWeight: 500,
  },
}));

const BreadcrumbLink = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  textDecoration: "none",
  fontWeight: 500,
  cursor: "pointer",
  "&:hover": {
    color: theme.palette.primary.main,
    textDecoration: "underline",
  },
  "&:focus-visible": {
    outline: `2px solid ${theme.palette.primary.main}`,
    outlineOffset: 2,
    borderRadius: theme.shape.borderRadius,
  },
}));

const CurrentPage = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.primary,
  fontWeight: 600,
  maxWidth: 300,
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
}));

export function Breadcrumbs() {
  const pathname = usePathname();
  const breadcrumbs = getBreadcrumbs(pathname);

  return (
    <Box sx={{ px: { xs: 2, sm: 3 }, py: 1, overflow: "auto" }}>
      <StyledBreadcrumbs
        aria-label="Breadcrumb"
        separator={<ChevronRightIcon fontSize="small" sx={{ color: "text.disabled" }} />}
      >
        {breadcrumbs.map((crumb, index) =>
          crumb.href && index < breadcrumbs.length - 1 ? (
            <Link
              key={crumb.label}
              href={crumb.href}
              style={{ textDecoration: "none", display: "inline" }}
            >
              <BreadcrumbLink>{crumb.label}</BreadcrumbLink>
            </Link>
          ) : (
            <CurrentPage key={crumb.label}>{crumb.label}</CurrentPage>
          ),
        )}
      </StyledBreadcrumbs>
    </Box>
  );
}
