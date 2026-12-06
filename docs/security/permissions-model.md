# Rose — Permissions Model

> **Status:** Authoritative. docs/security/permissions-model.md defines access control.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Role Definitions

| Role                  | Scope            | Authority                                                                             |
| --------------------- | ---------------- | ------------------------------------------------------------------------------------- |
| **Principal**         | Global           | Full: all data, all actions, all approvals, Council composition, budget, integrations |
| **Council Founder**   | Council sessions | Procedural: convene, agenda, speaking order, vote counting, tie-break                 |
| **Council Member**    | Council sessions | Vote, propose motions, dissent, access Council memory                                 |
| **Division Head**     | Single division  | Manage specialists, approve division tasks, set division policy, capacity             |
| **Specialist**        | Assigned tasks   | Execute assigned tasks, delegate within scope, produce artifacts                      |
| **Governance Engine** | System-wide      | Enforce policies, rate limits, audit logging (automated, not an actor)                |

---

## 2. Permission Matrix

| Action                      | Principal | Council Founder | Council Member | Division Head | Specialist     |
| --------------------------- | --------- | --------------- | -------------- | ------------- | -------------- |
| **Council**                 |           |                 |                |               |                |
| Convene session             | ✅        | ✅              | ❌             | ❌            | ❌             |
| Vote on motion              | ✅        | ✅              | ✅             | ✅¹           | ❌             |
| Propose motion              | ✅        | ✅              | ✅             | ✅¹           | ❌             |
| Record decision             | ✅        | ✅              | ❌             | ❌            | ❌             |
| Manage Council composition  | ✅        | ❌              | ❌             | ❌            | ❌             |
| **Divisions**               |           |                 |                |               |                |
| Create division             | ✅        | ❌              | ❌             | ❌            | ❌             |
| Assign Division Head        | ✅        | ❌              | ❌             | ❌            | ❌             |
| Manage specialists (roster) | ✅        | ❌              | ❌             | ✅ (own)      | ❌             |
| Set division policy         | ✅        | ❌              | ❌             | ✅ (own)      | ❌             |
| View division memory        | ✅        | ✅              | ✅             | ✅ (own)      | ❌             |
| **Tasks**                   |           |                 |                |               |                |
| Create task                 | ✅        | ✅²             | ✅²            | ✅ (own div)  | ❌             |
| Assign task                 | ✅        | ❌              | ❌             | ✅ (own div)  | ❌             |
| Delegate task               | ✅        | ❌              | ❌             | ✅ (own div)  | ✅ (own tasks) |
| Approve task                | ✅        | ❌              | ❌             | ✅ (own div)  | ❌             |
| View task                   | ✅        | ✅              | ✅             | ✅ (own div)  | ✅ (assigned)  |
| **Memory**                  |           |                 |                |               |                |
| Write decision log          | ✅        | ✅              | ❌             | ❌            | ❌             |
| Write knowledge             | ✅        | ✅              | ✅             | ✅ (own div)  | ✅ (own div)   |
| Read memory                 | ✅        | ✅              | ✅             | ✅ (own div)  | ✅ (own div)   |
| Export memory               | ✅        | ❌              | ❌             | ❌            | ❌             |
| **Governance**              |           |                 |                |               |                |
| Create policy               | ✅        | ✅              | ❌             | ❌            | ❌             |
| Approve policy              | ✅        | ❌              | ❌             | ❌            | ❌             |
| View audit log              | ✅        | ✅              | ❌             | ❌            | ❌             |
| Configure approval rules    | ✅        | ❌              | ❌             | ❌            | ❌             |
| **Agents**                  |           |                 |                |               |                |
| Register agent              | ✅        | ❌              | ❌             | ✅ (own div)  | ❌             |
| Invoke agent                | ✅        | ❌              | ❌             | ✅ (own div)  | ✅ (delegated) |
| View agent conversations    | ✅        | ✅              | ✅             | ✅ (own div)  | ✅ (own)       |

¹ Division Heads serve on Council ex officio
² Council Members can create tasks via Council decisions

---

## 3. Resource-Based Access Control

### 3.1 Ownership Rules

- **Tasks:** Owned by reporter; assignee has execution rights; Division Head has oversight
- **Decisions:** Owned by Council collectively; immutable after recording
- **Memory entries:** Owned by author; Division Head can edit division knowledge
- **Policies:** Owned by Principal; Governance Division maintains
- **Audit log:** Owned by Governance Engine; append-only

### 3.2 Division Isolation

```typescript
// Service-layer enforcement
async function getMemoryEntries(user: User, divisionId?: DivisionId): Promise<MemoryEntry[]> {
  if (user.role === "principal") return repo.findAll();
  if (user.role === "division-head") return repo.findByDivision(user.divisionId);
  if (user.role === "specialist") return repo.findByDivision(user.divisionId);
  if (user.role === "council-member") return repo.findAll(); // Council sees all
  throw new ForbiddenError();
}
```

---

## 4. Approval Workflows

| Trigger                    | Required Approvers  | Timeout | Escalation |
| -------------------------- | ------------------- | ------- | ---------- |
| Task creation (critical)   | Division Head       | 24h     | Principal  |
| Task completion            | Division Head       | 48h     | Principal  |
| Cross-division delegation  | Both Division Heads | 24h     | Principal  |
| Budget >10% reallocation   | Principal           | 72h     | —          |
| External integration       | Principal           | 72h     | —          |
| Council composition change | Principal           | —       | —          |
| Policy creation            | Principal           | 72h     | —          |

---

## 5. Phase 1 (MVP) Simplification

**Current implementation:** Single Principal user (local-only)

- All permissions implicitly granted to Principal
- Division isolation enforced in code but not at auth layer
- Governance Engine runs but all approvals route to Principal

**Phase 2+:** Full RBAC with session-based auth

---

## 6. Cross-References

- **PRD.md** §4 (User roles), §13 (Security)
- **docs/security/security-model.md** — Security architecture
- **docs/architecture/overview.md** §8 (Security boundaries)
- **docs/architecture/data-model.md** — Entity ownership

---

_End of Permissions Model. This document is authoritative for access control._
