# Rose — Data Model

> **Status:** Authoritative. docs/architecture/data-model.md defines planned entities.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Entity Relationship Overview

```
┌─────────────┐       ┌─────────────┐       ┌─────────────┐
│   Council   │◄─────►│  Division   │◄─────►│  Specialist │
│  (11 seats) │       │   (6 divs)  │       │   (45)      │
└──────┬──────┘       └──────┬──────┘       └──────┬──────┘
       │                     │                     │
       ▼                     ▼                     ▼
┌─────────────┐       ┌─────────────┐       ┌─────────────┐
│  Session    │       │   Charter   │       │   Agent     │
│  Decision   │       │   Policy    │       │  Profile    │
└──────┬──────┘       └─────────────┘       └──────┬──────┘
       │                                           │
       ▼                                           ▼
┌─────────────┐                           ┌─────────────┐
│   Memory    │                           │Conversation │
│  (Decision  │                           │   Thread    │
│   Log, KB)  │                           └──────┬──────┘
└──────┬──────┘                                  │
       │                                         ▼
       │                                  ┌─────────────┐
       └──────────────┬──────────────────►│    Task     │
                      │                   │  (Lifecycle)│
                      ▼                   └──────┬──────┘
               ┌─────────────┐                  │
               │ Governance  │                  ▼
               │  (Policy,   │           ┌─────────────┐
               │   Audit,    │           │ Artifact    │
               │   Approval) │           │  (Output)   │
               └─────────────┘           └─────────────┘
```

---

## 2. Core Entities

### 2.1 Council

```typescript
interface CouncilMember {
  id: string; // UUID
  seat: number; // 1-11 (fixed positions)
  role: "chair" | "division-head" | "at-large";
  divisionId?: DivisionId; // If division-head
  agentId: string; // Links to AgentProfile
  termStart: Date;
  termEnd?: Date; // At-large only
  electedAt?: Date; // Chair only
}

interface CouncilSession {
  id: string; // UUID
  convenedBy: "principal" | "chair";
  convenedAt: Date;
  closedAt?: Date;
  status: "scheduled" | "active" | "closed" | "cancelled";
  agenda: AgendaItem[];
  quorum: number; // Default 7
  decisions: DecisionRef[]; // Links to Decision[]
}

interface Decision {
  id: string; // UUID
  sessionId: string;
  motion: string;
  proposerId: string; // CouncilMember.id
  vote: VoteRecord;
  outcome: "passed" | "failed" | "tabled";
  dissentingOpinions: Dissent[];
  createdAt: Date;
  implementedAt?: Date;
}

interface VoteRecord {
  yes: string[]; // CouncilMember.id[]
  no: string[];
  abstain: string[];
  absent: string[];
  quorumMet: boolean;
}
```

### 2.2 Divisions

```typescript
type DivisionId = "engineering" | "research" | "design" | "operations" | "strategy" | "governance";

interface Division {
  id: DivisionId;
  name: string;
  headId: string; // Specialist.id (Division Head)
  charter: string; // Markdown
  capacity: number; // Max concurrent tasks
  activeTaskCount: number;
  policies: PolicyRef[];
  color: string; // DESIGN.md accent token
  icon: string; // MUI icon name
}

interface Specialist {
  id: string; // UUID
  divisionId: DivisionId;
  role: string; // e.g., "Backend Engineer", "UX Researcher"
  title: string; // Display title
  agentId: string; // Links to AgentProfile
  capacity: number; // Concurrent tasks (default 1)
  currentTaskIds: string[];
  status: "available" | "busy" | "blocked" | "offline";
  skills: string[]; // Tags for delegation matching
}
```

### 2.3 Agents

```typescript
interface AgentProfile {
  id: string; // UUID (stable identifier)
  name: string; // Display name
  role: string; // Specialist role or "council-chair" etc.
  divisionId?: DivisionId; // Null for Council at-large
  authority: AuthorityScope;
  capabilities: Capability[]; // What tools/actions it can perform
  configuration: AgentConfig; // Model params, timeouts, etc.
  createdAt: Date;
  updatedAt: Date;
}

type AuthorityScope =
  | { type: "principal" } // Full authority
  | { type: "council"; seat: number } // Council seat authority
  | { type: "division-head"; division: DivisionId }
  | { type: "specialist"; division: DivisionId; scope: string[] };

type Capability =
  | "code-generation"
  | "code-review"
  | "research"
  | "design"
  | "deployment"
  | "monitoring"
  | "documentation"
  | "analysis"
  | "planning"
  | "delegation";

interface AgentConfig {
  model: "claude-opus-4" | "claude-sonnet-4" | "claude-haiku-4";
  temperature: number;
  maxTokens: number;
  timeoutMs: number;
  workingDirTemplate: string; // e.g., ".rose/agents/{agentId}"
}
```

### 2.4 Conversations

```typescript
interface ConversationThread {
  id: string; // UUID
  taskId?: string; // If task-linked
  agentId: string; // Primary agent
  participantIds: string[]; // Other agents involved
  status: "active" | "completed" | "archived";
  entries: ConversationEntry[];
  createdAt: Date;
  updatedAt: Date;
}

type ConversationEntry =
  | { type: "user-request"; content: string; timestamp: Date }
  | { type: "agent-plan"; steps: PlanStep[]; timestamp: Date }
  | { type: "tool-call"; tool: string; input: unknown; output: unknown; timestamp: Date }
  | { type: "artifact"; artifactId: string; timestamp: Date }
  | { type: "question"; question: string; target?: string; timestamp: Date }
  | { type: "completion"; summary: string; artifacts: string[]; timestamp: Date };
```

### 2.5 Memory

```typescript
interface DecisionLogEntry {
  id: string; // UUID (same as Decision.id)
  type: "decision";
  decision: Decision;
  tags: string[];
  relatedEntities: EntityRef[];
}

interface KnowledgeEntry {
  id: string; // UUID
  type: "knowledge";
  title: string;
  content: string; // Markdown
  divisionId?: DivisionId;
  authorId: string; // AgentProfile.id
  version: number;
  tags: string[];
  supersedes?: string; // Previous version id
  createdAt: Date;
  updatedAt: Date;
}

interface Artifact {
  id: string; // UUID
  type: "artifact";
  name: string;
  mimeType: string;
  size: number;
  path: string; // Relative to .rose/artifacts/
  producedBy: string; // AgentProfile.id
  taskId?: string;
  conversationId?: string;
  tags: string[];
  createdAt: Date;
}

type MemoryEntry = DecisionLogEntry | KnowledgeEntry | Artifact;
```

### 2.6 Tasks

```typescript
interface Task {
  id: string; // UUID
  title: string;
  description: string; // Markdown spec
  divisionId: DivisionId;
  assigneeId?: string; // Specialist.id
  reporterId: string; // Principal | CouncilMember | DivisionHead
  status: TaskStatus;
  priority: "critical" | "high" | "normal" | "low";
  acceptanceCriteria: string[]; // Markdown checklist
  dependencies: string[]; // Task.id[]
  artifacts: ArtifactRef[];
  approvals: ApprovalRef[];
  createdAt: Date;
  assignedAt?: Date;
  startedAt?: Date;
  completedAt?: Date;
  dueAt?: Date;
}

type TaskStatus =
  | "backlog"
  | "assigned"
  | "in-progress"
  | "in-review"
  | "blocked"
  | "approved"
  | "rejected"
  | "done"
  | "cancelled";
```

### 2.7 Governance

```typescript
interface Policy {
  id: string; // UUID
  name: string;
  description: string;
  scope: "global" | DivisionId;
  rule: PolicyRule;
  createdBy: string; // Principal | CouncilChair
  approvedAt: Date;
  version: number;
}

interface PolicyRule {
  trigger: "task-create" | "task-complete" | "delegation" | "budget" | "external-integration";
  condition: string; // CEL expression or structured rule
  action: "require-approval" | "notify" | "block" | "escalate";
  approvers: string[]; // Role IDs or Principal
  timeoutHours?: number;
}

interface ApprovalRequest {
  id: string; // UUID
  policyId: string;
  subjectType: "task" | "delegation" | "budget" | "integration";
  subjectId: string;
  requestedBy: string;
  status: "pending" | "approved" | "rejected" | "expired";
  approverId?: string;
  decidedAt?: Date;
  rationale?: string;
}

interface AuditLogEntry {
  id: string; // UUID
  timestamp: Date;
  actorId: string; // Principal | AgentProfile.id
  action: string; // e.g., "task.create", "decision.vote", "policy.approve"
  targetType: string;
  targetId: string;
  before?: unknown;
  after?: unknown;
  metadata: Record<string, unknown>;
}
```

---

## 3. Logical Identities vs Runtime Executions

| Concept            | Logical Identity                                 | Runtime Execution                       |
| ------------------ | ------------------------------------------------ | --------------------------------------- |
| **Agent**          | `AgentProfile` (stable UUID, role, capabilities) | `claude` subprocess per task invocation |
| **Task**           | `Task` (spec, assignments, lifecycle)            | One or more agent invocations           |
| **Council Member** | `CouncilMember` (seat, term, agent link)         | Human or agent participant in session   |
| **Decision**       | `Decision` (immutable record)                    | Output of Council session               |

**Key principle:** Logical entities persist; runtime executions are ephemeral. Every execution produces artifacts linked to logical entities.

---

## 4. Data Ownership and Persistence Rules

| Entity             | Owner                     | Persistence | Mutation Rules                                |
| ------------------ | ------------------------- | ----------- | --------------------------------------------- |
| CouncilMember      | Principal                 | Permanent   | Only Principal adds/removes; term expiry auto |
| CouncilSession     | Chair/Principal           | Permanent   | Chair opens/closes; immutable after close     |
| Decision           | Council (collective)      | Permanent   | Immutable once recorded                       |
| Division           | Principal                 | Permanent   | Principal creates; Head manages internals     |
| Specialist         | Division Head             | Permanent   | Head assigns; Principal approves new roles    |
| AgentProfile       | Division Head / Principal | Permanent   | Config mutable; identity immutable            |
| ConversationThread | Principal                 | Permanent   | Append-only entries                           |
| MemoryEntry        | Author / Division Head    | Permanent   | Knowledge versioned; decisions immutable      |
| Task               | Reporter / Assignee       | Permanent   | Status transitions per workflow               |
| Policy             | Principal / Council       | Permanent   | Versioned; old versions retained              |
| AuditLogEntry      | System (Governance)       | Permanent   | Append-only; never modified                   |

---

## 5. Phase 1 Filesystem Mapping (`.rose/`)

```
.rose/
  council/
    members.json              # CouncilMember[]
    sessions/
      {sessionId}.json        # CouncilSession
    decisions/
      {decisionId}.json       # Decision
  divisions/
    {divisionId}/
      charter.md
      policies.json           # Policy[]
      specialists.json        # Specialist[]
  agents/
    registry.json             # AgentProfile[]
    {agentId}/
      config.json             # AgentConfig
      conversations/
        {threadId}.json       # ConversationThread
  memory/
    decisions/
      {decisionId}.json       # DecisionLogEntry
    knowledge/
      {entryId}.json          # KnowledgeEntry
    artifacts/
      {artifactId}/           # File + metadata.json
  tasks/
    {taskId}.json             # Task
  governance/
    policies.json             # Policy[]
    approvals.json            # ApprovalRequest[]
    audit.log                 # NDJSON AuditLogEntry[]
  analytics/
    snapshots/
      {date}.json             # Computed metrics
```

---

## 6. Cross-References

- **PRD.md** §12 (Data ownership), §9 (Org structure)
- **docs/architecture/overview.md** §4 (Database boundaries)
- **docs/architecture/api-contracts.md** (API schemas derive from these types)
- **ADR-004** (SQLite/Drizzle Phase 2 schema)

---

_End of Data Model. This document is authoritative for entity definitions._
