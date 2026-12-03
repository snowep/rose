import type {
  Division,
  DivisionId,
  DivisionMeta,
  DivisionRepository,
  DivisionRoster,
  Specialist,
} from "./types";
import { DIVISIONS, DIVISION_SPECIALIST_COUNTS, isValidDivisionId } from "./types";

const DIVISION_META: Record<DivisionId, DivisionMeta> = DIVISIONS;

const getRoleTitles = (divisionId: DivisionId, count: number): string[] => {
  const titles: Record<DivisionId, string[]> = {
    development: [
      "Backend Engineer",
      "Frontend Engineer",
      "DevOps Engineer",
      "Platform Engineer",
      "Security Engineer",
      "Data Engineer",
      "ML Engineer",
      "QA Engineer",
      "Technical Writer",
      "Engineering Manager",
    ],
    marketing: [
      "Growth Marketer",
      "Content Strategist",
      "SEO Specialist",
      "Product Marketer",
      "Brand Manager",
      "Campaign Manager",
      "Data Analyst",
      "Performance Marketer",
    ],
    finance: [
      "Financial Analyst",
      "Budget Manager",
      "Compliance Officer",
      "Reporting Specialist",
      "Resource Coordinator",
      "Treasury Analyst",
      "Risk Specialist",
    ],
    creative: [
      "Creative Director",
      "Visual Designer",
      "UI Designer",
      "Motion Designer",
      "Art Director",
      "Copywriter",
      "Brand Designer",
      "Illustrator",
      "Graphic Designer",
      "Design Systems Lead",
    ],
    "research-intelligence": [
      "Research Scientist",
      "Intelligence Analyst",
      "Data Scientist",
      "Research Engineer",
      "Competitive Analyst",
    ],
    "business-operations": [
      "Operations Manager",
      "Process Engineer",
      "Project Coordinator",
      "Incident Manager",
      "Capacity Planner",
      "Process Analyst",
      "Execution Specialist",
    ],
  };
  return titles[divisionId]?.slice(0, count) ?? [];
};

const getSkillsForRole = (divisionId: DivisionId, role: string): string[] => {
  const skillMap: Record<string, string[]> = {
    "Backend Engineer": ["api", "database", "performance"],
    "Frontend Engineer": ["react", "typescript", "mui", "accessibility"],
    "DevOps Engineer": ["kubernetes", "ci/cd", "infrastructure"],
    "Platform Engineer": ["platform", "developer-experience", "tooling"],
    "Security Engineer": ["security", "audit", "compliance"],
    "Data Engineer": ["etl", "pipelines", "warehousing"],
    "ML Engineer": ["mlops", "training", "serving"],
    "QA Engineer": ["testing", "automation", "quality"],
    "Technical Writer": ["documentation", "api-docs", "guides"],
    "Engineering Manager": ["management", "planning", "hiring"],
    "Growth Marketer": ["growth", "conversion", "acquisition"],
    "Content Strategist": ["content", "strategy", "planning"],
    "SEO Specialist": ["seo", "search", "optimization"],
    "Product Marketer": ["product", "positioning", "messaging"],
    "Brand Manager": ["branding", "identity", "consistency"],
    "Campaign Manager": ["campaigns", "marketing", "execution"],
    "Data Analyst": ["analytics", "data", "insights"],
    "Performance Marketer": ["ads", "ppc", "optimization"],
    "Financial Analyst": ["finance", "analysis", "reporting"],
    "Budget Manager": ["budgeting", "finance", "planning"],
    "Compliance Officer": ["compliance", "audit", "regulations"],
    "Reporting Specialist": ["reporting", "data", "dashboards"],
    "Resource Coordinator": ["coordination", "planning", "operations"],
    "Treasury Analyst": ["treasury", "finance", "risk"],
    "Risk Specialist": ["risk", "assessment", "mitigation"],
    "Creative Director": ["creative", "leadership", "vision"],
    "Visual Designer": ["design", "visuals", "aesthetics"],
    "UI Designer": ["ui", "ux", "design-systems"],
    "Motion Designer": ["animation", "motion", "video"],
    "Art Director": ["art", "direction", "creative"],
    Copywriter: ["writing", "content", "messaging"],
    "Brand Designer": ["branding", "identity", "design"],
    Illustrator: ["illustration", "art", "visuals"],
    "Design Systems Lead": ["design-systems", "components", "tokens"],
    "Research Scientist": ["research", "publications", "experiments"],
    "Intelligence Analyst": ["intelligence", "analysis", "research"],
    "Research Engineer": ["implementation", "research", "tooling"],
    "Competitive Analyst": ["competitive", "analysis", "market-research"],
    "Operations Manager": ["operations", "management", "efficiency"],
    "Process Engineer": ["process", "optimization", "engineering"],
    "Project Coordinator": ["coordination", "projects", "organization"],
    "Incident Manager": ["incidents", "on-call", "postmortems"],
    "Capacity Planner": ["capacity", "scaling", "cost"],
    "Process Analyst": ["analysis", "processes", "improvement"],
    "Execution Specialist": ["execution", "delivery", "results"],
  };
  return skillMap[role] ?? [divisionId];
};

// Division Heads are autonomous leaders, NOT Council members
// Each Division Head has a predefined agent identity
export class PersistentDivisionRepository implements DivisionRepository {
  // Division Head identities - these are separate from Council members
  // Division Heads are NOT Council members per Prompt 002-C
  private readonly DIVISION_HEAD_IDENTITIES: Record<DivisionId, { name: string; agentId: string }> =
    {
      development: { name: "Virgil Abloh", agentId: "agent-development-head" },
      marketing: { name: "Marketing Head", agentId: "agent-marketing-head" },
      finance: { name: "Finance Head", agentId: "agent-finance-head" },
      creative: { name: "Kwon Ji-yong (G-Dragon)", agentId: "agent-creative-head" },
      "research-intelligence": { name: "Shawn Stüssy", agentId: "agent-res-int-head" },
      "business-operations": {
        name: "Business Operations Head",
        agentId: "agent-business-ops-head",
      },
    };

  async getDivisions(): Promise<Division[]> {
    return Object.entries(DIVISIONS).map(([id, meta]) => {
      const divisionId = id as DivisionId;
      const headIdentity = this.DIVISION_HEAD_IDENTITIES[divisionId];
      const specialistCount = DIVISION_SPECIALIST_COUNTS[divisionId];

      return {
        id: divisionId,
        name: meta.name,
        headId: headIdentity?.agentId ?? `agent-${id}-head`,
        charter: `# ${meta.name} Division Charter\n\n${meta.description}`,
        capacity: specialistCount + 1,
        activeTaskCount: 0,
        policies: [],
        color: meta.color,
        icon: meta.icon,
      };
    });
  }

  async getDivisionById(id: DivisionId): Promise<Division | null> {
    const divisions = await this.getDivisions();
    return divisions.find((d) => d.id === id) ?? null;
  }

  async upsertDivision(_division: Division): Promise<void> {
    // Divisions are derived from council members; no direct persistence needed
  }

  async getSpecialists(divisionId?: DivisionId): Promise<Specialist[]> {
    const specialists: Specialist[] = [];

    const targetDivisions = divisionId ? [divisionId] : (Object.keys(DIVISIONS) as DivisionId[]);

    for (const divId of targetDivisions) {
      if (!isValidDivisionId(divId)) continue;

      const meta = DIVISION_META[divId];
      const count = DIVISION_SPECIALIST_COUNTS[divId];
      const roleTitles = getRoleTitles(divId, count);

      // Get Division Head identity from predefined identities
      // Division Heads are NOT Council members
      const headIdentity = this.DIVISION_HEAD_IDENTITIES[divId];
      if (headIdentity) {
        specialists.push({
          id: `head-${divId}`,
          divisionId: divId,
          role: `${meta.name} Division Head`,
          title: `${meta.name} Division Head`,
          agentId: headIdentity.agentId,
          capacity: 3,
          currentTaskIds: [],
          status: "available",
          skills: ["leadership", "planning", "coordination", divId],
        });
      }

      for (let i = 0; i < count; i++) {
        const roleTitle = roleTitles[i] || `${meta.name} Specialist ${i + 1}`;
        specialists.push({
          id: `spec-${divId}-${i + 1}`,
          divisionId: divId,
          role: roleTitle,
          title: roleTitle,
          agentId: `agent-${divId}-${i + 1}`,
          capacity: 1,
          currentTaskIds: [],
          status: "available",
          skills: [divId, ...getSkillsForRole(divId, roleTitle)],
        });
      }
    }

    return specialists;
  }

  async getSpecialistById(id: string): Promise<Specialist | null> {
    const specialists = await this.getSpecialists();
    return specialists.find((s) => s.id === id) ?? null;
  }

  async upsertSpecialist(_specialist: Specialist): Promise<void> {
    // Specialists are derived; no direct persistence for now
  }

  async getRoster(divisionId: DivisionId): Promise<DivisionRoster | null> {
    const division = await this.getDivisionById(divisionId);
    if (!division) return null;

    const specialists = await this.getSpecialists(divisionId);
    const head = specialists.find((s) => s.id === division.headId);
    if (!head) return null;

    return {
      division,
      head,
      specialists: specialists.filter((s) => s.id !== division.headId),
    };
  }
}

export const persistentDivisionRepository = new PersistentDivisionRepository();
