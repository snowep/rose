# ADR-010: API Design — RESTful, Zod Validation, Standard Envelopes

## Status

Accepted

## Context

Rose backend (Next.js API Routes) needs consistent conventions for:

- Request validation
- Response formatting
- Error handling
- Versioning strategy

## Decision

### Conventions

- **RESTful** resource-oriented: `/api/council/sessions`, `/api/agents`, `/api/tasks`
- **Methods:** GET (list/get), POST (create), PATCH (partial update), DELETE (remove)
- **No PUT** — full replacement not used
- **Versioning:** `/api/v1/` prefix reserved; MVP uses `/api/` unversioned

### Request Validation

- Zod schema per endpoint in `src/app/api/**/schemas.ts`
- Validate `request.json()` and `request.nextUrl.searchParams`
- Return 400 with structured error on failure

### Response Envelope

```typescript
// Success (2xx)
{
  "data": T,
  "meta": {
    "timestamp": "2026-12-03T12:00:00.000Z",
    "requestId": "uuid-v4"
  }
}

// Error (4xx/5xx)
{
  "error": {
    "code": "VALIDATION_ERROR" | "NOT_FOUND" | "CONFLICT" | "INTERNAL_ERROR",
    "message": "Human-readable description",
    "details": [...] // Zod issues for validation errors
  },
  "meta": {
    "timestamp": "...",
    "requestId": "..."
  }
}
```

### Error Codes

| Code               | HTTP | Use Case                    |
| ------------------ | ---- | --------------------------- |
| `VALIDATION_ERROR` | 400  | Zod schema failure          |
| `NOT_FOUND`        | 404  | Resource doesn't exist      |
| `CONFLICT`         | 409  | Version mismatch, duplicate |
| `UNAUTHORIZED`     | 401  | Phase 2+ auth               |
| `FORBIDDEN`        | 403  | Phase 2+ permissions        |
| `RATE_LIMITED`     | 429  | Phase 2+ rate limiting      |
| `INTERNAL_ERROR`   | 500  | Unexpected failure          |

## Alternatives Considered

| Option                 | Verdict                                         |
| ---------------------- | ----------------------------------------------- |
| GraphQL                | Overkill; REST simpler for CRUD + actions       |
| tRPC                   | Adds build step; not needed for single-app      |
| No envelope (raw JSON) | Inconsistent error handling; no request tracing |

## Consequences

### Positive

- Consistent client-side handling (single `fetch` wrapper)
- Request IDs enable log correlation
- Zod schemas = single source of truth for types

### Negative

- Slight boilerplate per endpoint (mitigated: factory functions)

### Neutral

- OpenAPI generation possible from Zod (Phase 2)

## Related

- docs/architecture/api-contracts.md (Full contracts)
- ADR-001 (Next.js API Routes)
- PRD.md §13 (Security — no secrets in responses)
