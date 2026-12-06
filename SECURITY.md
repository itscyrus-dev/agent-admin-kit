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

- **Production startup** requires PostgreSQL and an explicit random JWT signing secret. Demo seeding and the browser's demo sign-in shortcuts are development features. Legacy seeded accounts with the original demo password are disabled when deploying the updated server.
- **Authentication** uses 15-minute access tokens tied to persistent sessions. Logout, account disablement, and password reset revoke the affected sessions. Login requests are limited by account and across the API. PostgreSQL deployments share the limit state across instances.
- **Authorization** checks resource access through Casbin and validates which target accounts, roles, and permissions the actor can manage. Profile edits, role assignment, and password resets have separate server-side checks.
- **Uploads** apply a request body limit before multipart parsing and store file content. Downloads use bearer authorization and return attachments with content sniffing disabled. Uploaded content should be treated as untrusted.
- **Storage** commits resource changes and policy updates together before the API acknowledges the operation. Development JSON storage is intended for a single API process.
