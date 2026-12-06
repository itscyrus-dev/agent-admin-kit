# Security Policy

## Supported Versions

Security updates are applied to the latest active release line on the `main` branch.

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues, pull requests, or discussions.

Instead, report vulnerabilities privately through **GitHub Security Advisories** (`Security` tab -> `Advisories` -> `Report a vulnerability` on this repository).

When submitting a report, please include:

- A clear description of the vulnerability and affected component(s) (`web/`, `server/`, `shared/`, or `docker/`)
- Steps to reproduce or a minimal proof-of-concept
- Potential impact (for example, authentication bypass, RBAC escalation, injection, or arbitrary file upload)
- Any suggested remediation, if known

We aim to acknowledge reports within **48 hours** and provide an assessment or remediation plan within **7 days**.

## Security Architecture Notes

Agent Admin Kit ships with the following security controls by default; review them before deploying to production:

- **JWT Signing Secret (`JWT_SECRET`)**: `.env.example` includes a development-only fallback (`JWT_SECRET`). Always override `JWT_SECRET` with a strong, randomly generated secret in staging and production deployments.
- **Authentication & Casbin RBAC Enforcement**: Protected business endpoints in `server/routes/` enforce `jwtAuthMiddleware` (`server/middleware/auth.ts`) together with `casbinGuard(obj, act)` (`server/middleware/casbin.ts`). Any mutation to roles, role policies, or user status/assignments must keep Casbin policies synchronized.
- **Schema Validation**: Request payloads and query parameters are validated on the server using `@hono/zod-validator` (`zodErrorHook`) against shared Zod schemas in `shared/`.
- **File Upload Restrictions**: Upload endpoints (`server/routes/uploads.ts`) enforce size and MIME allowlist limits defined in `shared/upload.ts` (`UPLOAD_MAX_SIZE_BYTES` = 5 MB and `UPLOAD_ALLOWED_MIME_TYPES`).
- **Demo Accounts & Persistence**: Default demo accounts (`super`, `admin`, `viewer` with password `123456`) and local JSON persistence (`data/store.json` when `DATABASE_URL` is unset) are intended for local development and evaluation only. Change or remove seeded demo credentials and configure PostgreSQL (`DATABASE_URL`) for production environments.
