# Rose — Security Model

> **Status:** Authoritative. docs/security/security-model.md defines security architecture.
> **Last updated:** 2026-12-17
> **Version:** 0.1.0

---

## 1. Threat model

| Asset                       | Threats                       | Mitigations                                                        |
| --------------------------- | ----------------------------- | ------------------------------------------------------------------ |
| **Organizational memory**   | Exfiltration, tampering, loss | Local-first SQLite; audit log; Principal controls export           |
| **Agent conversations**     | Injection, leakage            | Structured I/O only; no raw prompt passing; sandboxed working dirs |
| **Governance decisions**    | Repudiation, bypass           | Immutable audit log; quorum enforcement                            |
| **Claude Code credentials** | Theft, misuse                 | Uses Principal's auth; no separate credentials stored              |
| **Task artifacts**          | Malicious code execution      | No auto-execution; Principal reviews                               |

**No external network calls** except Anthropic via `claude` CLI using the Principal's authentication.

---

## 2. Security boundary (V1)

```text
┌─────────────────────────────────────────────────────────────┐
│              PRINCIPAL TRUST ZONE (LOCALHOST ONLY)           │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │   Browser   │  │  Backend    │  │  Claude Code CLI    │  │
│  │  (React)    │◄─►│  (Next.js)  │◄─►│  (Subprocess)       │  │
│  └─────────────┘  └──────┬──────┘  └─────────────────────┘  │
│                         │                                    │
│              ┌──────────▼──────────┐                         │
│              │   SQLite (rose.db)   │                         │
│              └─────────────────────┘                         │
└─────────────────────────────────────────────────────────────┘
```

**Key controls:**

- **Loopback-only binding:** Backend binds to `127.0.0.1` only (`next dev --hostname 127.0.0.1`, `next start --hostname 127.0.0.1`). No public URL, no external exposure.
- **Same-origin enforcement:** Middleware validates the Host header (`assertLocalHost()`) against allowed loopback hosts (`127.0.0.1`, `localhost`, `::1`) for every API request. Mutating requests (POST/PUT/PATCH/DELETE) additionally require `assertSameOrigin()` — the Origin header must match the Host header with exact hostname equality, exact scheme match, and exact port match. External origins receive `403 Forbidden`. Loopback-equivalent hostnames (e.g. `127.0.0.1` vs `localhost`) are **not** interchangeable. IPv6 bracket notation (`[::1]`) is URL syntax handling, not loopback hostname equivalence.
- **Single trusted Principal:** V1 is single-user. All endpoints are implicitly accessible to the local Principal; there is **no multi-user RBAC** implemented. Claims of full multi-user role-based access control are incorrect — RBAC is planned for post-V1 (Layer 3, see permissions-model.md).
- **No credentials stored:** Rose does not store Anthropic/Claude Code credentials; it relies on the Principal's existing `claude` auth state. Credential variables (`ANTHROPIC_BASE_URL`, `ANTHROPIC_AUTH_TOKEN`) are forwarded to the `claude` child process only when present in Rose's own environment — never synthesized, never persisted to SQLite, never exposed in API responses, diagnostics or logs.
- **Sanitized errors:** Client-facing errors never leak raw diagnostics (executable paths, stderr, member IDs, seat numbers, agent IDs).

---

## 3. Data protection

| Data                | At rest                                  | In transit | Access control                                    |
| ------------------- | ---------------------------------------- | ---------- | ------------------------------------------------- |
| Council decisions   | SQLite (`council_sessions`, `decisions`) | Local only | Principal + Council read; mutation via governance |
| Agent conversations | SQLite (`conversations`, `messages`)     | Local only | Principal + conversation participants             |
| Audit log           | SQLite                                   | Local only | Governance service writes; Principal reads        |
| Credentials         | None stored                              | N/A        | N/A (uses Principal's Claude Code auth)           |

**Persistence model:** SQLite + Drizzle ORM. Filesystem persistence (Phase 1 `.rose/` JSON/Markdown) is **obsolete** and does not describe the implemented database.

**Cryptographic audit history and encrypted secret management are NOT demonstrated as implemented features.** Audit entries are appended to SQLite but are not cryptographically hash-chained; secrets are not encrypted at rest. These are planned for post-V1.

---

## 4. Input validation

- **All API boundaries:** Zod schemas (ADR-010)
- **No raw input** passed to `claude` subprocess — structured JSON only
- **File paths:** Validated; sandboxed to workspace directories
- **No `eval`/`Function` constructor** — ever

---

## 5. Audit logging

Audit entries are recorded in SQLite for governance-relevant actions:

```typescript
interface AuditLogEntry {
  id: string; // UUID
  timestamp: Date; // ISO 8601
  actorId: string; // Principal | AgentProfile.id
  action: string; // "task.create", "decision.vote", "policy.approve"
  targetType: string; // "task" | "decision" | "policy"
  targetId: string;
  before?: unknown;
  after?: unknown;
  metadata: Record<string, unknown>;
}
```

**Properties:**

- Append-only (never modified/deleted via normal paths)
- Structured (queryable)
- Includes before/after for mutations
- Cryptographic hash chain: **planned, not implemented**

---

## 6. Rate limiting (planned)

| Tier             | Limit                  | Enforcement        |
| ---------------- | ---------------------- | ------------------ |
| Global API       | 1000 req/min/IP        | Planned middleware |
| Authenticated    | 5000 req/min/Principal | Planned middleware |
| Agent invocation | 10 concurrent/agent    | Planned queue      |
| Claude Code API  | Anthropic limits       | Planned backoff    |

Rate limiting is **not enforced** in V1; the usability endpoint has a 30s per-process rate limit as an in-memory safeguard only.

---

## 7. Division isolation

Specialists cannot access other divisions' memory without explicit approval. Enforced at the service layer (planned); repository queries would be filtered by `divisionId`. Cross-division tasks require Governance approval (planned).

Division isolation is **planned**, not enforced at an auth layer in V1.

---

## 8. Incident response

| Severity                                    | Response                                    |
| ------------------------------------------- | ------------------------------------------- |
| **Critical** (data breach, secret exposure) | Revoke access, rotate Principal auth, audit |
| **High** (audit log tampering)              | Isolate, restore from backup, investigate   |
| **Medium** (unauthorized access attempt)    | Log, alert Principal, review permissions    |
| **Low** (policy violation)                  | Log, notify, remediate                      |

---

## 9. Cross-References

- **PRD.md** §13 (Security requirements)
- **docs/architecture/overview.md** §8 (Security boundaries)
- **docs/architecture/api-contracts.md** §2 (Same-origin protections)
- **docs/security/permissions-model.md** — Three-layer access control model

_End of Security Model. This document is authoritative for security architecture._
