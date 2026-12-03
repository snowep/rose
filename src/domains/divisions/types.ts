export interface DivisionRepository {
  getDivisions(): Promise<Division[]>;
  getDivisionById(id: DivisionId): Promise<Division | null>;
  upsertDivision(division: Division): Promise<void>;
  getSpecialists(divisionId?: DivisionId): Promise<Specialist[]>;
  getSpecialistById(id: string): Promise<Specialist | null>;
  upsertSpecialist(specialist: Specialist): Promise<void>;
  getRoster(divisionId: DivisionId): Promise<DivisionRoster | null>;
}

export type DivisionId =
  | "development"
  | "marketing"
  | "finance"
  | "creative"
  | "research-intelligence"
  | "business-operations";

export const DIVISIONS: Record<DivisionId, DivisionMeta> = {
  development: {
    id: "development",
    name: "Development",
    color: "#00bcd4",
    icon: "Memory",
    description: "Code, architecture, infrastructure, tooling",
  },
  marketing: {
    id: "marketing",
    name: "Marketing",
    color: "#e91e63",
    icon: "Campaign",
    description: "Positioning, messaging, market analysis, growth hacking",
  },
  finance: {
    id: "finance",
    name: "Finance",
    color: "#2e7d32",
    icon: "AccountBalance",
    description: "Budgeting, resource allocation, compliance, reporting",
  },
  creative: {
    id: "creative",
    name: "Creative",
    color: "#ff9800",
    icon: "Palette",
    description: "Design, branding, content creation, visual identity",
  },
  "research-intelligence": {
    id: "research-intelligence",
    name: "Research-Intelligence",
    color: "#673ab7",
    icon: "Science",
    description: "Deep research, competitive analysis, intelligence gathering, strategic insights",
  },
  "business-operations": {
    id: "business-operations",
    name: "Business-Operations",
    color: "#607d8b",
    icon: "Overview",
    description: "Process optimization, coordination, execution support",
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
  development: 9,
  marketing: 7,
  finance: 7,
  creative: 10,
  "research-intelligence": 5,
  "business-operations": 7,
};

export const TOTAL_SPECIALISTS = 45;
export const TOTAL_DIVISION_HEADS = 6;

export const VALID_DIVISION_IDS: DivisionId[] = Object.keys(DIVISIONS) as DivisionId[];

export function isValidDivisionId(id: string | null | undefined): id is DivisionId {
  return id !== null && id !== undefined && VALID_DIVISION_IDS.includes(id as DivisionId);
}
