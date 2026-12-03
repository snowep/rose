# Rose — Coding Standards

> **Status:** Authoritative. docs/vibecoding/coding-standards.md enforces implementation quality.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. TypeScript Standards

### 1.1 Configuration (Enforced by `tsconfig.json`)

```json
{
  "strict": true,
  "noUncheckedIndexedAccess": true,
  "noImplicitOverride": true,
  "noUnusedLocals": true,
  "noUnusedParameters": true,
  "noFallthroughCasesInSwitch": true,
  "forceConsistentCasingInFileNames": true
}
```

### 1.2 Type Patterns

```typescript
// ✅ Good: Explicit types, inference from Zod
import { z } from "zod";
const TaskSchema = z.object({ id: z.string().uuid(), title: z.string().min(1) });
type Task = z.infer<typeof TaskSchema>;

// ✅ Good: Discriminated unions for state
type TaskStatus =
  | { status: "backlog" }
  | { status: "assigned"; assigneeId: string }
  | { status: "in-progress"; startedAt: Date }
  | { status: "done"; completedAt: Date };

// ❌ Bad: any, loose types
function process(data: any) { ... }

// ❌ Bad: Optional chaining as crutch
const name = user?.profile?.name ?? "Unknown";
```

### 1.3 Naming

| Construct        | Convention                | Example                             |
| ---------------- | ------------------------- | ----------------------------------- |
| Types/Interfaces | PascalCase                | `Task`, `AgentProfile`              |
| Type aliases     | PascalCase                | `TaskStatus`, `DivisionId`          |
| Enums            | PascalCase singular       | `TaskPriority`                      |
| Functions        | camelCase                 | `createTask`, `validateEnv`         |
| Constants        | UPPER_SNAKE_CASE          | `MAX_TASKS_PER_SPECIALIST`          |
| Files            | kebab-case                | `task-service.ts`, `agent-card.tsx` |
| React Components | PascalCase                | `AgentCard.tsx`                     |
| Test files       | `*.test.ts` / `*.spec.ts` | `env.test.ts`                       |

---

## 2. React and Next.js Standards

### 2.1 Component Classification

```tsx
// ✅ Server Component (default) — no "use client"
export default function TaskList({ tasks }: { tasks: Task[] }) {
  return <ul>{tasks.map(t => <TaskRow key={t.id} task={t} />)}</ul>;
}

// ✅ Client Component — only when needed
"use client";
import { useState } from "react";
export default function TaskFilter() {
  const [filter, setFilter] = useState<TaskStatus>("all");
  return <Select value={filter} onChange={setFilter} options={...} />;
}
```

### 2.2 Data Fetching

```tsx
// ✅ Server Component fetches directly
import { getTasks } from "@/domains/tasks/service";

export default async function TasksPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const params = await searchParams;
  const tasks = await getTasks({ status: params.status });
  return <TaskList tasks={tasks} />;
}

// ❌ Client Component fetching — no SSR, race conditions
"use client";
useEffect(() => { fetch("/api/tasks").then(...) }, []);
```

### 2.3 Props and Children

```tsx
// ✅ Explicit children type
interface CardProps {
  title: string;
  children: React.ReactNode;
  onAction?: () => void;
}

// ✅ Discriminated union for variants
type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
interface ButtonProps {
  variant?: ButtonVariant;
  onClick: () => void;
  children: React.ReactNode;
}
```

---

## 3. MUI Standards

### 3.1 Atomic Design Enforcement

```tsx
// ✅ Atom: wraps single MUI component
// src/components/atoms/Button/Button.tsx
import Button from "@mui/material/Button";
import type { ButtonProps } from "@mui/material/Button";

export default function RoseButton({
  variant = "primary",
  ...props
}: ButtonProps & { variant?: ButtonVariant }) {
  return <Button variant={variant === "ghost" ? "outlined" : "contained"} {...props} />;
}

// ✅ Molecule: composes atoms
// src/components/molecules/AgentCard/AgentCard.tsx
import RoseButton from "@/components/atoms/Button";
import RoseAvatar from "@/components/atoms/Avatar";
import RoseChip from "@/components/atoms/Chip";
import RoseTypography from "@/components/atoms/Typography";

export default function AgentCard({ agent }: { agent: AgentProfile }) {
  return (
    <Box>
      <RoseAvatar src={agent.avatar} />
      <RoseTypography variant="h6">{agent.name}</RoseTypography>
      <RoseChip label={agent.role} color={agent.divisionColor} />
      <RoseButton onClick={() => delegate(agent.id)}>Delegate</RoseButton>
    </Box>
  );
}

// ❌ Feature using MUI directly
import Button from "@mui/material/Button"; // FORBIDDEN in features/
```

### 3.2 Theming

```tsx
// ✅ Theme tokens only
<Box sx={{ bgcolor: "background.paper", p: 3, borderRadius: 2 }}>
  <Typography color="text.secondary" variant="body2">
    {content}
  </Typography>
</Box>

// ❌ Hardcoded values
<Box sx={{ bgcolor: "#1e1e1e", padding: "24px", borderRadius: "16px" }}>
  <Typography color="#b0b0b0">{content}</Typography>
</Box>
```

### 3.3 Component Overrides

```typescript
// src/theme/overrides.ts
export const componentOverrides = {
  MuiButton: {
    styleOverrides: {
      root: { textTransform: "none", fontWeight: 500 },
      containedPrimary: { "&:hover": { bgcolor: "primary.dark" } },
    },
  },
  MuiCard: {
    styleOverrides: { root: { border: "1px solid", borderColor: "divider" } },
  },
};
```

---

## 4. Backend and Domain Standards

### 4.1 Service Layer (Pure Functions)

```typescript
// src/domains/tasks/service.ts
export interface CreateTaskInput {
  title: string;
  description: string;
  divisionId: DivisionId;
  priority: TaskPriority;
  acceptanceCriteria: string[];
  dueAt?: Date;
}

export interface TaskService {
  createTask(input: CreateTaskInput, reporterId: string): Promise<Task>;
  assignTask(taskId: string, assigneeId: string): Promise<Task>;
  completeTask(taskId: string, artifacts: ArtifactRef[]): Promise<Task>;
}

// Implementation delegates to repository (interface)
export function createTaskService(repo: TaskRepository): TaskService {
  return {
    async createTask(input, reporterId) {
      // Pure business logic: validation, defaults, invariants
      if (input.title.trim().length === 0) throw new Error("Title required");
      const task = createTaskEntity(input, reporterId);
      await repo.save(task);
      return task;
    },
    // ...
  };
}
```

### 4.2 Repository Interface

```typescript
// src/domains/tasks/repository.ts
export interface TaskRepository {
  save(task: Task): Promise<void>;
  findById(id: string): Promise<Task | null>;
  findByDivision(divisionId: DivisionId, filters?: TaskFilters): Promise<Task[]>;
  findByAssignee(assigneeId: string): Promise<Task[]>;
}

// Phase 1: In-memory implementation for tests
// Phase 2: Drizzle implementation in src/infrastructure/
```

### 4.3 API Route Pattern

```typescript
// src/app/api/tasks/route.ts
import { NextRequest, NextResponse } from "next/server";
import { createTaskSchema } from "./schemas";
import { createTaskService } from "@/domains/tasks/service";
import { createTaskRepository } from "@/infrastructure/tasks/repository"; // Phase 2

export async function POST(request: NextRequest) {
  const body = await request.json();
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: { code: "VALIDATION_ERROR", message: "Invalid input", details: parsed.error.issues },
      },
      { status: 400 },
    );
  }

  const service = createTaskService(createTaskRepository());
  const task = await service.createTask(parsed.data, "principal"); // Phase 1: hardcoded

  return NextResponse.json(
    { data: task, meta: { timestamp: new Date().toISOString(), requestId: crypto.randomUUID() } },
    { status: 201 },
  );
}
```

---

## 5. Database Standards (Phase 2+)

- **Drizzle ORM** — schema in `src/infrastructure/db/schema/`
- **Migrations** — `pnpm db:generate` → `pnpm db:migrate`
- **Types** — inferred from schema; no manual types
- **Queries** — in repository implementations only
- **Transactions** — for multi-table operations

---

## 6. Error Handling

```typescript
// ✅ Domain errors as typed classes
export class TaskNotFoundError extends Error {
  constructor(public readonly taskId: string) {
    super(`Task not found: ${taskId}`);
    this.name = "TaskNotFoundError";
  }
}

export class TaskConflictError extends Error {
  constructor(
    public readonly taskId: string,
    public readonly currentVersion: number,
  ) {
    super(`Task ${taskId} modified (version ${currentVersion})`);
    this.name = "TaskConflictError";
  }
}

// ✅ API routes map to HTTP codes
try {
  await service.assignTask(id, assigneeId);
} catch (e) {
  if (e instanceof TaskNotFoundError) return notFound();
  if (e instanceof TaskConflictError) return conflict(e.currentVersion);
  throw e; // 500
}
```

---

## 7. Logging

```typescript
// src/lib/logger.ts
export const logger = {
  info: (message: string, meta?: Record<string, unknown>) =>
    console.log(
      JSON.stringify({ level: "info", message, ...meta, timestamp: new Date().toISOString() }),
    ),
  warn: (message: string, meta?: Record<string, unknown>) =>
    console.warn(
      JSON.stringify({ level: "warn", message, ...meta, timestamp: new Date().toISOString() }),
    ),
  error: (message: string, error: Error, meta?: Record<string, unknown>) =>
    console.error(
      JSON.stringify({
        level: "error",
        message,
        error: error.message,
        stack: error.stack,
        ...meta,
        timestamp: new Date().toISOString(),
      }),
    ),
};

// Usage
logger.info("Task created", { taskId: task.id, divisionId: task.divisionId });
logger.error("Agent invocation failed", error, { agentId, taskId });
```

---

## 8. Naming and File Organization

| Category           | Pattern                                      | Example                                                          |
| ------------------ | -------------------------------------------- | ---------------------------------------------------------------- |
| Domain types       | `src/domains/<domain>/types.ts`              | `src/domains/tasks/types.ts`                                     |
| Domain service     | `src/domains/<domain>/service.ts`            | `src/domains/tasks/service.ts`                                   |
| Domain repository  | `src/domains/<domain>/repository.ts`         | `src/domains/tasks/repository.ts`                                |
| API route          | `src/app/api/<resource>/route.ts`            | `src/app/api/tasks/route.ts`                                     |
| API schema         | `src/app/api/<resource>/schemas.ts`          | `src/app/api/tasks/schemas.ts`                                   |
| Atom component     | `src/components/atoms/<Name>/<Name>.tsx`     | `src/components/atoms/Button/Button.tsx`                         |
| Molecule component | `src/components/molecules/<Name>/<Name>.tsx` | `src/components/molecules/AgentCard/AgentCard.tsx`               |
| Organism component | `src/components/organisms/<Name>/<Name>.tsx` | `src/components/organisms/CouncilChamber/CouncilChamber.tsx`     |
| Template           | `src/components/templates/<Name>/<Name>.tsx` | `src/components/templates/ThreePanelLayout/ThreePanelLayout.tsx` |
| Feature            | `src/components/features/<domain>/`          | `src/components/features/council/`                               |
| Unit test          | `tests/unit/<domain>/*.test.ts`              | `tests/unit/tasks/service.test.ts`                               |
| Integration test   | `tests/integration/<resource>/*.test.ts`     | `tests/integration/tasks/create.test.ts`                         |
| E2E test           | `tests/e2e/<flow>.spec.ts`                   | `tests/e2e/council-session.spec.ts`                              |

---

## 9. Reusability and Single Source of Truth

| Principle                      | Enforcement                                                        |
| ------------------------------ | ------------------------------------------------------------------ |
| **Types defined once**         | Domain owns its types; API infers from Zod; UI imports from domain |
| **Validation defined once**    | Zod schema in API route; service assumes valid input               |
| **Business logic in services** | Not in components, not in API routes, not in repositories          |
| **MUI wrapped once**           | Atoms wrap MUI; features never import MUI directly                 |
| **Theme tokens single source** | `src/theme/theme.ts` — no hardcoded values                         |

---

## 10. Cross-References

- **docs/vibecoding/CLAUDE.md** — Project instructions
- **docs/architecture/overview.md** — Domain boundaries
- **docs/architecture/data-model.md** — Entity types
- **docs/architecture/api-contracts.md** — API schemas
- **DESIGN.md** — MUI component strategy

---

_End of Coding Standards. This document is authoritative for implementation._
