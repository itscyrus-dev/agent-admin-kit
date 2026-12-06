# GitHub Copilot Instructions

Read and follow [`AGENTS.md`](../AGENTS.md) as the **Single Source of Truth** for all architecture, design tokens, component reuse, API contracts, RBAC, and code quality rules in this repository.

## Mandatory Verification Commands

Before concluding any task, run:

```bash
pnpm check
pnpm build
```

## Non-Negotiable Reminders

- Do not duplicate or override rules in `AGENTS.md`.
- Preserve all existing `/api/v1/*` routes, Casbin RBAC rules, database migrations, and `react-admin-*` browser storage keys.
- Use only semantic design tokens (`web/src/index.css`), `@tabler/icons-react`, `useToast()`, `http` (`web/src/lib/http.ts`), and `@shared/*` contracts.
