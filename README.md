<div align="center">

# Agent Admin Kit

An **AI-Agent-ready full-stack enterprise admin template** combining **React 19 + Vite 8 + Tailwind CSS v4 + shadcn/ui** (`web/`), **HonoJS + JWT + Casbin RBAC** (`server/`), end-to-end **shared TypeScript & Zod contracts** (`shared/`), a canonical AI engineering & design specification ([`AGENTS.md`](AGENTS.md)), and deterministic automated convention gates.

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
  <a href="#getting-started">Quick Start</a> ·
  <a href="#available-scripts">Quality Checks</a> ·
  <a href="AGENTS.md">AI Spec</a> ·
  <a href="#restful-api-contract">API Contract</a> ·
  <a href="#automated-releases">Releases</a>
</p>

</div>

Built so different AI coding agents can ship consistent, accessible, policy-compliant features without visual drift, architectural boundary violations, or manual hand-holding.

## AI-Agent-First Architecture

- **Single Source of Truth ([`AGENTS.md`](AGENTS.md))**: Defines strict module boundaries, semantic CSS design tokens (`web/src/index.css` & `web/src/lib/themePalettes.ts`), layout & motion rules, reusable admin kit components, Hono/Casbin backend patterns, TypeScript/ESLint rules, and a 5-step execution workflow.
- **Multi-Tool Lightweight Entrypoints**: [`CLAUDE.md`](CLAUDE.md) (Claude Code), [`GEMINI.md`](GEMINI.md) (Gemini CLI / Antigravity), [`.github/copilot-instructions.md`](.github/copilot-instructions.md) (GitHub Copilot), and [`.cursor/rules/project.mdc`](.cursor/rules/project.mdc) (Cursor) all point unconditionally to `AGENTS.md` with zero conflicting instructions.
- **Automated Consistency Gates (`pnpm check:conventions` & `pnpm test`)**: TypeScript AST + regex checks in [`scripts/check-ai-conventions.ts`](scripts/check-ai-conventions.ts) enforce design-token hygiene, zero raw `fetch`/dialogs/`lucide-react`/HTML tables, acyclic layer imports, zero `any`, server response envelopes, bilingual `en`/`zh-CN` key parity, and AI spec integrity — verified by [`tests/ai-conventions.test.ts`](tests/ai-conventions.test.ts) and GitHub Actions CI.

## Highlights

- **Full-Stack Single-Repo Architecture (`web/` + `server/` + `shared/`)**: Frontend and backend share exact TypeScript interfaces and Zod validation schemas via `@shared/*`.
- **HonoJS REST API & Unified Response Envelope**: Every endpoint returns `{ code, message, error, data }` with HTTP status alignment, Zod request validation (`zValidator` + `zodErrorHook`), and structured error codes (`shared/api.ts`).
- **JWT Authentication (`hono/jwt`)**: Access + refresh token pair (`HS256`), single-flight automatic 401 refresh & retry in [`web/src/lib/http.ts`](web/src/lib/http.ts), token revocation on logout, session restore, and one-click demo account switching.
- **Real Casbin RBAC Enforcement**:
  - Backend [`server/lib/casbin.ts`](server/lib/casbin.ts) runs a live Casbin `Enforcer` (`keyMatch2` resource matching + `role:super` bypass) enforced on protected business routes via `casbinGuard(obj, act)`.
  - Updating a role's permissions in **Roles & RBAC** immediately syncs the live Casbin enforcer and refreshes active user permissions.
  - Frontend [`<AccessControl>`](web/src/auth/AccessControl.tsx) & [`useAccess()`](web/src/auth/useAccess.ts) support declarative button-level guards (`mode="hide"` or `mode="disable"`), role checks, menu filtering, and 403 `ForbiddenState` route protection.
- **Built-In System Management Modules**:
  - **Users**: Server-paginated `DataTable`, department & status filters, CSV export, status toggle, create/edit `CrudModal`, and delete `ConfirmDialog`.
  - **Roles & RBAC**: Role CRUD, interactive `PermissionTree` modal (tri-state parent checkboxes), and a live Casbin policy table viewer (`Policies (p)`, `Role Bindings (g)`, `Model`).
  - **Menus**: Hierarchical `directory` / `menu` / `button` permission tree table with full CRUD.
  - **Departments**: Expandable organization tree with leads, emails, and member counts.
  - **Dictionaries**: Split master-detail enum types and badge-styled dictionary items.
- **Reusable Common Component Kit (`web/src/components/kit/`, see [`docs/COMPONENT_KIT.md`](docs/COMPONENT_KIT.md))**:
  - `SchemaForm` & `KeyValueEditor` (declarative typed form builder + dynamic key-value editor)
  - `DataTable`, `DataTablePagination` & `DataTableColumnSettings` (TanStack Table v9, sorting, search, column visibility/pinning/reordering, pagination)
  - `CrudSearchForm` & `CrudSearchSelect` (responsive collapsible search bar)
  - `ActionGroup` (Casbin-aware inline row actions with automatic overflow dropdown & `Popconfirm`)
  - `CrudModal`, `ConfirmDialog` & `Popconfirm` (Radix Drawer/Dialog overlays with loading states and close guards)
  - `PageHeader`, `StatCard`, `CountTo`, `DescriptionList`, `EllipsisText`, `CopyButton` / `CopyableText` & `StatusBadge`
  - `FileUploader` & `PermissionTree` (multipart uploads wired to `/api/v1/uploads` and tri-state RBAC permission tree)
- **Demos & Playground**:
  - **Components Kit**: Live interactive showcase for `FileUploader`, `DataTable`, `CrudModal`, `ConfirmDialog`, `StatusBadge`, and top-layer toasts.
  - **Access Control**: Role switcher (`super` / `admin` / `viewer`), `<AccessControl>` hide/disable toggle lab, `useAccess()` matrix, live Casbin `enforce(sub, obj, act)` simulator, and real backend API guard probes.
- **Shell, i18n & Modern Web Standards**:
  - Collapsible nested accordion sidebar, pinned & closable workspace tabs, canvas maximize, global command palette (`⌘K`), passcode lock screen (`⌥L`), `en` & `zh-CN` localization, 12 curated theme palettes + light/dark mode, and native `popover="manual"` top-layer toasts.

## Tech Stack

| Layer                        | Technology                                                                                                                                                                                                                         |
| :--------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend (`web/`)            | [React 19](https://react.dev/) · [Vite 8](https://vite.dev/) · [Tailwind CSS v4](https://tailwindcss.com/) · [shadcn/ui](https://ui.shadcn.com/) · [Radix UI](https://www.radix-ui.com/) · [Tabler Icons](https://tabler.io/icons) |
| Tables & Charts              | [TanStack Table v9](https://tanstack.com/table) · [Recharts 3](https://recharts.org/) · [Motion](https://motion.dev/)                                                                                                              |
| Backend (`server/`)          | [HonoJS 4](https://hono.dev/) · `@hono/node-server` · `hono/jwt` · `@hono/zod-validator` · [PostgreSQL (`pg`)](https://www.postgresql.org/)                                                                                        |
| Infrastructure               | [Docker Compose](https://docs.docker.com/compose/) (`postgres:17-alpine` + Node 22 API + Nginx 1.27 SPA proxy)                                                                                                                     |
| Authorization                | [Casbin](https://casbin.org/) (`casbin` RBAC model + `keyMatch2`)                                                                                                                                                                  |
| Shared Contracts (`shared/`) | [TypeScript 5.9](https://www.typescriptlang.org/) · [Zod 4](https://zod.dev/)                                                                                                                                                      |
| Tooling & Quality Gates      | [pnpm](https://pnpm.io/) · [ESLint 10](https://eslint.org/) (flat config) · [Prettier](https://prettier.io/) · `tsx` · TypeScript Compiler API + `node:test`                                                                       |

## Getting Started

### Prerequisites

- Node.js 22+
- [pnpm](https://pnpm.io/) 11+ (`packageManager`: `pnpm@11.5.1`)

### Install & Run (Frontend + Backend)

```bash
pnpm install
cp .env.example .env
pnpm dev
```

`pnpm dev` launches both servers concurrently:

- **Frontend (`web/`)**: `http://127.0.0.1:5173` (proxies `/api` → `http://127.0.0.1:4000`)
- **Backend API (`server/`)**: `http://127.0.0.1:4000/api/v1`

### One-Click Docker Startup (PostgreSQL + API + Web)

Boot the entire full-stack environment — PostgreSQL 17, automated SQL migrations + seeding, Hono API, and Nginx-served React frontend — with one command:

```bash
docker compose up -d --build
# or via pnpm shortcut:
pnpm docker:up
```

- **Web App (Nginx + `/api` proxy)**: `http://127.0.0.1:8080`
- **Hono API**: `http://127.0.0.1:4000/api/v1/health`
- **PostgreSQL 17**: `postgresql://postgres:postgres@127.0.0.1:5432/react_admin`

Stop containers with `pnpm docker:down` (`docker compose down -v` to also wipe the `pg_data` volume).

### Database Migrations (`server/db/migrations/`)

Versioned SQL migrations live in [`server/db/migrations/`](server/db/migrations/) and are tracked in the `schema_migrations` table:

- When `DATABASE_URL` is configured (including inside Docker), pending migrations run automatically on server boot (`AUTO_MIGRATE=1`) inside PostgreSQL transactions, and initial demo users, roles, menus, departments, dictionaries, uploads, and `casbin_rule` rows are seeded idempotently on an empty database.
- Run migrations standalone anytime with:

```bash
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/react_admin pnpm db:migrate
```

- When `DATABASE_URL` is omitted during quick local development (`pnpm dev`), the backend automatically falls back to local JSON persistence (`data/store.json`).

### Seeded Demo Accounts

| Account  | Password | Casbin Role   | Permissions                                                                                                 |
| :------- | :------- | :------------ | :---------------------------------------------------------------------------------------------------------- |
| `super`  | `123456` | `role:super`  | Full access (all 29 permissions, wildcard bypass)                                                           |
| `admin`  | `123456` | `role:admin`  | Create/update users, depts, dicts, uploads; read-only roles & menus; no delete on users/roles/menus/uploads |
| `viewer` | `123456` | `role:viewer` | Read-only Overview, Analytics, Users, Departments, Dicts, Components, Access Demo (403 on Roles & Menus)    |

## Available Scripts

| Command                  | Description                                                                               |
| :----------------------- | :---------------------------------------------------------------------------------------- |
| `pnpm dev`               | Run Hono API (`:4000`) and Vite web app (`:5173`) concurrently                            |
| `pnpm dev:api`           | Run Hono backend in watch mode (`tsx watch server/index.ts`)                              |
| `pnpm dev:web`           | Run Vite frontend dev server (`web/`)                                                     |
| `pnpm start:api`         | Start the Hono API server once (`tsx server/index.ts`)                                    |
| `pnpm db:migrate`        | Run pending PostgreSQL SQL migrations in `server/db/migrations/`                          |
| `pnpm docker:up`         | Build and start PostgreSQL, API, and Web containers (`docker compose up -d --build`)      |
| `pnpm docker:down`       | Stop and remove Docker Compose containers                                                 |
| `pnpm docker:logs`       | Follow combined container logs                                                            |
| `pnpm typecheck`         | Strict TypeScript check across `web/src`, `server`, `shared`, `scripts`, and `tests`      |
| `pnpm lint`              | Run ESLint across the full repository                                                     |
| `pnpm lint:fix`          | Auto-fix lint issues                                                                      |
| `pnpm format`            | Format all files with Prettier                                                            |
| `pnpm format:check`      | Verify formatting                                                                         |
| `pnpm check:conventions` | Run automated AI design-token, boundary, i18n, envelope, and spec checks                  |
| `pnpm release:notes`     | Generate structured English Markdown release notes and `changes.json` from git history    |
| `pnpm test`              | Run convention & release-notes test suites (`tests/*.test.ts`)                            |
| `pnpm check`             | Full verification gate (`typecheck`, `lint`, `format:check`, `check:conventions`, `test`) |
| `pnpm build`             | Build the frontend production bundle to `dist/`                                           |
| `pnpm preview`           | Preview the built frontend bundle locally                                                 |

## RESTful API Contract

All API endpoints live under `/api/v1` and return a consistent envelope defined in [`shared/api.ts`](shared/api.ts):

```json
{
  "code": 0,
  "message": "OK",
  "error": null,
  "data": {
    "items": [],
    "total": 14,
    "page": 1,
    "pageSize": 10,
    "totalPages": 2
  }
}
```

### Core Endpoints

- **Health**: `GET /api/v1/health`
- **Auth**: `POST /api/v1/auth/login`, `POST /api/v1/auth/refresh`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`
- **System Users**: `GET / POST / PUT /:id / PATCH /:id/status / DELETE /:id` at `/api/v1/system/users`
- **System Roles & Casbin**: `GET / POST / PUT /:id / DELETE /:id` and `GET / PUT /:id/policies` at `/api/v1/system/roles`
- **System Menus**: `GET (?tree=1) / POST / PUT /:id / DELETE /:id` at `/api/v1/system/menus`
- **Departments**: `GET (?tree=1) / POST / PUT /:id / DELETE /:id` at `/api/v1/system/departments`
- **Dictionaries**: Types & `/:code/items` CRUD at `/api/v1/system/dicts`
- **RBAC Lab**: `GET /api/v1/rbac/policies`, `POST /api/v1/rbac/enforce`
- **File Uploads**: `GET / GET /:id / POST (multipart) / DELETE /:id` at `/api/v1/uploads`
- **Dashboard**: `GET /api/v1/dashboard/workspaces`, `GET /api/v1/dashboard/snapshot`

## Button-Level Casbin Usage

```tsx
import { AccessControl, useAccess } from '@/auth';

// Declarative hide or disable
<AccessControl code="system:user:delete" mode="disable">
  <Button variant="destructive">Delete User</Button>
</AccessControl>;

// Programmatic check
const { hasPermission, hasRole } = useAccess();
const canExport = hasPermission('system:user:export');
```

## Project Structure

```text
├── AGENTS.md                        # Authoritative AI Engineering & Design Spec (SSOT)
├── CLAUDE.md                        # Claude Code entrypoint -> AGENTS.md
├── GEMINI.md                        # Gemini / Antigravity entrypoint -> AGENTS.md
├── .cursor/rules/project.mdc        # Cursor alwaysApply rule -> AGENTS.md
├── .github/
│   ├── copilot-instructions.md      # GitHub Copilot entrypoint -> AGENTS.md
│   ├── release.yml                  # English GitHub release category configuration
│   ├── ISSUE_TEMPLATE/              # Bug report & feature request forms
│   ├── PULL_REQUEST_TEMPLATE.md     # PR checklist including AGENTS.md & pnpm check
│   └── workflows/
│       ├── ci.yml                   # GitHub Actions CI (check + test + build)
│       └── release.yml              # Automated English GitHub Release on v* tags
├── scripts/
│   ├── check-ai-conventions.ts      # Automated style, boundary, i18n, and spec gates
│   └── generate-release-notes.ts    # English structured release notes & changes.json generator
├── tests/
│   ├── ai-conventions.test.ts       # Positive/negative convention & structural tests
│   └── release-notes.test.ts        # Release notes categorization & formatting tests
├── web/                             # Frontend React 19 + Vite 8 + Tailwind v4 app
│   ├── index.html
│   └── src/
│       ├── auth/                    # AuthProvider, useAuth, useAccess, AccessControl, ForbiddenState
│       ├── components/
│       │   ├── charts/              # Recharts visualizations
│       │   ├── common/              # MetricCard, MotionPrimitives, ToastProvider, ToastRegion
│       │   ├── filters/             # Global FilterToolbar & notices
│       │   ├── kit/                 # DataTable, Pagination, CrudModal, ConfirmDialog, FileUploader, PermissionTree, StatusBadge
│       │   ├── overview/            # Executive KPI, trend, and digest cards
│       │   ├── shell/               # AdminShell, SidebarNav, TopBar, OpenTabsBar, GlobalSearchDialog, Lock & Login
│       │   └── ui/                  # shadcn/ui primitives
│       ├── hooks/                   # useDashboardData, useThemeMode, useToastQueue, shortcuts
│       ├── i18n/                    # I18nProvider, useI18n, en & zh-CN catalogs
│       ├── lib/                     # http.ts (JWT + 401 refresh), adminApi.ts, navigation.ts, formatters
│       └── pages/
│           ├── system/              # Users, Roles & Casbin, Menus, Departments, Dictionaries
│           └── demos/               # Components Kit & Access Control Playground
├── server/                          # Backend HonoJS + JWT + Casbin RBAC + PostgreSQL service
│   ├── app.ts                       # Hono app, CORS, /api/v1 route mounting, error envelopes
│   ├── index.ts                     # Async bootstrap (PG migrations + Casbin + graceful shutdown)
│   ├── db/                          # pool.ts, migrate.ts, runMigrations.ts, pgSync.ts, migrations/*.sql
│   ├── lib/                         # response.ts, jwt.ts, casbin.ts, dashboardData.ts
│   ├── middleware/                  # jwtAuthMiddleware, casbinGuard(obj, act)
│   ├── routes/                      # auth, users, roles, menus, departments, dicts, rbac, uploads, dashboard
│   └── store/                       # Repository with PostgreSQL write-through & local JSON fallback
├── shared/                          # Shared TypeScript contracts & Zod schemas (@shared/*)
│   ├── api.ts                       # ApiResponse<T>, ErrorCode, PageQuery, PageResult<T>
│   ├── auth.ts                      # PermissionCode, AuthUserProfile, TokenPair, login/refresh schemas
│   ├── rbac.ts                      # User, Role, Menu, Department, Dict, Casbin types & Zod schemas
│   ├── upload.ts                    # Upload limits, allowed MIME types, UploadedFileRecord
│   └── dashboard.ts                 # DashboardView, DashboardFilters, DashboardSnapshot
├── docker/                          # api.Dockerfile, web.Dockerfile, nginx.conf
├── docker-compose.yml               # One-click PostgreSQL 17 + Hono API + Nginx Web stack
├── CONTRIBUTING.md                  # Contribution guide & AI-assisted PR expectations
├── CODE_OF_CONDUCT.md               # Contributor Covenant v2.1
├── SECURITY.md                      # Security policy & vulnerability disclosure
├── README.md                        # English documentation
├── README.zh-CN.md                  # Simplified Chinese documentation
└── LICENSE                          # MIT License
```

## Automated Releases

Pushing a version tag matching `v*` (for example `v1.0.0` or `v1.1.0-rc.1`) triggers [`.github/workflows/release.yml`](.github/workflows/release.yml):

1. Runs the full verification gate (`pnpm check` + `pnpm build`).
2. Runs [`scripts/generate-release-notes.ts`](scripts/generate-release-notes.ts) to generate structured **English** release notes (version overview, commit count, contributor count, target commit, categorized Conventional Commit sections, commit author links, and touched file lists) plus a machine-readable `changes.json` manifest.
3. Publishes (or updates) the GitHub Release automatically and attaches `changes.json`.

```bash
git tag v1.0.0
git push origin v1.0.0
```

## Keyboard Shortcuts

| Shortcut        | Action                                             |
| :-------------- | :------------------------------------------------- |
| `⌘K` / `Ctrl+K` | Open or close the command palette                  |
| `⌥L` / `Alt+L`  | Lock the workspace screen                          |
| `Esc`           | Close active overlay or exit maximized canvas mode |

## Community & Contributing

- [Contributing Guide](CONTRIBUTING.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security Policy](SECURITY.md)

## License

[MIT](LICENSE)
