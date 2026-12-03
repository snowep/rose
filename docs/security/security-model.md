# Rose — Security Model

> **Status:** Authoritative. docs/security/security-model.md defines security architecture.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Threat Model

| Asset                       | Threats                       | Mitigations                                                              |
| --------------------------- | ----------------------------- | ------------------------------------------------------------------------ |
| **Organizational memory**   | Exfiltration, tampering, loss | Local-first; append-only audit log; Principal controls export            |
| **Agent conversations**     | Injection, leakage            | Structured I/O only; no raw prompt passing; sandboxed working dirs       |
| **Governance decisions**    | Repudiation, bypass           | Immutable audit log; cryptographic hashing (Phase 2); quorum enforcement |
| **Claude Code credentials** | Theft, misuse                 | Uses Principal's auth; no separate credentials stored                    |
| **Task artifacts**          | Malicious code execution      | File-based exchange; no auto-execution; Principal reviews                |

---

## 2. Security Boundaries

```
┌─────────────────────────────────────────────────────────────┐
│                    PRINCIPAL TRUST ZONE                      │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │   Browser   │  │  Backend    │  │  Claude Code CLI    │  │
│  │  (React)    │◄─►│  (Next.js)  │◄─►│  (Subprocess)       │  │
│  └─────────────┘  └──────┬──────┘  └─────────────────────┘  │
│                         │                                    │
│              ┌──────────▼──────────┐                         │
│              │   Filesystem        │                         │
│              │   (.rose/, rose.db) │                         │
│              └─────────────────────┘                         │
└─────────────────────────────────────────────────────────────┘
```

**No external network calls** except Anthropic via `claude` CLI (Principal's auth).

---

## 3. Data Protection

| Data                | At Rest                                 | In Transit | Access Control                           |
| ------------------- | --------------------------------------- | ---------- | ---------------------------------------- |
| Council decisions   | Filesystem (Phase 1) / SQLite (Phase 2) | Local only | Principal + Council read; Chair write    |
| Agent conversations | Filesystem / SQLite                     | Local only | Principal + participants                 |
| Audit log           | Append-only file / SQLite               | Local only | Governance service write; Principal read |
| Credentials         | None stored                             | N/A        | N/A (uses Principal's Claude Code auth)  |

---

## 4. Input Validation

- **All API boundaries:** Zod schemas (ADR-010)
- **No raw input** passed to `claude` subprocess — structured JSON only
- **File paths:** Validated, sandboxed to `.rose/agents/<id>/`
- **No eval/Function constructor** — ever

---

## 5. Audit Logging

```typescript
// Every governance-relevant action logged
interface AuditLogEntry {
  id: string; // UUID
  timestamp: Date; // ISO 8601
  actorId: string; // Principal | AgentProfile.id
  action: string; // "task.create", "decision.vote", "policy.approve"
  targetType: string; // "task", "decision", "policy"
  targetId: string;
  before?: unknown; // Previous state
  after?: unknown; // New state
  metadata: Record<string, unknown>;
}
```

**Properties:**

- Append-only (never modified/deleted)
- Structured (queryable)
- Includes before/after for mutations
- Cryptographic hash chain (Phase 2)

---

## 6. Rate Limiting (Phase 2+)

| Tier             | Limit                  | Enforcement              |
| ---------------- | ---------------------- | ------------------------ |
| Global API       | 1000 req/min/IP        | Middleware               |
| Authenticated    | 5000 req/min/Principal | Middleware               |
| Agent invocation | 10 concurrent/agent    | Queue in backend         |
| Claude Code API  | Anthropic limits       | Backend queues + backoff |

---

## 7. Division Isolation

- Specialists **cannot** access other divisions' memory without explicit approval
- Enforced at **service layer** (not just UI)
- Repository queries filtered by `divisionId`
- Cross-division tasks require Governance approval

---

## 8. Incident Response

| Severity                                    | Response                                               |
| ------------------------------------------- | ------------------------------------------------------ |
| **Critical** (data breach, secret exposure) | Immediate: revoke access, rotate Principal auth, audit |
| **High** (audit log tampering)              | Immediate: isolate, restore from backup, investigate   |
| **Medium** (unauthorized access attempt)    | Log, alert Principal, review permissions               |
| **Low** (policy violation)                  | Log, notify Division Head, remediate                   |

---

## 9. Cross-References

- **PRD.md** §13 (Security requirements)
- **docs/architecture/overview.md** §8 (Security boundaries)
- **docs/architecture/api-contracts.md** §5 (Auth boundaries)
- **docs/security/permissions-model.md** — Detailed permissions

---

_End of Security Model. This document is authoritative for security architecture._
