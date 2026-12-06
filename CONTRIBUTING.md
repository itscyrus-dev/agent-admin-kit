# Contributing to Agent Admin Kit

Thank you for contributing to **Agent Admin Kit**! Whether you are a human contributor or working with an AI coding agent, please follow the workflow and quality standards below so every change remains consistent, accessible, and verifiable.

## Prerequisites

- **Node.js**: `20+` (`22` LTS recommended, matching CI)
- **pnpm**: `11.5.1` (declared in `package.json` via `"packageManager": "pnpm@11.5.1"`, e.g. `corepack enable`)
- **Docker** (optional): Docker & Docker Compose if running the containerized stack

## Local Development Setup

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Create your environment file:

   ```bash
   cp .env.example .env
   ```

   By default, when `DATABASE_URL` is unset, the API server uses local JSON persistence under `data/store.json`. To use PostgreSQL instead, configure `DATABASE_URL` in `.env` and run `pnpm db:migrate` (or let `AUTO_MIGRATE=1` apply `server/db/migrations/001_initial_schema.sql` on startup).

3. Start both the Hono API server (`127.0.0.1:4000`) and Vite frontend (`web/`):

   ```bash
   pnpm dev
   ```

   You can also start them individually with `pnpm dev:api` and `pnpm dev:web`, or launch the full containerized stack (PostgreSQL + API + Nginx web) with:

   ```bash
   pnpm docker:up
   ```

## AI-Agent & Engineering Specification (Mandatory)

This repository uses **`AGENTS.md`** as the single authoritative engineering and design specification.

- If you use AI coding tools, rely on the lightweight tool entrypoints that delegate directly to `AGENTS.md`:
  - `CLAUDE.md` (Claude Code)
  - `GEMINI.md` (Gemini CLI / Antigravity)
  - `.github/copilot-instructions.md` (GitHub Copilot)
  - `.cursor/rules/project.mdc` (Cursor)
- Follow all module boundaries (`shared/`, `web/src/`, `server/`), semantic design tokens in `web/src/index.css`, reusable primitives in `web/src/components/kit/` and `web/src/components/ui/`, server response envelopes in `server/lib/response.ts`, Casbin RBAC rules, and bilingual i18n parity (`web/src/i18n/locales/en.ts` and `web/src/i18n/locales/zh-CN.ts`).

## Project Scripts & Pre-PR Verification

Before opening a pull request, verify your changes locally using the repository scripts defined in `package.json`:

| Command                  | Purpose                                                                                 |
| ------------------------ | --------------------------------------------------------------------------------------- |
| `pnpm typecheck`         | Run TypeScript compiler checks (`tsc --noEmit`)                                         |
| `pnpm lint`              | Run ESLint across `web/`, `server/`, `shared/`, `scripts/`, and `tests/`                |
| `pnpm format:check`      | Check Prettier formatting across the workspace                                          |
| `pnpm check:conventions` | Run automated AI style, token, boundary, envelope, i18n, and spec gates                 |
| `pnpm test`              | Run Node test suite (`tests/ai-conventions.test.ts`)                                    |
| `pnpm check`             | Run all checks above (`typecheck`, `lint`, `format:check`, `check:conventions`, `test`) |
| `pnpm build`             | Produce the production Vite bundle                                                      |

Run the full verification gate before pushing:

```bash
pnpm check && pnpm build
```

If formatting fails, run `pnpm format` (or `pnpm lint:fix` for auto-fixable lint issues) and re-run `pnpm check && pnpm build`.

## Pull Request Process

1. Fork the repository and create a descriptive branch from `main`.
2. Keep changes focused and ensure both `en` and `zh-CN` translations remain in sync when modifying UI copy.
3. Add or update automated tests in `tests/` when changing convention rules or shared behaviors.
4. Complete the checklist in `.github/PULL_REQUEST_TEMPLATE.md` and ensure GitHub Actions `CI` passes cleanly.
