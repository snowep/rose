# Rose — Design Specification

> **Status:** Authoritative. Root DESIGN.md is the single source of truth for UI/UX.
> **Last updated:** 2026-12-18
> **Version:** 0.2.0

---

## 1. Product Design Direction

Rose is a **command center**, not a dashboard. Its aesthetic draws from:

- Mission control rooms — dense, scannable, status-at-a-glance
- Architectural drawings — precise, structured, intentional
- Council chambers — egalitarian seating, clear hierarchy of speech

**No:** Marketing landing page tropes, hero illustrations, gradient blobs, "AI sparkle" aesthetics, generous whitespace for its own sake.

**Yes:** High information density, monospace data, sharp typography, purposeful color coding, motion that communicates state change.

---

## 2. Visual Language and Art Direction

### 2.1 Color Token Strategy

Rose Noir uses a near-black plum canvas with a single rose primary accent.
Brass, violet and cyan are reserved for semantic or feature-specific use,
not decorative gradients.

| Token                | Value                       | Usage                                    |
| -------------------- | --------------------------- | ---------------------------------------- |
| `background.default` | `#0D0A0C`                   | Canvas                                   |
| `background.paper`   | `#161114`                   | Primary panels and navigation            |
| `surface.overlay`    | `#1F171C`                   | Dialogs and overlays                     |
| `surface.elevated`   | `#291E24`                   | Menus, tooltips and elevated surfaces    |
| `primary.main`       | `#F0347B`                   | Rose accent, focus and active indicators |
| `primary.dark`       | `#D01F63`                   | Filled primary actions                   |
| `accent.brass`       | `#E3B341`                   | Attention and selected data accents      |
| `accent.violet`      | `#A855F7`                   | Secondary feature accent                 |
| `accent.cyan`        | `#33D6E8`                   | Informational feature accent             |
| `text.primary`       | `#F7F1F4`                   | Primary content                          |
| `text.secondary`     | `#C1B6BD`                   | Metadata and supporting content          |
| `divider`            | `rgba(247, 241, 244, 0.12)` | Borders and separators                   |

Filled rose actions use `#D01F63` with white text. Do not use the brighter
`#F0347B` as a large filled button background without verifying contrast.

### 2.2 Division Color Coding

Each division has a distinct accent for instant visual identification. Source of truth: `src/theme/divisions.ts`.

| Division              | Accent                  | Token                   |
| --------------------- | ----------------------- | ----------------------- |
| Development           | `#00bcd4` (cyan)        | `development`           |
| Marketing             | `#e91e63` (pink)        | `marketing`             |
| Finance               | `#4caf50` (green)       | `finance`               |
| Creative              | `#ff9800` (orange)      | `creative`              |
| Research-Intelligence | `#9575cd` (soft purple) | `research-intelligence` |
| Business-Operations   | `#90a4ae` (blue grey)   | `business-operations`   |

Text on an accent background is always `#000000`; darker tints (`onDark` in `divisions.ts`) are for accent-colored text on dark surfaces.

### 2.3 Typography System

| Role               | Font           | Size               | Weight  | Line Height |
| ------------------ | -------------- | ------------------ | ------- | ----------- |
| Display / H1-H3    | Fraunces       | 40px / 32px / 24px | 600     | 1.12-1.25   |
| H4-H6              | Inter          | 20px / 18px / 16px | 600-650 | 1.3         |
| Body Large         | Inter          | 18px               | 400     | 1.5         |
| Body               | Inter          | 16px               | 400     | 1.55        |
| Body Small         | Inter          | 14px               | 400     | 1.5         |
| Caption / Overline | JetBrains Mono | 11px               | 400-500 | 1.4         |
| Data / Code        | JetBrains Mono | 14px               | 400     | 1.5         |

Fonts are loaded with `next/font`; do not add remote stylesheet links.
Fraunces is reserved for display hierarchy, Inter for interface text, and
JetBrains Mono for metadata and machine-readable values.

### 2.4 Spacing System

Base unit: **4px**. Use a 4px grid for spacing and sizing. Standard content
insets are 24px on desktop and 16px on narrow mobile; major sections may use
32px. MUI `theme.spacing(1)` = 4px.

### 2.5 Surface Hierarchy

| Level        | Background | Border         | Radius | Use Case                     |
| ------------ | ---------- | -------------- | ------ | ---------------------------- |
| 0 (canvas)   | `#0D0A0C`  | none           | none   | Application background       |
| 1 (paper)    | `#161114`  | subtle divider | 12px   | Panels, cards and navigation |
| 2 (overlay)  | `#1F171C`  | subtle divider | 12px   | Dialogs and overlays         |
| 3 (elevated) | `#291E24`  | subtle divider | 12px   | Menus, tooltips and popovers |

Cards use a 12px radius. Controls use an 8px radius. Avoid decorative glow,
heavy shadows and excessive gradient surfaces. The global grain and vignette
remain subtle and must not reduce text contrast.

---

## 3. Design Principles

| Principle                      | Application                                                            |
| ------------------------------ | ---------------------------------------------------------------------- |
| **Density over breathability** | Default to compact; user expands, not the reverse.                     |
| **Text over icons**            | Icons supplement, never replace labels. Tooltips on hover only.        |
| **State is visible**           | Every entity shows status: idle, working, blocked, done, error.        |
| **Provenance always**          | Every artifact, decision, task shows: who, when, source, approval.     |
| **Keyboard parity**            | Every mouse action has a keyboard equivalent (⌘K, arrows, Enter, Esc). |
| **No mystery meat**            | No hidden gestures, no hover-only affordances on touch.                |
| **Error as information**       | Errors explain: what failed, why, what to do, audit link.              |

---

## 4. Material UI Component Strategy

- **MUI v9** (compatible with Next.js 15 + React 19).
- **CSS variables** (`cssVariables: true`) for theming — enables runtime theme switching.
- **Component overrides** in `theme.components` — not `sx` prop abuse.
- **Atomic Design mapping:**
  - Atoms → MUI base components (Button, Typography, IconButton, Chip, Avatar, Tooltip)
  - Molecules → Composed atoms (AgentCard, TaskRow, DecisionBadge, MemoryNode)
  - Organisms → Feature-specific (CouncilChamber, DivisionOffice, TaskBoard, GovernanceQueue)
  - Templates → Page layouts (ThreePanelLayout, TwoPanelLayout, CenteredLayout)

**Do not** use MUI Joy UI, MUI X (DataGrid Pro), or experimental labs components without ADR.

---

## 5. Theme Architecture

```
/src/theme/
  theme.ts           # createTheme() — tokens, palette, typography, components
  ThemeRegistry.tsx  # Client provider: ThemeProvider + CssBaseline + CacheProvider
  divisions.ts       # Division color tokens, icons, labels
  overrides.ts       # MUI component style overrides (Button, Card, Table, etc.)
  css-vars.css       # Global CSS variable fallbacks for non-MUI content
/src/styles/globals.css # Canvas, grain, vignette, focus and reduced-motion baseline
```

**Theme switching:** Dark default with optional light mode per Q26 decision (dark default, optional light mode). Light mode implementation deferred to V1-2+ (ADR-003).

---

## 6. Component Architecture Using Atomic Design

```
src/components/
  atoms/              # Single-responsibility, no business logic
    Button/
    Typography/
    Icon/
    Badge/
    Avatar/
    Chip/
    Tooltip/
    Input/
    Select/
    ...
  molecules/          # Compose atoms; may have local UI state
    AgentCard/        # Avatar + name + role + status + division badge
    TaskRow/          # Title + assignee + status + due + actions
    DecisionBadge/    # Vote count + outcome + dissent indicator
    MemoryNode/       # Title + type + tags + timestamp + links
    CouncilSeat/      # Seat number + occupant + voting state + presence
    DivisionBadge/    # Icon + label + color accent
    ...
  organisms/          # Substantial sections; receive data via props
    CouncilChamber/   # 11 seats in circle + agenda + minutes + controls
    DivisionOffice/   # Header + specialist roster + task board + metrics
    TaskBoard/        # Kanban columns + drag-drop + filtering
    GovernanceQueue/  # Grouped by approver + status + bulk actions
    ConversationThread/ # Messages + context panel + delegation controls
    AnalyticsDashboard/ # Charts + KPI cards + time-range selector
    ...
  templates/          # Page-level layout compositions
    ThreePanelLayout/ # Left rail + center + right context panel
    TwoPanelLayout/   # Left rail + center (no right panel)
    CenteredLayout/   # Single centered column (auth, settings)
    ...
  features/           # Feature-specific compositions (not reusable)
    council/
    divisions/
    memory/
    tasks/
    governance/
    analytics/
    settings/
    ...
```

**Rules:**

- Atoms/molecules: pure presentational, no data fetching, no side effects.
- Organisms: receive data via props; may contain client-state (open/closed, filters).
- Templates: compose organisms; handle URL state, data fetching (via Server Components).
- Features: page-specific glue; do not export for reuse.

---

## 7. Navigation and Information Architecture

### 7.1 Primary Navigation (Left Rail — Persistent)

| Item       | Route         | Icon             | Badge             |
| ---------- | ------------- | ---------------- | ----------------- |
| Council    | `/council`    | `AccountBalance` | Session status    |
| Divisions  | `/divisions`  | `Business`       | Active tasks      |
| Memory     | `/memory`     | `LibraryBooks`   | Unread count      |
| Tasks      | `/tasks`      | `Assignment`     | My assigned       |
| Governance | `/governance` | `Gavel`          | Pending approvals |
| Analytics  | `/analytics`  | `Analytics`      | —                 |
| Settings   | `/settings`   | `Settings`       | —                 |

### 7.2 Secondary Navigation (Contextual — Per Section)

- **Council:** Sessions | Members | Decisions | Rules
- **Divisions:** Overview | Engineering | Research | Design | Operations | Strategy | Governance
- **Memory:** Graph | Decisions | Knowledge | Artifacts | Search
- **Tasks:** Board | List | Calendar | My Tasks | Delegated
- **Governance:** Queue | Policies | Audit Log | Escalations
- **Analytics:** Council | Divisions | Specialists | Memory | Custom

### 7.3 Command Palette (⌘K)

Global search + actions: jump to agent, task, decision, document; create task; convene council; open settings.

---

## 8. Desktop, Tablet, and Mobile Behavior

| Viewport                | Left Rail          | Center           | Right Panel         | Interactions                                |
| ----------------------- | ------------------ | ---------------- | ------------------- | ------------------------------------------- |
| **Desktop** (≥1024px)   | Persistent (280px) | Flex (min 600px) | Collapsible (360px) | Hover states, keyboard shortcuts, drag-drop |
| **Tablet** (768–1023px) | Collapsible drawer | Full width       | Bottom sheet        | Touch targets ≥44px, swipe gestures         |
| **Mobile** (≤767px)     | Bottom nav bar     | Full width       | Bottom sheet        | Bottom nav (5 items max), pull-to-refresh   |

**Breakpoints:** Desktop begins at `1024px` (shared threshold used by AppShell and AppBar). Tablet is `768–1023px`, Mobile is `≤767px`. Mobile uses a five-destination BottomNavigation; the More action opens the existing MUI Drawer for secondary destinations.

> **V1 note:** The right-side context panel (360px, collapsible) is deferred. Desktop V1 ships as a two-panel shell: persistent 280px left rail + flexible center. No empty or fake panels are rendered.

---

## 9. Dashboard Design Requirements

### 9.1 Council Chamber (Primary View)

- **Layout:** 11 seats in ellipse — 4 Permanent Founders at seats 1-4 (top), 7 vacant at-large seats (5-11 distributed), no Chair position.
- **Seat visual:** Avatar + name + role badge + voting indicator (✓/✗/⏳/🗣) + presence dot.
- **Center:** Active motion/agenda item + timer + vote breakdown.
- **Right panel:** Session minutes (live), decision history, founder approval status.
- **Responsive:** Tablet — stack seats vertically with compact cards. Mobile — carousel + bottom sheet for details.

### 9.2 Division Office

- **Header:** Division name + accent bar + Head avatar + specialist count + capacity bar.
- **Roster:** Grid of AgentCards — filterable by status, role, current task.
- **Task Board:** 4 columns (Backlog → In Progress → Review → Done) — WIP limits shown.
- **Metrics row:** Throughput, cycle time, blocker count, specialist utilization.
- **Cross-division deps:** Visual lines to other division boards (toggleable).

### 9.3 Specialist Visualization

AgentCard shows:

- Avatar (generated from role + division color)
- Name + role title
- Division badge (color-coded)
- Status: `idle` | `working` | `blocked` | `review` | `offline`
- Current task (truncated, tooltip full)
- Last active timestamp
- Quick actions: View profile, Delegate, Message

---

## 10. Agent and Conversation Interface Requirements

- **Conversation thread:** Not chat bubbles. Structured entries: `User Request` | `Agent Plan` | `Tool Calls` | `Artifacts Produced` | `Questions` | `Completion`.
- **Context panel (right):** Task spec, linked memory, governance rules, related decisions.
- **Delegation UI:** Modal — target agent picker (filtered by division/capability), scope editor (markdown), deadline picker, context attachments.
- **Search:** Faceted — by agent, task, date range, decision ref, artifact type.

---

## 11. Memory, Task, Analytics, Settings Interfaces

### Memory

- **Graph view:** Force-directed — entities (decisions, artifacts, agents) + relationships. Filter by division, type, date.
- **List view:** Virtualized table — sortable, filterable, bulk actions.
- **Detail:** Provenance chain, versions, dependents, search highlights.

### Tasks

- **Board:** Kanban (default) + List + Calendar toggle.
- **Detail drawer:** Spec, assignments, history, artifacts, approvals, comments.
- **Creation:** Wizard — title, description, division, assignee, scope, deadline, acceptance criteria, context links.

### Analytics

- **KPI cards:** Council attendance, decision velocity, division throughput, specialist load, memory growth.
- **Charts:** Time-series (velocity, cycle time), distribution (workload, task types), Sankey (cross-division flow).
- **Export:** CSV, PNG, scheduled reports (Phase 2+).

### Settings

- **Principal profile:** Name, avatar, notification preferences, CLI config.
- **Council:** Composition, terms, quorum rules, session schedule.
- **Divisions:** Charters, Head assignments, specialist roles, capacity limits.
- **Policies:** Approval thresholds, escalation timers, retention rules.
- **Integrations:** (Phase 2+) External services, webhooks, API keys.

---

## 12. Interaction Patterns

| Pattern           | Specification                                                                         |
| ----------------- | ------------------------------------------------------------------------------------- |
| **Click**         | Primary action — navigate, confirm, execute                                           |
| **Right-click**   | Context menu — secondary actions (copy link, duplicate, archive)                      |
| **Double-click**  | Rename inline (labels, task titles)                                                   |
| **Drag-drop**     | Task board columns, Council seat rearrangement (Founder only), Memory graph layout    |
| **Hover**         | Tooltips (200ms delay), row actions, preview popovers                                 |
| **Focus**         | Visible ring (2px primary), trap in modals/drawers                                    |
| **Keyboard**      | `Tab`/`Shift+Tab` navigation, `Enter` activate, `Esc` dismiss, `⌘K` palette, `?` help |
| **Swipe (touch)** | Drawer open/close, task card actions, bottom sheet dismiss                            |

---

## 13. Loading, Empty, Error, Success States

| State                | Pattern                                                                | Duration           |
| -------------------- | ---------------------------------------------------------------------- | ------------------ |
| **Initial load**     | Skeleton screens matching final layout — no spinners                   | Until data arrives |
| **Subsequent loads** | Inline shimmer on affected region                                      | Until data arrives |
| **Empty**            | Actionable message: "No tasks yet. [Create task] or [View backlog]"    | Persistent         |
| **Error (inline)**   | Red banner + icon + message + [Retry] + [View audit log]               | Until dismissed    |
| **Error (toast)**    | Top-right, auto-dismiss 5s, persistent if critical                     | 5s / persistent    |
| **Success (toast)**  | Top-right, green, auto-dismiss 3s                                      | 3s                 |
| **Success (inline)** | Brief confirmation in context (e.g., "Task assigned to Research Lead") | 2s fade            |

---

## 14. Motion and Animation Rules

| Property           | Value                                                             |
| ------------------ | ----------------------------------------------------------------- |
| **Easing**         | `cubic-bezier(0.2, 0, 0.2, 1)` (Material standard)                |
| **Duration**       | 150ms (micro), 250ms (standard), 350ms (macro)                    |
| **Reduced motion** | `@media (prefers-reduced-motion: reduce)` → 0ms all transitions   |
| **Choreography**   | Stagger 50ms for lists; parent before children                    |
| **No**             | Parallax, bounce, elastic, auto-playing carousels, infinite loops |

---

## 15. Accessibility Requirements

- **WCAG 2.2 AA** minimum.
- **Semantic HTML:** `<nav>`, `<main>`, `<section>`, `<article>`, `<aside>`, heading hierarchy.
- **ARIA:** Labels on icon buttons, live regions for toasts/status, `aria-expanded` on collapsible.
- **Focus:** Visible outline (2px solid primary, 2px offset), never `outline: none`.
- **Color contrast:** ≥4.5:1 text, ≥3:1 UI elements. Division colors tested against dark backgrounds.
- **Target size:** interactive targets are at least 24×24 CSS px or meet a WCAG 2.2 spacing exception; Rose shell controls target 44×44 px minimum.
- **Focus not obscured:** fixed AppBars, Drawers and BottomNavigation must not completely cover the focused component.
- **Dragging:** every drag interaction has an equivalent single-pointer operation that does not require dragging.
- **Keyboard:** All interactive elements reachable and operable. Focus trap in modals/drawers.
- **Screen readers:** Tested with NVDA (Windows) + VoiceOver (macOS).
- **Reduced motion:** Respected globally via theme.

---

## 16. Design Acceptance Criteria

| Criterion | Verification                                                                    |
| --------- | ------------------------------------------------------------------------------- |
| **DA-1**  | Council Chamber renders 11 seats with correct states on desktop, tablet, mobile |
| **DA-2**  | Division offices show distinct accent colors, specialist rosters, task boards   |
| **DA-3**  | AgentCard displays all required fields; status updates in real-time             |
| **DA-4**  | Conversation thread shows structured entries (not chat bubbles)                 |
| **DA-5**  | Memory graph + list views both functional; search works                         |
| **DA-6**  | Task board drag-drop works; WIP limits enforced visually                        |
| **DA-7**  | Governance queue groups by approver; bulk actions work                          |
| **DA-8**  | Analytics KPI cards + charts render with real data                              |
| **DA-9**  | Command palette (⌘K) opens <100ms; searches all entities                        |
| **DA-10** | WCAG 2.2 AA audit passes (axe-core + manual)                                    |
| **DA-11** | No layout shift (CLS < 0.1) on all core pages                                   |
| **DA-12** | Theme tokens used consistently — no hardcoded colors in components              |

---

## 17. Cross-References

- **PRD.md** — Functional requirements, requirements baseline (111-question interview + 39-question visual design decisions preserved separately)
- **docs/architecture/overview.md** — Component boundaries, data flow
- **docs/vibecoding/coding-standards.md** — MUI usage standards, Atomic Design enforcement
- **src/theme/theme.ts** — Token implementations
- **src/components/** — Component implementations

---

_End of DESIGN. This document is authoritative. Visual implementation must not diverge without updating this file._
