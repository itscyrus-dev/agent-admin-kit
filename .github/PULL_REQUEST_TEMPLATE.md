## Summary

<!-- Describe what this PR changes and why. -->

## Type of Change

- [ ] Feature (new page, API route, or component)
- [ ] Bug fix (non-breaking fix for an existing issue)
- [ ] Refactor / Style / Docs (no behavioral regression)
- [ ] Tooling / CI / Convention Gate update

## Verification Checklist

- [ ] Read and followed `AGENTS.md` (module boundaries, semantic design tokens, reusable `kit/` & `ui/` primitives, Casbin RBAC, and server response envelopes)
- [ ] Added or updated bilingual i18n keys in **both** `web/src/i18n/locales/en.ts` and `web/src/i18n/locales/zh-CN.ts` (if UI text changed)
- [ ] `pnpm check` passes locally (`typecheck`, `lint`, `format:check`, `check:conventions`, `test`)
- [ ] `pnpm build` succeeds without errors
- [ ] Verified affected routes/pages manually (including RBAC permissions if applicable)
