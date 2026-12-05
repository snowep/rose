import type { DivisionId } from "@/domains/divisions/types";

/**
 * Single source of truth for division accent colors (DESIGN.md §2.2).
 * Colors are chosen for ≥3:1 contrast on background.paper (#1e1e1e) so they
 * read as badge text; use onDark variants for anything smaller than 14px.
 */
export interface DivisionAccent {
  id: DivisionId;
  label: string;
  color: string;
  /** Higher-contrast variant for text on dark surfaces (≥4.5:1). */
  onDark: string;
}

export const DIVISION_ACCENTS: Record<DivisionId, DivisionAccent> = {
  development: {
    id: "development",
    label: "Development",
    color: "#00bcd4",
    onDark: "#4dd8ee",
  },
  marketing: {
    id: "marketing",
    label: "Marketing",
    color: "#e91e63",
    onDark: "#f48fb1",
  },
  finance: {
    id: "finance",
    label: "Finance",
    color: "#4caf50",
    onDark: "#81c784",
  },
  creative: {
    id: "creative",
    label: "Creative",
    color: "#ff9800",
    onDark: "#ffb74d",
  },
  "research-intelligence": {
    id: "research-intelligence",
    label: "Research-Intelligence",
    color: "#9575cd",
    onDark: "#b39ddb",
  },
  "business-operations": {
    id: "business-operations",
    label: "Business-Operations",
    color: "#90a4ae",
    onDark: "#b0bec5",
  },
};

export function getDivisionAccent(id: string): DivisionAccent {
  return DIVISION_ACCENTS[id as DivisionId] ?? DIVISION_ACCENTS.development;
}
