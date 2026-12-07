# AGENTS.md — Agent Admin Kit Engineering & Design Specification

> **Single Source of Truth (SSOT)**: This document is the authoritative engineering, architecture, UI/design, and workflow specification for **Agent Admin Kit** (`agent-admin-kit`). All AI coding agents and tool-specific entrypoints (`CLAUDE.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `.cursor/rules/project.mdc`) defer unconditionally to this file.

---

## 1. Project Identity & Tech Stack

- **Repository / Package**: `agent-admin-kit` — AI-Agent-Ready Full-Stack Admin Template (`面向 AI Agent 的全栈企业级管理后台模板`).
- **Frontend (`web/`)**: React 19, Vite 8, Tailwind CSS v4 (`@tailwindcss/vite`), shadcn/ui (`style: "radix-nova"`, `components.json`), Radix UI (`radix-ui`), Tabler Icons (`@tabler/icons-react`), TanStack Table v9 (`@tanstack/react-table`), Recharts 3 (`recharts`), Motion (`motion/react`).
- **Backend (`server/`)**: HonoJS 4 (`hono`), `@hono/node-server`, `hono/jwt`, `@hono/zod-validator`, Casbin (`casbin`), PostgreSQL (`pg`) with automatic local JSON fallback (`data/store.json`).
- **Shared Contracts (`shared/`)**: TypeScript 5.9 (`strict: true`, `noUncheckedIndexedAccess: true`), Zod 4 (`zod`).
- **Tooling**: `pnpm@11.5.1`, ESLint 10 (`eslint.config.js`), Prettier (`.prettierrc`), `tsx`.

---

## 2. Directory & Module Boundary Contract (Strict Acyclic Graph)

Path aliases are defined in `tsconfig.json` and `vite.config.ts`:

| Directory  | Alias       | Allowed Imports                                                                        | Forbidden Imports                     | Purpose                                                                                                                         |
| :--------- | :---------- | :------------------------------------------------------------------------------------- | :------------------------------------ | :------------------------------------------------------------------------------------------------------------------------------ |
| `shared/`  | `@shared/*` | `@shared/*`, external pure libs (`zod`)                                                | `web/`, `@/*`, `server/`, `@server/*` | Pure TypeScript types, constants, Zod schemas (`api.ts`, `auth.ts`, `dashboard.ts`, `rbac.ts`, `upload.ts`, barrel `index.ts`). |
| `web/src/` | `@/*`       | `@/*`, `@shared/*`, frontend deps                                                      | `server/`, `@server/*`                | React 19 UI, shell, pages, kit primitives, auth/i18n contexts, API clients.                                                     |
| `server/`  | `@server/*` | `@server/*`, `@shared/*`, Node/Hono deps                                               | `web/`, `@/*`                         | Hono app (`server/app.ts`), bootstrap (`server/index.ts`), middleware, routes, Casbin, PG pool/migrations, repository.          |
| `scripts/` | —           | Node built-ins, `typescript`, repo tooling                                             | Never imported by `web/` or `server/` | Automated convention & quality gate CLI (`scripts/check-ai-conventions.ts`).                                                    |
| `tests/`   | —           | `node:test`, `node:assert/strict`, tooling and the application entry points under test | Never imported by `web/` or `server/` | Automated convention & structural tests (`tests/ai-conventions.test.ts`).                                                       |

Cross-layer imports (`web/src` importing `@server/*`, `server` importing `@/*`, or `shared` importing either) fail `pnpm check:conventions`.

---

## 3. Design System & Visual Tokens

All visual tokens live in `web/src/index.css` and `web/src/lib/themePalettes.ts`. Global appearance defaults and runtime drawer locking live in `web/src/lib/appPreferences.ts` (`APP_PREFERENCES`).

### 3.1 Aesthetic, Palettes & Fixed Production Appearance

- **Monochrome-First Canvas**:
  - Light: `#f5f5f5` canvas (`--background`), `#ffffff` card & sidebar (`--card`, `--sidebar`), `#18181b` primary (`--primary`), `#141416` ink (`--foreground`).
  - Dark: `#0c0c0e` canvas (`--background`), `#141417` card & sidebar (`--card`, `--sidebar`), `#fafafa` primary (`--primary`), `#f4f4f5` ink (`--foreground`).
- **Curated Palettes**: 12 themes (`default`, `cobalt`, `sky`, `lavender`, `mint`, `crimson`, `indigo`, `emerald`, `ocean`, `rose`, `amber`, `slate`) applied via `data-theme-palette` in `web/src/lib/themePalettes.ts` and `web/src/index.css`. Accent palettes tint `--primary`, `--selected-bg`/`--selected-foreground`, and `--chart-1..3,5` while keeping neutral hover controls gray.
- **Locking Appearance for Real Projects (`web/src/lib/appPreferences.ts`)**:
  - During template preview, `APP_PREFERENCES.enablePreferencesDrawer` is `true` so developers can live-preview theme mode, palette, border radius (`0`–`1` rem), font size (`12`–`20` px), dark sidebar, and dark header.
  - When bootstrapping a real project for a user, **choose a single visual preset matching the user's requirements** (e.g., `theme`, `palette`, `radius`, `fontSize`, `darkSidebar`, `darkHeader`), write it into `APP_PREFERENCES` in `web/src/lib/appPreferences.ts`, and set `enablePreferencesDrawer: false` (plus `allowThemeToggle: false` if light/dark mode should also be fixed). This hides the Preferences drawer trigger in `TopBar` & `LoginPage` and applies the locked appearance directly on first paint (`web/index.html` + `vite.config.ts`) without requiring runtime tweaking.
  - You can also apply and lock appearance in one command via `pnpm clean:demos --palette <id> --radius <rem> --font-size <px> --theme <mode> --lock-preferences`.

### 3.2 Typography

- Font stack: `'Inter Variable'` (`@fontsource-variable/inter`) with CJK fallback (`'PingFang SC'`, `'Hiragino Sans GB'`, `'Microsoft YaHei'`).
- Use `tabular-nums` on KPI metrics, table numbers, IDs, dates, and pagination counts.
- `h1`, `h2`, `h3` apply `text-wrap: balance`; `p`, `li` apply `text-wrap: pretty`.

### 3.3 Semantic Color Tokens & Utilities (USE ONLY THESE)

- **Tailwind Semantic Classes**: `bg-background`, `text-foreground`, `bg-card`, `text-card-foreground`, `bg-popover`, `text-popover-foreground`, `bg-primary`, `text-primary-foreground`, `bg-secondary`, `text-secondary-foreground`, `bg-muted`, `text-muted-foreground`, `bg-accent`, `text-accent-foreground`, `text-destructive`, `bg-destructive`, `border-border`, `border-input`, `ring-ring`.
- **Custom CSS Variables (`web/src/index.css`)**:
  - Controls & Selection: `--control-bg`, `--control-bg-hover`, `--selected-bg`, `--selected-foreground`.
  - Status Tones: `--danger-soft`, `--danger-soft-foreground`, `--danger-border`, `--warning`, `--warning-soft`, `--warning-soft-hover`, `--warning-soft-foreground`, `--warning-border`, `--success`, `--success-soft`, `--success-soft-foreground`.
  - Elevation & Charts: `--surface-shadow`, `--overlay-shadow`, `--chart-1`, `--chart-2`, `--chart-3`, `--chart-4`, `--chart-5`.
- **Utility Classes (`web/src/index.css`)**: `.glass-panel`, `.control-pill`, `.touch-target`, `.visually-hidden`, `.toast-popover`.

### 3.4 Radius & Shape Hierarchy

- Base token: `--radius: 0.625rem`.
- `rounded-2xl`: Cards, `.glass-panel` containers, search form panels, toast cards, alerts.
- `rounded-xl`: Filter controls (`CrudSearchSelect`, `FilterToolbar` selects, action icon wrappers).
- `rounded-lg`: `Button`, `Input`, `InputGroup`, `CrudModal` footer buttons, skeleton blocks.
- `rounded-full`: Pills, `StatusBadge`, search reset/submit buttons, `.control-pill` actions.

### 3.5 Forbidden Styling Rules (Machine-Enforced)

1. **NEVER** use raw Tailwind palette color classes (e.g., `bg-blue-500`, `text-red-600`, `border-slate-200`, `from-emerald-400`) anywhere in `web/src/**`.
2. **NEVER** hardcode hex (`#...`), `rgb(...)`, `rgba(...)`, `hsl(...)`, or `hsla(...)` color literals in `web/src/pages/**` or `web/src/components/**`.
   - **Narrow Allowlist**: Only `web/src/index.css`, `web/src/lib/themePalettes.ts`, `web/src/components/shell/ThemeSwitcher.tsx`, and `web/src/components/ui/chart.tsx` may contain color literals.

---

## 4. Layout, Shell & Feedback Rules

- **Shell**: `AdminShell` (`web/src/components/shell/AdminShell.tsx`) renders `SidebarNav` + `TopBar` + `OpenTabsBar` + `#main-content`. Never build custom page-level sidebars or top navbars.
- **Viewport Mode (`web/src/App.tsx`)**:
  - Full-height CRUD/tree views MUST be listed in `FIXED_VIEWPORT_VIEWS` so `AdminShell` passes `fixedViewport={true}` and `DataTable` uses `fillHeight` to scroll internally inside the table body.
  - Analytical/showcase views (`overview`, `analytics`, `components`, `access-demo`) use `fixedViewport={false}`.
- **Motion & Feedback**:
  - Wrap page views in `PageReveal` (`viewKey={view}`) and mount-once workspace chrome in `EnterReveal` (`web/src/components/common/MotionPrimitives.tsx`). Respect `prefers-reduced-motion`.
  - Use `PageSkeleton`, `BlockingError`, `RefreshWarning`, and `EmptySliceBanner` from `web/src/components/common/PageFeedback.tsx` for loading, error, and empty states.
- **Notifications**: **ALWAYS** use `useToast()` (`web/src/components/common/toastContext.ts` -> native top-layer `popover="manual"` `ToastRegion`). **NEVER** call `window.alert`, `window.confirm`, `window.prompt`, or bare `alert`/`confirm`/`prompt`.
- **Icons**: **ALWAYS** import icons from `@tabler/icons-react` (set `aria-hidden="true"` on decorative icons). **NEVER** import `lucide-react`.

---

## 5. Component Reuse & Kit Matrix

Always compose from `web/src/components/kit/` and `web/src/components/ui/` before writing custom elements. For full scenario decision tables and copy-paste recipes, read [`docs/COMPONENT_KIT.md`](docs/COMPONENT_KIT.md).

### 5.1 Admin Kit (`web/src/components/kit/`)

- **Data Tables**: `DataTable` + `createDataTableColumnHelper` (`web/src/components/kit/dataTableConfig.ts`) + `DataTablePagination` + `DataTableColumnSettings` (`web/src/components/kit/DataTableColumnSettings.tsx`).
  - For hierarchical tree tables (e.g., `SystemDepartmentsPage`, `SystemMenusPage`), use `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell` from `web/src/components/ui/table.tsx` (`<th scope="row">` inside `TableRow` is permitted for accessible row headers; sticky `TableHeader` uses `shadow-[0_1px_0_var(--border)] [&_tr]:border-b-0`).
  - **NEVER** use raw `<table>`, `<thead>`, `<tbody>`, `<tr>`, or `<td>` elements in `web/src/pages/**`.
- **Search & Filter Bars**: `CrudSearchForm` + `CrudSearchSelect` (`web/src/components/kit/CrudSearchForm.tsx`) + `DateTimeRangePicker` (`web/src/components/kit/DateTimeRangePicker.tsx`, dual-month calendar with HH:mm time fields and quick-range presets). **NEVER** use native `<input type="date">`, `<input type="datetime-local">`, `<input type="time">`, `<Input type="date">`, or hand-rolled date pickers in `web/src/pages/**` — always reuse `DateTimeRangePicker` from `@/components/kit` (enforced by `pnpm check:conventions`).
- **Charts Kit**: `AreaTrendChart`, `BarComparisonChart`, `LineTrendChart`, `DonutPieChart`, `RadarMetricChart`, and `RadialProgressChart` (`web/src/components/kit/ChartsKit.tsx`, all synced automatically to `--chart-1..5` across all 12 built-in palettes).
- **Schema-Driven Forms & Composite Inputs**: `SchemaForm` (`web/src/components/kit/SchemaForm.tsx`), `Combobox` (`web/src/components/kit/Combobox.tsx`), `TagInput` (`web/src/components/kit/TagInput.tsx`), `KeyValueEditor` (`web/src/components/kit/KeyValueEditor.tsx`), `SliderVerify` (`web/src/components/kit/SliderVerify.tsx`), and `IconPicker` / `DynamicIcon` (`web/src/components/kit/IconPicker.tsx`, backed by `web/src/lib/iconRegistry.ts`).
- **Create / Edit Overlays**: **ALWAYS** use `CrudModal` (`web/src/components/kit/CrudModal.tsx`) with its default **right-side drawer** (`presentation="drawer"`) for all entity create, edit, and configuration form flows so overlays open consistently from the right edge across every module. **NEVER** build create/edit forms directly with centered `Dialog` / `DialogContent`, and do **NOT** pass `presentation="dialog"` unless the user explicitly asks for a centered modal. Reserve centered `Dialog` / `ConfirmDialog` strictly for lightweight confirmations or compact utility dialogs (e.g., lock screen, docs, command palette).
- **Row & Toolbar Actions**: `ActionGroup` (`web/src/components/kit/ActionGroup.tsx`, built-in Casbin `useAccess`, `Popconfirm`/`ConfirmDialog`, and overflow `DropdownMenu`).
- **Confirmations**: `ConfirmDialog` (`web/src/components/kit/ConfirmDialog.tsx`) or `Popconfirm` (`web/src/components/kit/Popconfirm.tsx`).
- **Display, Workflow & Layout**: `PageHeader` (`web/src/components/kit/PageHeader.tsx`), `StatCard` (`web/src/components/kit/StatCard.tsx`), `CountTo` (`web/src/components/kit/CountTo.tsx`), `DescriptionList` (`web/src/components/kit/DescriptionList.tsx`), `EllipsisText` (`web/src/components/kit/EllipsisText.tsx`), `CopyButton` / `CopyableText` (`web/src/components/kit/CopyButton.tsx`), `StepIndicator` (`web/src/components/kit/StepIndicator.tsx`), `Timeline` (`web/src/components/kit/Timeline.tsx`), `JsonViewer` (`web/src/components/kit/JsonViewer.tsx`), and `StatusBadge` (`web/src/components/kit/StatusBadge.tsx`, `status="active"|"disabled"`, `tone="default"|"success"|"warning"|"danger"|"accent"`).
- **File Uploads**: `FileUploader` (`web/src/components/kit/FileUploader.tsx`), bounded by `UPLOAD_MAX_SIZE_BYTES` and `UPLOAD_ALLOWED_MIME_TYPES` in `shared/upload.ts`.
- **RBAC Permission Picker**: `PermissionTree` (`web/src/components/kit/PermissionTree.tsx`, supports `fillHeight` inside drawers).
- Barrel exports live in `web/src/components/kit/index.ts`.

### 5.2 Base UI Primitives (`web/src/components/ui/`)

Reuse `Button`, `Input`, `InputGroup`, `InputOTP`, `Select`, `Textarea`, `Checkbox`, `RadioGroup`, `Switch`, `Slider`, `ToggleGroup`, `Table`, `Badge`, `Card`, `Dialog`, `Sheet`, `Popover`, `HoverCard`, `ContextMenu`, `Accordion`, `Collapsible`, `ScrollArea`, `Tabs`, `Tooltip`, `Skeleton`, `Spinner`, `Empty`, `Alert`, `Field`, `Label`, `DropdownMenu`, `Breadcrumb`, `Command`, `Progress`, `Separator`, `Avatar`, `Kbd`, `Chart`, and `Sidebar`.

- **NEVER** use raw `<select>` or `<textarea>` elements in `web/src/pages/**`; always use `Select` / `CrudSearchSelect` and `Textarea`.

---

## 6. Frontend Data Fetching, Routing, RBAC & i18n

- **HTTP Client**: **ALWAYS** call `http` (`web/src/lib/http.ts`, handles JWT bearer headers and single-flight 401 token refresh) through typed service modules in `web/src/lib/adminApi.ts`. **NEVER** call raw `fetch(` outside `web/src/lib/http.ts`.
- **Routing & Lazy Views**:
  1. Add the view union literal to `DashboardView` in `shared/dashboard.ts`.
  2. Register metadata, icon, group, i18n keys, and required `PermissionCode` in `NAV_ITEMS` (`web/src/lib/navigation.ts`).
  3. Add a `lazy(...)` mount (and `FIXED_VIEWPORT_VIEWS` entry if full-height CRUD table) in `web/src/App.tsx`.
- **Frontend RBAC (`web/src/auth/index.ts`)**:
  - Page-level guard: `App.tsx` checks `getRequiredPermission(view)` via `useAccess().hasPermission(...)` and renders `ForbiddenState` (`web/src/auth/ForbiddenState.tsx`) when unauthorized.
  - Button/action guard: Wrap actions in `<AccessControl code="..." mode="hide" | "disable">` (`web/src/auth/AccessControl.tsx`) or check `useAccess().hasPermission(...)` (`web/src/auth/useAccess.ts`).
  - Keep all valid permission literals synced in `PERMISSION_CODES` (`shared/auth.ts`).
- **Internationalization (`web/src/i18n/`)**:
  - Every user-facing label, placeholder, toast, and error string MUST exist in **both** `web/src/i18n/locales/en.ts` (exported `as const`) and `web/src/i18n/locales/zh-CN.ts` (typed as `MessageDictionary` from `en.ts`).
  - Consume translations via `useI18n().t(...)` (`web/src/i18n/useI18n.ts`). Missing or orphan keys fail both `tsc` and `i18n-locale-parity`.
- **Preserved Browser Storage Keys**: Do not rename existing `localStorage` keys (`react-admin-theme`, `react-admin-palette`, `react-admin-locale`, `react-admin-access-token`, `react-admin-refresh-token`, `react-admin-lock-passcode`, `react-admin-signed-out`, `react-admin-account`, `react-admin-search-history`).

---

## 7. Backend (`server/`) & Shared (`shared/`) Contracts

- **Hono Route Structure (`server/routes/`)**:
  - Instantiate routes with `new Hono<AppEnv>()` (`server/types.ts`).
  - Validate JSON bodies and query params with `zValidator('json' | 'query', schema, zodErrorHook)` (`@hono/zod-validator`) using schemas from `@shared/*` and `zodErrorHook` from `@server/lib/response`.
  - Return **all business JSON** responses exclusively through `ok`, `created`, `paginated`, or `fail` (`server/lib/response.ts`) matching `ApiResponse<T>` (`shared/api.ts`).
  - Successful file downloads return the authenticated raw attachment. The public OpenAPI endpoint returns the OpenAPI document.
  - **NEVER** call `c.json(...)` or `<ctx>.json(...)` directly inside `server/routes/**/*.ts`.
  - Group endpoints by their API prefix. Keep built-in `/api/v1/system/*` endpoints together in `server/routes/system.ts`.
- **Business Services (`server/services/`)**:
  - Routes handle HTTP input, authentication, endpoint permissions, audit context, and responses. Keep resource rules and operations that update several pieces of state in the resource's service.
  - Services receive validated inputs and the authenticated actor when needed. They use the active repository transaction, never depend on a Hono context, and report expected business failures with `ServiceError`.
  - Add rules for generated resources to their service in `server/services/`. The route registration in `server/generated/` passes that service to the shared CRUD routes.
- **Auth & Casbin Guard Scope**:
  - All protected business resource routes in `system.ts`, `uploads.ts`, and `dashboard.ts` **MUST** enforce `jwtAuthMiddleware` (`server/middleware/auth.ts`) and per-endpoint `casbinGuard(obj, act)` (`server/middleware/casbin.ts`).
  - **Documented Real Exceptions**:
    - The readiness, liveness, and OpenAPI routes in `server/app.ts` are public.
    - `/api/v1/auth/login`, `/api/v1/auth/refresh`, and `/api/v1/auth/logout` in `server/routes/auth.ts` are public; `/api/v1/auth/me` enforces `jwtAuthMiddleware`.
  - `/api/v1/rbac/policies` and `/api/v1/rbac/enforce` require `jwtAuthMiddleware` and `system:rbac:inspect`. The policy snapshot and permission simulator expose data across roles.
- **Casbin Policy Synchronization**: Any operation mutating roles, role permissions, or user role assignments/status **MUST** `await syncCasbinPolicies()` (`server/lib/casbin.ts`) within the service's repository transaction.
- **Persistence & Migrations**:
  - Read and mutate state through `repository` (`server/store/repository.ts`), which commits PostgreSQL row changes before returning success and supports atomic local JSON storage for development.
  - Put domain storage methods in the corresponding file under `server/store/`. Domain stores receive the active request state through the repository. First-run initialization lives in `server/store/seed.ts`, with fixtures in `server/store/seeds/`.
  - Never edit `server/db/migrations/001_initial_schema.sql`. Add schema changes only as incremental numbered SQL files (e.g., `server/db/migrations/002_<name>.sql`).
  - Mount new route modules in `server/app.ts` under `/api/v1/...`.

---

## 8. Code Quality & TypeScript Rules

- Keep each TypeScript and SQL file in `server/` under 1000 lines. Split files along responsibility boundaries. `pnpm check:conventions` enforces the size limit.

- **TypeScript (`tsconfig.json`)**: `strict: true`, `noUncheckedIndexedAccess: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, `noFallthroughCasesInSwitch: true`.
- **ESLint (`eslint.config.js`)**:
  - Enforce `@typescript-eslint/consistent-type-imports` with `inline-type-imports` (e.g., `import { foo, type Bar } from '...'`).
  - Prefix intentionally unused arguments/variables with `_`.
- **Zero `any`**: Explicit `any` (`: any`, `as any`, `<any>`) is forbidden across `web/src`, `server`, and `shared` (narrow allowlist: `web/src/components/kit/dataTableConfig.ts` uses `TValue = any` for `@tanstack/react-table` v9 `ColumnDef` `TValue` invariance).
- **Zero `console.*` in Frontend**: `console.log`, `console.warn`, `console.info`, and `console.debug` are forbidden in `web/src/**`.
- **Prettier (`.prettierrc`)**: `semi: true`, `singleQuote: true`, `trailingComma: "all"`, `printWidth: 88`, `tabWidth: 2`.

---

## 9. AI Agent Execution & Acceptance Workflow

When implementing a new full-stack feature or modifying an existing module, follow this 5-step sequence:

1. **Shared Contracts (`shared/`)**: Define/extend Zod schemas, TypeScript interfaces, `PERMISSION_CODES` (`shared/auth.ts`), or `DashboardView` (`shared/dashboard.ts`) in `shared/<feature>.ts` (re-export from `shared/index.ts` if appropriate).
2. **Backend (`server/`)**: Add incremental migration `server/db/migrations/002_<name>.sql` if schema changes are needed, update `server/store/repository.ts`, create `server/routes/<feature>.ts` with `jwtAuthMiddleware` + `casbinGuard(obj, act)` + `zValidator(..., zodErrorHook)` + `ok`/`created`/`paginated`/`fail`, and mount in `server/app.ts`.
3. **Frontend Services & i18n (`web/src/lib/`, `web/src/i18n/`)**: Add typed API calls to `web/src/lib/adminApi.ts` (using `http`), register navigation/permission in `web/src/lib/navigation.ts`, and add matching keys to both `web/src/i18n/locales/en.ts` and `web/src/i18n/locales/zh-CN.ts`.
4. **Frontend Page (`web/src/pages/<Feature>Page.tsx`)**: Compose with `PageReveal`, `CrudSearchForm`, `DataTable` / `Table`, right-side drawer `CrudModal` (default `presentation="drawer"`; never centered `DialogContent` for create/edit forms), `ConfirmDialog`, `StatusBadge`, `AccessControl`, `useToast()`, `@tabler/icons-react`, and semantic tokens only.
5. **App Mount & Verification (`web/src/App.tsx`)**: Register `lazy(...)` mount (and `FIXED_VIEWPORT_VIEWS` if full-height table) in `web/src/App.tsx`.

### Mandatory Verification Before Completion

Run the full quality gate and production build before reporting any task complete:

```bash
pnpm check
pnpm build
```

`pnpm check` runs `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm check:conventions`, and `pnpm test` sequentially. Individual tools (`pnpm lint:fix`, `pnpm format`, `pnpm clean:demos`, `pnpm dev`, `pnpm dev:api`, `pnpm dev:web`, `pnpm start:api`, `pnpm db:migrate`, `pnpm docker:up`, `pnpm docker:down`, `pnpm docker:logs`, `pnpm preview`) are defined in `package.json`. When a user asks to strip the built-in showcase pages into a minimal starter or fix the project's appearance, run `pnpm clean:demos` (supporting `--brand "<Name>"`, `--theme`, `--palette`, `--radius`, `--font-size`, `--dark-sidebar`, `--dark-header`, `--lock-preferences`, `--lock-theme`) instead of hand-deleting demo references.
