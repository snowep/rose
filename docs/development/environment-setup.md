# Rose — Environment Setup

> **Status:** Authoritative. docs/development/environment-setup.md for onboarding.
> **Last updated:** 2026-12-03
> **Version:** 0.1.0

---

## 1. Prerequisites

| Tool    | Version   | Install                                                         |
| ------- | --------- | --------------------------------------------------------------- |
| Node.js | 22+ (LTS) | `nvm install 22` / `volta install node@22` / official installer |
| pnpm    | 12+       | `npm install -g pnpm@12`                                        |
| Git     | 2.40+     | System package manager                                          |
| VS Code | Latest    | Optional but recommended                                        |

**Verify:**

```bash
node --version   # v22.x.x
pnpm --version   # 12.x.x
git --version    # 2.40+
```

---

## 2. Repository Setup

```bash
# Clone
git clone https://github.com/snowep/rose.git
cd rose

# Install dependencies (frozen lockfile)
pnpm install --frozen-lockfile

# Approve build scripts (esbuild for playwright)
pnpm approve-builds esbuild

# Install Playwright browsers
pnpm exec playwright install --with-deps chromium

# Verify setup
pnpm dev          # Starts on http://localhost:3000
pnpm test         # Unit tests
pnpm test:e2e     # E2E tests
pnpm build        # Production build
```

---

## 3. Environment Variables

```bash
# Copy example
cp .env.example .env.local

# Edit if needed (defaults work for local dev)
# .env.local:
# NODE_ENV=development
# NEXT_PUBLIC_APP_NAME=Rose
# NEXT_PUBLIC_APP_VERSION=0.1.0
```

**Never commit `.env.local`** — gitignored.

---

## 4. IDE Configuration (VS Code)

### Recommended Extensions

```json
{
  "recommendations": [
    "dbaeumer.vscode-eslint",
    "esbenp.prettier-vscode",
    "bradlc.vscode-tailwindcss",
    "ms-playwright.playwright",
    "vitest.explorer"
  ]
}
```

### Settings (`.vscode/settings.json`)

```json
{
  "editor.formatOnSave": true,
  "editor.defaultFormatter": "esbenp.prettier-vscode",
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": "explicit"
  },
  "typescript.tsdk": "node_modules/typescript/lib",
  "vitest.enable": true
}
```

---

## 5. Running the Application

### Development

```bash
pnpm dev
# → http://localhost:3000
# Hot reload enabled
```

### Production Build + Start

```bash
pnpm build
pnpm start
# → http://localhost:3000
```

### Health Check

```bash
curl http://localhost:3000/api/health
# {"data":{"name":"Rose","status":"ok","version":"0.1.0","environment":"development","timestamp":"..."},"meta":{...}}
```

---

## 6. Testing Commands

| Command              | Purpose                     |
| -------------------- | --------------------------- |
| `pnpm test`          | Unit + integration (Vitest) |
| `pnpm test:unit`     | Unit only, verbose          |
| `pnpm test:e2e`      | E2E (Playwright, headless)  |
| `pnpm test:e2e:ui`   | E2E with Playwright UI      |
| `pnpm test:coverage` | Unit with coverage report   |

---

## 7. Common Issues

| Issue                           | Resolution                                              |
| ------------------------------- | ------------------------------------------------------- |
| `ERR_PNPM_IGNORED_BUILDS`       | Run `pnpm approve-builds esbuild`                       |
| Playwright browser not found    | Run `pnpm exec playwright install --with-deps chromium` |
| Port 3000 in use                | Kill process or set `PORT=3001 pnpm dev`                |
| TypeScript errors after install | Run `pnpm typecheck` — may need `pnpm install` again    |
| MUI theme not applying          | Ensure `ThemeRegistry` wraps app in `layout.tsx`        |

---

## 8. Cross-References

- **docs/development/commands.md** — All available commands
- **docs/development/contribution-workflow.md** — PR process
- **docs/development/git-workflow.md** — Branching strategy
- **docs/vibecoding/CLAUDE.md** — Project instructions

---

_End of Environment Setup. This document is authoritative for onboarding._
