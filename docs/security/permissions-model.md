# Rose — Permissions Model

> **Status:** Authoritative. docs/security/permissions-model.md defines access control layers.
> **Last updated:** 2026-12-17
> **Version:** 0.1.0

---

## 1. Three-layer security model

Rose defines three distinct security layers. Only Layer 1 is implemented in V1; Layers 2 and 3 are planned future capabilities and are explicitly marked as such.

| Layer | Name                             | Scope                                                            | Implemented in V1 |
| ----- | -------------------------------- | ---------------------------------------------------------------- | ----------------- |
| **1** | V1 single-user security boundary | Localhost-only, single Principal, same-origin enforcement        | ✅ Yes            |
| **2** | Internal execution permissions   | Workspace, process, and operation controls                       | ⏳ Planned        |
| **3** | Future organizational RBAC       | Agent roles, governance policies, approvals, delegated authority | ⏳ Planned        |

---

## 2. Layer 1: V1 single-user, local-only security boundary (implemented)

**Scope:** Single Principal operating on a developer's machine. The application binds to `127.0.0.1` only (`next dev --hostname 127.0.0.1`, `next start --hostname 127.0.0.1`) and does not expose its API to external users.

**Controls:**

- **Same-origin enforcement:** `assertLocalHost()` validates the Host header against allowed loopback hosts (`127.0.0.1`, `localhost`, `::1`) via middleware. `assertSameOrigin()` validates that the Origin header matches the Host header with exact hostname equality, exact scheme match, and exact port match. Loopback-equivalent hostnames (e.g. `127.0.0.1` vs `localhost`) are **not** treated as interchangeable — exact hostname equality is required. Requests from external origins are rejected with `403 Forbidden`.
- **Principal identity:** Implicit single user; no session cookies, no OAuth in V1, no multi-user accounts.
- **Mutating endpoints:** All POST/PUT/DELETE endpoints require principal resolution plus same-origin check. Read-only endpoints (e.g. `GET /api/health`) are exempt so localhost health probes work.
- **Sanitized errors:** Client-facing error responses never expose raw diagnostics (executable paths, stderr, member IDs, seat numbers, agent IDs).
- **No secrets in responses:** Per PRD §13, no API response contains credentials or secrets.

**What Layer 1 does NOT provide:**

- Multi-user RBAC, session-based auth, role-based access control
- Division-level isolation at an auth layer
- Cryptographic audit history or encrypted secret management

---

## 3. Layer 2: Internal execution permissions (planned)

**Scope:** Workspace, process, and operation controls governing how Rose executes code and accesses local resources.

**Planned capabilities (not implemented):**

- **Workspace isolation:** Each project/agent runs in an isolated working directory with path validation (no traversal outside workspace root)
- **Process controls:** Spawn-time executable validation, bounded timeouts, staged termination (`SIGTERM` → grace → `SIGKILL`), child-process env allowlisting (no credential inheritance)
- **Operation controls:** Rate limits per agent, concurrent execution caps, artifact size limits, timeout per invocation
- **Artifact sandboxing:** Read/write scoped to designated artifact directories

**Status:** ⏳ Planned — do not treat runtime adapter scaffolding as proof these controls are enforced.

---

## 4. Layer 3: Future organizational RBAC (planned)

**Scope:** Agent roles, governance policies, approvals, and delegated authority across Council, Division Heads, and Specialists.

**Planned role matrix (NOT implemented):**

| Role                | Scope            | Authority                                                                      |
| ------------------- | ---------------- | ------------------------------------------------------------------------------ |
| **Principal**       | Global           | All data/actions/approvals; Council composition; budget; external integrations |
| **Council Founder** | Council sessions | Convene, agenda, vote; founder approval (3-of-4 for candidate appointments)    |
| **Council Member**  | Council sessions | Vote, propose motions, dissent, access Council memory                          |
| **Division Head**   | Single division  | Manage specialists, approve division tasks, set division policy                |
| **Specialist**      | Assigned tasks   | Execute assigned tasks; produce artifacts                                      |

**Critical clarifications (correcting outdated descriptions):**

- **Division Heads do NOT serve on Council ex officio.** Division Heads are not Council members. Council seats 1–4 are Permanent Founders; seats 5–11 are at-large members appointed through governance.
- **No Chair or founder hierarchy.** All four Permanent Founders are equal; seat number is positional, not hierarchical.
- **Council quorum is 6 of 11** (ordinary sessions) or 4 attending founders (initial founder seating session).
- **Founder approval for candidate appointments is 3 of 4.**

**Planned permission matrix (not enforced):**

| Action                      | Principal | Council Founder | Council Member | Division Head | Specialist |
| --------------------------- | --------- | --------------- | -------------- | ------------- | ---------- |
| Convene session             | ✅        | ✅              | ❌             | ❌            | ❌         |
| Vote on motion              | ✅        | ✅              | ✅             | ❌            | ❌         |
| Manage Council composition  | ✅        | ❌              | ❌             | ❌            | ❌         |
| Assign Division Head        | ✅        | ❌              | ❌             | ❌            | ❌         |
| Approve task (own division) | ✅        | ❌              | ❌             | ✅            | ❌         |
| Create policy               | ✅        | ✅              | ❌             | ❌            | ❌         |
| Approve policy              | ✅        | ❌              | ❌             | ❌            | ❌         |
| View audit log              | ✅        | ✅              | ❌             | ❌            | ❌         |

---

## 5. Persistence model (corrected)

V1 uses **SQLite + Drizzle ORM** (implemented in V1, not Phase 2), **not** filesystem persistence. Older documentation describing Phase 1 filesystem persistence (`.rose/` JSON/Markdown files) is obsolete and does not describe the implemented database schema.

Cryptographic audit history and encrypted secret management are **not demonstrated as implemented features** and are planned for post-V1.

---

## 6. Cross-References

- **PRD.md** §4 (User roles), §13 (Security)
- **docs/security/security-model.md** — Security architecture and local-only boundary
- **docs/architecture/api-contracts.md** — Same-origin protections and base URL
- **docs/architecture/overview.md** §8 (Security boundaries)
- **docs/architecture/data-model.md** — Entity ownership and SQLite schema

_End of Permissions Model. This document is authoritative for access control layers._
