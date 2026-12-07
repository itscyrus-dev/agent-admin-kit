<div align="center">

# Agent Admin Kit

An **AI-Agent-ready full-stack enterprise admin template** built with **React 19 + Vite 8 + Tailwind CSS v4 + shadcn/ui** (`web/`), **HonoJS + JWT + Casbin RBAC** (`server/`), shared **TypeScript & Zod contracts** (`shared/`), and a canonical AI spec ([`AGENTS.md`](AGENTS.md)) enforced by automated quality gates.

<p>
  <a href="https://github.com/itscyrus-dev/agent-admin-kit/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/itscyrus-dev/agent-admin-kit/ci.yml?branch=main&logo=github&label=CI" alt="CI" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white" alt="Node.js 22+" /></a>
  <a href="https://pnpm.io/"><img src="https://img.shields.io/badge/pnpm-11-F69220?logo=pnpm&logoColor=white" alt="pnpm 11" /></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white" alt="React 19" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5.9" /></a>
  <a href="https://hono.dev/"><img src="https://img.shields.io/badge/Hono-4-E36002?logo=hono&logoColor=white" alt="Hono 4" /></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-18181B" alt="MIT License" /></a>
</p>

<p>
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a>
</p>

<p>
  <a href="#how-to-use-with-ai">Use with AI</a> ·
  <a href="#getting-started">Quick Start</a> ·
  <a href="#scripts">Scripts</a> ·
  <a href="AGENTS.md">AI Spec</a> ·
  <a href="docs/COMPONENT_KIT.md">Component Kit</a> ·
  <a href="docs/BACKEND_TOOLING.md">Backend & Deploy</a>
</p>

</div>

## How to Use with AI

Works out of the box with **Claude Code, Cursor, Antigravity, Codex, and GitHub Copilot** in 3 steps:

1. **Open your AI coding tool** in an empty directory or a cloned copy of this repo.
2. **Paste the prompt below** and replace the last line with your requirement.
3. **Let the AI deliver end-to-end** — setup, full-stack code, `pnpm check && pnpm build`, and live preview.

```text
Use the open-source full-stack admin template https://github.com/itscyrus-dev/agent-admin-kit to build my admin application:

1. If this workspace does not have the repository yet, clone it and run `pnpm install`; if it is already present, verify dependencies and environment setup first.
2. Before writing any code, read `AGENTS.md` and `docs/COMPONENT_KIT.md` in full, and strictly follow all module boundaries (`shared/` / `server/` / `web/`), semantic design tokens, component reuse rules (prefer `@/components/kit` and `@/components/ui`), Casbin RBAC guards, and `en` / `zh-CN` i18n parity.
3. For a real business project: (a) if I want a clean starter without demo showcase pages, run `pnpm clean:demos`; (b) pick and **lock** a single fixed appearance configuration (theme mode, color palette, border radius, font size, dark sidebar/header) according to my preference in `web/src/lib/appPreferences.ts` with `enablePreferencesDrawer: false` (or via `pnpm clean:demos --brand "..." --palette ... --radius ... --font-size ... --lock-preferences`) so end users use the finalized UI directly without a runtime Preferences drawer.
4. Never use raw Tailwind palette colors, hardcoded hex colors, raw HTML `<table>`/`<select>`/`<textarea>`, `window.alert`/`confirm`, `lucide-react`, or raw `fetch()` outside `web/src/lib/http.ts`.
5. Deliver every feature end-to-end in order: shared Zod contracts (`shared/`) -> Hono routes, Casbin guards & migrations (`server/`) -> typed API client & i18n (`web/src/lib/`, `web/src/i18n/`) -> pages & navigation (`web/src/pages/`, `web/src/App.tsx`).
6. After making changes, always run `pnpm check && pnpm build` to verify TypeScript, ESLint, Prettier, automated convention gates, and tests all pass, then start the app so I can preview it.

First confirm the workspace is ready, then implement the following requirement strictly following all rules above:
[Describe your requirement & preferred look here, e.g. Clean demo pages, lock Cobalt theme + 0.5rem radius + 14px font size, and add a full-stack "Order Management" module with filters, pagination, CSV export, create/edit drawer, and RBAC permissions]
```

## Highlights

- **AI-First Spec & Automated Gates**: [`AGENTS.md`](AGENTS.md) is the single source of truth (linked by `CLAUDE.md`, `GEMINI.md`, `.cursor/rules/project.mdc`, and `.github/copilot-instructions.md`), machine-verified by `pnpm check:conventions` for semantic tokens, acyclic layer imports, response envelopes, zero `any`, and `en`/`zh-CN` i18n parity.
- **Full-Stack Single Repo (`web/` + `server/` + `shared/`)**: Shared TypeScript types and Zod 4 schemas across React 19 + HonoJS 4 + PostgreSQL 17 (with zero-config local JSON fallback for quick dev) and OpenAPI 3.1 at `/api/v1/openapi.json`.
- **Auth, 30-Day Persistent Login & Personal Center**: `hono/jwt` with HttpOnly refresh cookies (30-day persistent login or session-only), single-flight 401 refresh, slider verification login, and a built-in Personal Center for updating profile details and password.
- **Real Casbin RBAC**: Live backend `casbinGuard(obj, act)` enforcement paired with frontend `<AccessControl>`, `useAccess()`, route guards, and interactive role/policy management.
- **Built-In System Management & Component Kit**: Ready-to-use Users, Roles & RBAC, Menus, and Departments modules plus reusable primitives in `web/src/components/kit/` (see [`docs/COMPONENT_KIT.md`](docs/COMPONENT_KIT.md)).
- **Modern Workspace Shell**: Accordion sidebar, multi-tab workspace bar, command palette (`⌘K`), lock screen (`⌥L`), `en`/`zh-CN` i18n, and 12 curated theme palettes with light/dark mode and one-click preset locking.

## Tech Stack

| Layer               | Technology                                                                                                                                                                                                                         |
| :------------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend (`web/`)   | [React 19](https://react.dev/) · [Vite 8](https://vite.dev/) · [Tailwind CSS v4](https://tailwindcss.com/) · [shadcn/ui](https://ui.shadcn.com/) · [Radix UI](https://www.radix-ui.com/) · [Tabler Icons](https://tabler.io/icons) |
| Tables & Charts     | [shadcn/ui Data Table](https://ui.shadcn.com/docs/components/data-table) · [shadcn/ui Charts](https://ui.shadcn.com/charts) · [Motion](https://motion.dev/)                                                                        |
| Backend (`server/`) | [HonoJS 4](https://hono.dev/) · `hono/jwt` · [Casbin](https://casbin.org/) · [PostgreSQL 17 (`pg`)](https://www.postgresql.org/)                                                                                                   |
| Shared & Tooling    | [TypeScript 5.9](https://www.typescriptlang.org/) · [Zod 4](https://zod.dev/) · [pnpm 11](https://pnpm.io/) · ESLint 10 · Prettier · Docker Compose                                                                                |

## Getting Started

Requires **Node.js 22+** and **pnpm 11+**.

```bash
# Local development (Frontend :5173 + Hono API :4000, local JSON store)
pnpm install
cp .env.example .env
pnpm dev

# Or one-click Docker stack (PostgreSQL 17 + API :4000 + Vite Web :8080)
pnpm docker:up
```

### Convert to a Minimal Starter

Strip built-in demo showcase pages while keeping all `@/components/kit` & `@/components/ui` primitives, system management modules, Casbin RBAC, and `AGENTS.md`:

```bash
pnpm clean:demos \
  --brand "My Admin" \
  --theme light \
  --palette cobalt \
  --radius 0.5 \
  --font-size 14 \
  --lock-preferences
```

> Or tune visually in the **Preferences** drawer, click **Copy Config**, and paste into [`web/src/lib/appPreferences.ts`](web/src/lib/appPreferences.ts).

### Seeded Demo Accounts

| Account  | Password | Casbin Role   | Permissions                                                                                       |
| :------- | :------- | :------------ | :------------------------------------------------------------------------------------------------ |
| `super`  | `123456` | `role:super`  | Full access                                                                                       |
| `admin`  | `123456` | `role:admin`  | Manage viewer accounts, departments, and uploads within delegated permissions                     |
| `viewer` | `123456` | `role:viewer` | Read-only Overview, Analytics, Users, Departments, Components, Access Demo (403 on Roles & Menus) |

> For production Docker deployment, PostgreSQL migrations, CRUD scaffolding (`pnpm make:crud`), read replicas, background queues, and audit logs, see [`docs/BACKEND_TOOLING.md`](docs/BACKEND_TOOLING.md) and [`docs/PRODUCTION_OBSERVABILITY.md`](docs/PRODUCTION_OBSERVABILITY.md).

## Scripts

| Command            | Description                                                                               |
| :----------------- | :---------------------------------------------------------------------------------------- |
| `pnpm dev`         | Run Hono API (`:4000`) and Vite frontend (`:5173`) concurrently                           |
| `pnpm docker:up`   | Start PostgreSQL 17, API, and Web containers (`pnpm docker:down` to stop)                 |
| `pnpm clean:demos` | Strip demo pages/routes into a minimal starter (supports `--dry-run`, `--brand`, presets) |
| `pnpm db:migrate`  | Run pending PostgreSQL migrations in `server/db/migrations/`                              |
| `pnpm make:crud`   | Scaffold a backend CRUD resource (`pnpm make:crud order-items`)                           |
| `pnpm check`       | Full gate: `typecheck` + `lint` + `format:check` + `check:conventions` + `test`           |
| `pnpm build`       | Build the production frontend bundle to `dist/`                                           |

## API Overview

All endpoints live under `/api/v1` with unified `{ code, message, error, data }` envelopes ([`shared/api.ts`](shared/api.ts)) and OpenAPI 3.1 docs at `GET /api/v1/openapi.json`:

- **Auth & Profile**: `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`, `PUT /auth/profile`, `PUT /auth/password`
- **System**: `/system/users`, `/system/roles` (+ `/:id/policies`), `/system/menus`, `/system/departments`, `/system/audit-logs`
- **RBAC, Uploads & Dashboard**: `/rbac/policies`, `/rbac/enforce`, `/uploads`, `/dashboard/workspaces`, `/dashboard/snapshot`, `/health`

## Keyboard Shortcuts

| Shortcut        | Action                                             |
| :-------------- | :------------------------------------------------- |
| `⌘K` / `Ctrl+K` | Open or close the command palette                  |
| `⌥L` / `Alt+L`  | Lock the workspace screen                          |
| `Esc`           | Close active overlay or exit maximized canvas mode |

## License & Community

[MIT](LICENSE) · [Contributing](CONTRIBUTING.md) · [Code of Conduct](CODE_OF_CONDUCT.md) · [Security](SECURITY.md)
