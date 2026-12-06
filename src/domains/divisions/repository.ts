import type { Division, DivisionId, DivisionRoster, Specialist } from "./types";
import { DIVISIONS, DIVISION_SPECIALIST_COUNTS } from "./types";

export interface DivisionRepository {
  getDivisions(): Promise<Division[]>;
  getDivisionById(id: DivisionId): Promise<Division | null>;
  upsertDivision(division: Division): Promise<void>;

  getSpecialists(divisionId?: DivisionId): Promise<Specialist[]>;
  getSpecialistById(id: string): Promise<Specialist | null>;
  upsertSpecialist(specialist: Specialist): Promise<void>;

  getRoster(divisionId: DivisionId): Promise<DivisionRoster | null>;
}

let divisionsCache: Division[] | null = null;
let specialistsCache: Specialist[] | null = null;

export class InMemoryDivisionRepository implements DivisionRepository {
  async getDivisions(): Promise<Division[]> {
    if (!divisionsCache) {
      divisionsCache = this.getDefaultDivisions();
    }
    return [...divisionsCache];
  }

  async getDivisionById(id: DivisionId): Promise<Division | null> {
    const divisions = await this.getDivisions();
    return divisions.find((d) => d.id === id) ?? null;
  }

  async upsertDivision(division: Division): Promise<void> {
    const divisions = await this.getDivisions();
    const idx = divisions.findIndex((d) => d.id === division.id);
    if (idx >= 0) {
      divisions[idx] = division;
    } else {
      divisions.push(division);
    }
    divisionsCache = divisions;
  }

  async getSpecialists(divisionId?: DivisionId): Promise<Specialist[]> {
    if (!specialistsCache) {
      specialistsCache = this.getDefaultSpecialists();
    }
    let specialists = [...specialistsCache];
    if (divisionId) {
      specialists = specialists.filter((s) => s.divisionId === divisionId);
    }
    return specialists;
  }

  async getSpecialistById(id: string): Promise<Specialist | null> {
    const specialists = await this.getSpecialists();
    return specialists.find((s) => s.id === id) ?? null;
  }

  async upsertSpecialist(specialist: Specialist): Promise<void> {
    const specialists = await this.getSpecialists();
    const idx = specialists.findIndex((s) => s.id === specialist.id);
    if (idx >= 0) {
      specialists[idx] = specialist;
    } else {
      specialists.push(specialist);
    }
    specialistsCache = specialists;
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

  private getDefaultDivisions(): Division[] {
    return Object.values(DIVISIONS).map((meta) => ({
      id: meta.id,
      name: meta.name,
      headId: `spec-${meta.id}-head`,
      charter: `# ${meta.name} Division Charter\n\n${meta.description}`,
      capacity: DIVISION_SPECIALIST_COUNTS[meta.id] + 1,
      activeTaskCount: 0,
      policies: [],
      color: meta.color,
      icon: meta.icon,
    }));
  }

  private getDefaultSpecialists(): Specialist[] {
    const specialists: Specialist[] = [];

    // Division head agent IDs must match identities.ts exactly.
    const DIVISION_HEAD_AGENT_IDS: Record<DivisionId, string> = {
      development: "agent-development-head",
      marketing: "agent-marketing-head",
      finance: "agent-finance-head",
      creative: "agent-creative-head",
      "research-intelligence": "agent-res-int-head",
      "business-operations": "agent-business-ops-head",
    };

    for (const [divId, count] of Object.entries(DIVISION_SPECIALIST_COUNTS)) {
      const divisionId = divId as DivisionId;
      const meta = DIVISIONS[divisionId];

      specialists.push({
        id: `spec-${divisionId}-head`,
        divisionId,
        role: `${meta.name} Division Head`,
        title: `${meta.name} Division Head`,
        agentId: DIVISION_HEAD_AGENT_IDS[divisionId],
        capacity: 3,
        currentTaskIds: [],
        status: "available",
        skills: ["leadership", "planning", "coordination", meta.id],
      });

      const roleTitles = this.getRoleTitles(divisionId, count);
      for (let i = 0; i < count; i++) {
        const roleTitle = roleTitles[i] || `${meta.name} Specialist ${i + 1}`;
        specialists.push({
          id: `spec-${divisionId}-${i + 1}`,
          divisionId,
          role: roleTitle,
          title: roleTitle,
          agentId: `agent-${divisionId}-${i + 1}`,
          capacity: 1,
          currentTaskIds: [],
          status: "available",
          skills: [meta.id, ...this.getSkillsForRole(divisionId, roleTitle)],
        });
      }
    }

    return specialists;
  }

  private getRoleTitles(divisionId: DivisionId, count: number): string[] {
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
        "Brand Manager",
        "Performance Marketer",
        "Marketing Data Analyst",
        "Community Manager",
      ],
      finance: [
        "Financial Analyst",
        "Budget Manager",
        "Compliance Officer",
        "Reporting Specialist",
        "Treasury Analyst",
      ],
      creative: [
        "UX Designer",
        "UI Designer",
        "Visual Designer",
        "Motion Designer",
        "Accessibility Specialist",
        "Design Systems Engineer",
      ],
      "research-intelligence": [
        "Research Scientist",
        "ML Researcher",
        "Data Scientist",
        "Literature Reviewer",
        "Benchmark Engineer",
        "Experiment Designer",
        "Synthesis Analyst",
        "Research Engineer",
      ],
      "business-operations": [
        "Operations Manager",
        "Process Engineer",
        "Release Engineer",
        "Incident Manager",
        "Monitoring Engineer",
        "Platform Operations",
      ],
    };
    return titles[divisionId]?.slice(0, count) ?? [];
  }

  private getSkillsForRole(divisionId: DivisionId, role: string): string[] {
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
      "Research Scientist": ["research", "publications", "experiments"],
      "ML Researcher": ["ml", "deep-learning", "novelty"],
      "Data Scientist": ["analytics", "statistics", "visualization"],
      "Literature Reviewer": ["literature", "synthesis", "survey"],
      "Benchmark Engineer": ["benchmarking", "performance", "evaluation"],
      "Experiment Designer": ["experimental-design", "statistics", "methodology"],
      "Synthesis Analyst": ["synthesis", "meta-analysis", "reporting"],
      "Research Engineer": ["implementation", "reproducibility", "tooling"],
      "UX Designer": ["ux", "user-research", "wireframing"],
      "UI Designer": ["ui", "visual-design", "design-systems"],
      "Visual Designer": ["branding", "illustration", "graphics"],
      "Motion Designer": ["animation", "motion", "interactions"],
      "Accessibility Specialist": ["a11y", "wcag", "inclusive-design"],
      "Design Systems Engineer": ["design-systems", "components", "tokens"],
      "Site Reliability Engineer": ["sre", "reliability", "observability"],
      "Release Engineer": ["releases", "deployment", "automation"],
      "Incident Manager": ["incidents", "on-call", "postmortems"],
      "Monitoring Engineer": ["monitoring", "alerting", "dashboards"],
      "Capacity Planner": ["capacity", "scaling", "cost"],
      "Security Operations": ["secops", "threat-detection", "response"],
      "Platform Operations": ["platform", "operations", "automation"],
      "Product Strategist": ["product", "strategy", "prioritization"],
      "Technical Strategist": ["architecture", "technical-strategy", "decisions"],
      "Competitive Analyst": ["competitive-analysis", "market-research", "positioning"],
      "OKR Manager": ["okrs", "goal-setting", "tracking"],
      "Roadmap Planner": ["roadmap", "planning", "prioritization"],
      "Market Analyst": ["market-research", "trends", "analysis"],
      "Business Analyst": ["business-analysis", "requirements", "roi"],
      "Policy Engineer": ["policy", "automation", "enforcement"],
      "Compliance Analyst": ["compliance", "regulations", "audit"],
      "Audit Specialist": ["audit", "evidence", "controls"],
      "Risk Analyst": ["risk", "assessment", "mitigation"],
      "Approval Coordinator": ["approvals", "workflows", "coordination"],
      "Data Privacy Officer": ["privacy", "gdpr", "data-protection"],
      "Ethics Reviewer": ["ethics", "ai-ethics", "review"],
    };
    return skillMap[role] ?? [divisionId];
  }
}

export const divisionRepository = new InMemoryDivisionRepository();
