export type DivisionId =
  "engineering" | "research" | "design" | "operations" | "strategy" | "governance";

export const DIVISIONS: Record<DivisionId, DivisionMeta> = {
  engineering: {
    id: "engineering",
    name: "Engineering",
    color: "#00bcd4",
    icon: "Memory",
    description: "Code, architecture, infrastructure, tooling",
  },
  research: {
    id: "research",
    name: "Research",
    color: "#8bc34a",
    icon: "Science",
    description: "Literature review, experiments, benchmarks, synthesis",
  },
  design: {
    id: "design",
    name: "Design",
    color: "#ff9800",
    icon: "Palette",
    description: "UI/UX, visual systems, motion, accessibility",
  },
  operations: {
    id: "operations",
    name: "Operations",
    color: "#f44336",
    icon: "Build",
    description: "Deployment, monitoring, incidents, reliability",
  },
  strategy: {
    id: "strategy",
    name: "Strategy",
    color: "#9c27b0",
    icon: "Flag",
    description: "Roadmap, priorities, competitive analysis, OKRs",
  },
  governance: {
    id: "governance",
    name: "Governance",
    color: "#607d8b",
    icon: "Gavel",
    description: "Policy, compliance, audit, risk, approvals",
  },
};

export interface DivisionMeta {
  id: DivisionId;
  name: string;
  color: string;
  icon: string;
  description: string;
}

export interface Division {
  id: DivisionId;
  name: string;
  headId: string;
  charter: string;
  capacity: number;
  activeTaskCount: number;
  policies: PolicyRef[];
  color: string;
  icon: string;
}

export interface PolicyRef {
  id: string;
  name: string;
}

export interface Specialist {
  id: string;
  divisionId: DivisionId;
  role: string;
  title: string;
  agentId: string;
  capacity: number;
  currentTaskIds: string[];
  status: "available" | "busy" | "blocked" | "offline";
  skills: string[];
}

export interface DivisionRoster {
  division: Division;
  head: Specialist;
  specialists: Specialist[];
}

export const DIVISION_SPECIALIST_COUNTS: Record<DivisionId, number> = {
  engineering: 10,
  research: 8,
  design: 6,
  operations: 7,
  strategy: 7,
  governance: 7,
};

export const TOTAL_SPECIALISTS = 45;
