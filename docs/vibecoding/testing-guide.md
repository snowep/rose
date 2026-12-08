# Rose — Testing Guide

> **Status:** Authoritative. docs/vibecoding/testing-guide.md defines test requirements.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Test Pyramid

```
        E2E (Playwright)          ← 10-20 critical flows
       /           \
   Integration (Vitest)            ← API routes → services → repo
  /               \
Unit (Vitest)                        ← Domain services, utilities, components
```

**Target distribution:** 70% unit, 20% integration, 10% E2E.

---

## 2. Unit Testing (Vitest)

### 2.1 What to Test

- Domain services (pure functions)
- Validation schemas (Zod)
- Utility functions
- React components (atoms, molecules — rendering, props, callbacks)
- Type guards, mappers, transformers

### 2.2 Patterns

```typescript
// tests/unit/domains/tasks/service.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createTaskService } from "@/domains/tasks/service";
import { InMemoryTaskRepository } from "@/tests/fixtures/task-repository";

describe("TaskService", () => {
  let repo: InMemoryTaskRepository;
  let service: ReturnType<typeof createTaskService>;

  beforeEach(() => {
    repo = new InMemoryTaskRepository();
    service = createTaskService(repo);
  });

  it("creates task with defaults", async () => {
    const task = await service.createTask(
      {
        title: "Test Task",
        description: "Desc",
        divisionId: "engineering",
        priority: "normal",
        acceptanceCriteria: [],
      },
      "principal",
    );

    expect(task.id).toBeDefined();
    expect(task.status).toBe("backlog");
    expect(task.reporterId).toBe("principal");
  });

  it("rejects empty title", async () => {
    await expect(
      service.createTask(
        {
          title: "",
          description: "Desc",
          divisionId: "engineering",
          priority: "normal",
          acceptanceCriteria: [],
        },
        "principal",
      ),
    ).rejects.toThrow("Title required");
  });
});
```

### 2.3 Component Testing

```tsx
// tests/unit/components/molecules/AgentCard.test.tsx
import { render, screen, fireEvent } from "@testing-library/react";
import AgentCard from "@/components/molecules/AgentCard";

const mockAgent = {
  id: "agent-1",
  name: "Research Lead",
  role: "Senior Researcher",
  divisionId: "research" as const,
  status: "available" as const,
  currentTask: null,
  lastActive: new Date(),
};

it("renders agent name and role", () => {
  render(<AgentCard agent={mockAgent} onDelegate={vi.fn()} />);
  expect(screen.getByText("Research Lead")).toBeInTheDocument();
  expect(screen.getByText("Senior Researcher")).toBeInTheDocument();
});

it("calls onDelegate when button clicked", () => {
  const onDelegate = vi.fn();
  render(<AgentCard agent={mockAgent} onDelegate={onDelegate} />);
  fireEvent.click(screen.getByRole("button", { name: /delegate/i }));
  expect(onDelegate).toHaveBeenCalledWith("agent-1");
});
```

---

## 3. Integration Testing (Vitest)

### 3.1 What to Test

- API route handlers (request → validation → service → response)
- Repository implementations (in-memory for Phase 1)
- Cross-domain service interactions
- Middleware (auth, rate limiting — Phase 2)

### 3.2 Patterns

```typescript
// tests/integration/tasks/create.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import { POST } from "@/app/api/tasks/route";
import { createTaskService } from "@/domains/tasks/service";
import { InMemoryTaskRepository } from "@/tests/fixtures/task-repository";

describe("POST /api/tasks", () => {
  let service: ReturnType<typeof createTaskService>;

  beforeEach(() => {
    const repo = new InMemoryTaskRepository();
    service = createTaskService(repo);
  });

  it("returns 201 with created task", async () => {
    const request = new Request("http://localhost:3000/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: "New Task",
        description: "Description",
        divisionId: "engineering",
        priority: "high",
        acceptanceCriteria: ["Criterion 1"],
      }),
    });

    const response = await POST(request);
    expect(response.status).toBe(201);

    const body = await response.json();
    expect(body.data.title).toBe("New Task");
    expect(body.data.status).toBe("backlog");
    expect(body.meta.requestId).toBeDefined();
  });

  it("returns 400 for invalid input", async () => {
    const request = new Request("http://localhost:3000/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "" }), // Missing required fields
    });

    const response = await POST(request);
    expect(response.status).toBe(400);

    const body = await response.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });
});
```

---

## 4. E2E Testing (Playwright)

### 4.1 What to Test

- Critical user flows (Council session, task delegation, governance approval)
- Navigation and routing
- Responsive behavior (desktop, tablet, mobile)
- Accessibility (axe-core injection)
- No console errors

### 4.2 Patterns

```typescript
// tests/e2e/council-session.spec.ts
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("Council Session Flow", () => {
  test("Principal can convene session and see 11 seats", async ({ page }) => {
    await page.goto("/council");
    await page.getByRole("button", { name: /convene session/i }).click();
    await expect(page.getByText(/session convened/i)).toBeVisible();
    await expect(page.locator('[data-testid="council-seat"]')).toHaveCount(11);
  });

  test("Founder approval tools are visible", async ({ page }) => {
    await page.goto("/council");
    await page.getByRole("button", { name: /convene session/i }).click();
    await expect(page.getByRole("button", { name: /gavel/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /timer/i })).toBeVisible();
  });

  test("No accessibility violations", async ({ page }) => {
    await page.goto("/council");
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toHaveLength(0);
  });

  test("No console errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    await page.goto("/council");
    await page.waitForLoadState("networkidle");
    expect(errors).toHaveLength(0);
  });
});
```

### 4.3 Responsive Testing

```typescript
// tests/e2e/responsive.spec.ts
import { test, expect } from "@playwright/test";

const viewports = [
  { name: "mobile", width: 375, height: 667 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 720 },
];

for (const vp of viewports) {
  test(`Council page renders at ${vp.name} (${vp.width}px)`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto("/council");
    await expect(page.locator("header")).toBeVisible();
    await expect(page.getByText("Rose")).toBeVisible();
  });
}
```

---

## 5. Test Data and Fixtures

### 5.1 Fixture Location

```
tests/
  fixtures/
    task-repository.ts      # In-memory TaskRepository impl
    council-repository.ts   # In-memory CouncilRepository impl
    agent-registry.ts       # Mock AgentProfile[]
    division-data.ts        # Mock Division[]
    builders/
      task-builder.ts       # Factory for Task entities
      agent-builder.ts      # Factory for AgentProfile
```

### 5.2 Builder Pattern

```typescript
// tests/fixtures/builders/task-builder.ts
import type { Task } from "@/domains/tasks/types";

export function createTask(overrides: Partial<Task> = {}): Task {
  return {
    id: "task-" + Math.random().toString(36).slice(2),
    title: "Test Task",
    description: "Test description",
    divisionId: "engineering",
    reporterId: "principal",
    status: "backlog",
    priority: "normal",
    acceptanceCriteria: [],
    dependencies: [],
    artifacts: [],
    approvals: [],
    createdAt: new Date(),
    ...overrides,
  };
}
```

## 5.3 Claude Code CLI Fixture

The `claude` CLI is invoked as a subprocess (`tests/fixtures/fake-claude-cli.js` + `tests/fixtures/claude.cmd` Windows shim) so every Claude Code lifecycle path can be tested deterministically without real Claude Code credentials.

Behavior is controlled exclusively by environment variables:

| Variable               | Values                                                                         | Purpose                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `FAKE_CLAUDE_MODE`     | `succeed` (default), `fail`, `auth`, `exit-nonzero`, `timeout`, `slow-succeed` | Exit code, stderr/stdout, and whether the child exits at all                                                          |
| `FAKE_CLAUDE_DELAY_MS` | milliseconds                                                                   | Artificial delay before replying (`slow-succeed` defaults to 2000ms)                                                  |
| `FAKE_CLAUDE_ECHO_ENV` | `1`                                                                            | Print every env var to stdout (asserts `CLAUDE_CODE_NON_INTERACTIVE=1` is passed, and that no other parent env leaks) |

The adapter spawns `claude -p <prompt>` with `CLAUDE_CODE_NON_INTERACTIVE=1`. Tests assert each lifecycle classification:

- `succeed` → exit 0, stdout response → `success`
- `auth` → exit 1, stderr contains "auth" → `auth`
- `fail`/`exit-nonzero` → non-zero exit, stderr → `execution`
- `timeout` → child never exits → adapter kills it → `timeout`
- `slow-succeed` + abort signal → child killed → `cancelled`

Example:

```typescript
process.env.FAKE_CLAUDE_MODE = "timeout";
const result = await adapter.invoke(invocation);
expect(result.errorType).toBe("timeout");
```

---

## 6. Regression Testing

- **Run full suite before every completion claim**
- **CI runs on every push/PR** (ADR-007)
- **Flaky test protocol:** Re-run once → if persists, fix or mark with `test.flaky()` + reason
- **Snapshot tests** for critical UI (Council Chamber, Division Office) — Phase 2

---

## 7. Accessibility Testing

```typescript
// Integrated in every E2E test
import AxeBuilder from "@axe-core/playwright";

const results = await new AxeBuilder({ page })
  .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
  .analyze();
expect(results.violations).toHaveLength(0);
```

**Also test manually with:** NVDA (Windows), VoiceOver (macOS).

---

## 8. CI Verification

```yaml
# .github/workflows/ci.yml (ADR-007)
jobs:
  unit-tests:
    steps:
      - run: pnpm test
  e2e-tests:
    steps:
      - run: pnpm exec playwright install --with-deps chromium
      - run: pnpm test:e2e
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-report
          path: playwright-report
```

---

## 9. Cross-References

- **docs/vibecoding/coding-standards.md** — Test file naming, patterns
- **docs/vibecoding/definition-of-done.md** — Completion criteria
- **ADR-006** — Testing strategy decisions
- **docs/architecture/overview.md** §9 — Testing architecture

---

_End of Testing Guide. This document is authoritative for test implementation._
