import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  checkAiConventions,
  type ConventionCheckOptions,
  type ConventionCheckResult,
} from '../scripts/check-ai-conventions.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createCleanFixtureFiles(): Record<string, string> {
  return {
    'package.json': JSON.stringify(
      {
        name: 'agent-admin-kit',
        private: true,
        scripts: {
          typecheck: 'tsc --noEmit',
          lint: 'eslint .',
          'format:check': 'prettier --check .',
          'check:conventions': 'tsx scripts/check-ai-conventions.ts',
          test: 'tsx --test tests/ai-conventions.test.ts',
          check:
            'pnpm typecheck && pnpm lint && pnpm format:check && pnpm check:conventions && pnpm test',
          build: 'vite build',
        },
      },
      null,
      2,
    ),
    'AGENTS.md': [
      '# AGENTS.md — Agent Admin Kit Specification',
      '',
      '## 1. Design System & Visual Tokens',
      'Use semantic tokens from `web/src/index.css`.',
      '',
      '## 2. Directory & Module Boundaries',
      'Keep `shared/api.ts`, `web/src/lib/http.ts`, and `server/lib/response.ts` acyclic.',
      'Illustrative placeholders like `server/routes/<feature>.ts` and `web/src/pages/*.tsx` are excluded.',
      '',
      '## 3. API & Shared Contracts',
      'Routes in `server/routes/good.ts` use `ok` from `server/lib/response.ts`.',
      '',
      '## 4. RBAC & Access Control',
      'Enforce `jwtAuthMiddleware` and `casbinGuard`.',
      '',
      '## 5. Code Quality & TypeScript',
      'Strict TypeScript with zero explicit any.',
      '',
      '## 6. AI Agent Execution & Acceptance Workflow',
      'Run `pnpm check` and `pnpm build` before completion.',
      '',
      '```bash',
      'pnpm check:conventions',
      'pnpm test',
      '```',
    ].join('\n'),
    'CLAUDE.md': 'Read and follow `AGENTS.md` as the single source of truth.\n',
    'GEMINI.md': 'Read and follow `AGENTS.md` as the single source of truth.\n',
    '.github/copilot-instructions.md':
      'Read and follow `AGENTS.md` as the single source of truth.\n',
    '.cursor/rules/project.mdc': [
      '---',
      'alwaysApply: true',
      '---',
      'Read and follow `AGENTS.md` as the single source of truth.',
    ].join('\n'),
    'README.md':
      '# Agent Admin Kit\n\nAI-Agent-ready full-stack admin template. Storage key `react-admin-theme` is preserved.\n',
    'web/index.html':
      '<!doctype html><html><head><title>Agent Admin Kit</title></head><body></body></html>\n',
    'web/src/index.css': ':root { --background: #f5f5f5; --foreground: #141416; }\n',
    'web/src/lib/http.ts': [
      'export async function httpGet<T>(url: string): Promise<T> {',
      '  const res = await fetch(url);',
      '  return (await res.json()) as T;',
      '}',
    ].join('\n'),
    'web/src/components/kit/index.ts': 'export const KitMarker = true;\n',
    'web/src/components/common/toastContext.ts':
      'export function useToast() { return { toast: (_msg: string) => {} }; }\n',
    'web/src/components/ui/table.tsx':
      'export function Table() { return null; }\nexport function TableRow() { return null; }\n',
    'web/src/components/ui/select.tsx': 'export function Select() { return null; }\n',
    'web/src/components/ui/textarea.tsx':
      'export function Textarea() { return null; }\n',
    'web/src/pages/GoodPage.tsx': [
      "import { IconHome } from '@tabler/icons-react';",
      "import { KitMarker } from '@/components/kit';",
      "import { useToast } from '@/components/common/toastContext';",
      "import { Select } from '@/components/ui/select';",
      "import { Textarea } from '@/components/ui/textarea';",
      "import { httpGet } from '@/lib/http';",
      "import type { ApiEnvelope } from '@shared/api';",
      '',
      'export function GoodPage() {',
      '  const { toast } = useToast();',
      '  void KitMarker;',
      '  void httpGet<ApiEnvelope<string>>("/api/v1/health");',
      '  toast("Loaded");',
      '  return (',
      '    <div className="bg-card text-card-foreground border-border">',
      '      <IconHome aria-hidden="true" />',
      '      <Select />',
      '      <Textarea />',
      '    </div>',
      '  );',
      '}',
    ].join('\n'),
    'web/src/i18n/locales/en.ts': [
      'export const en = {',
      "  'brand.name': 'Agent Admin Kit',",
      "  'common.save': 'Save',",
      '} as const;',
      'export type MessageKey = keyof typeof en;',
      'export type MessageDictionary = Record<MessageKey, string>;',
    ].join('\n'),
    'web/src/i18n/locales/zh-CN.ts': [
      "import type { MessageDictionary } from './en';",
      'export const zhCN: MessageDictionary = {',
      "  'brand.name': 'Agent Admin Kit',",
      "  'common.save': '保存',",
      '};',
    ].join('\n'),
    'shared/api.ts': [
      'export interface ApiEnvelope<T> {',
      '  code: number;',
      '  data: T;',
      '}',
    ].join('\n'),
    'server/lib/response.ts': [
      'export function ok<T>(c: { json: (body: unknown) => Response }, data: T): Response {',
      '  return c.json({ code: 0, data });',
      '}',
    ].join('\n'),
    'server/routes/good.ts': [
      "import type { ApiEnvelope } from '@shared/api';",
      "import { ok } from '@server/lib/response';",
      '',
      'interface RouteContext {',
      '  req: { json: () => Promise<Record<string, unknown>> };',
      '  json: (body: unknown) => Response;',
      '}',
      '',
      'export async function handleGood(c: RouteContext): Promise<Response> {',
      '  const body = await c.req.json();',
      '  const payload: ApiEnvelope<Record<string, unknown>> = { code: 0, data: body };',
      '  return ok(c, payload.data);',
      '}',
    ].join('\n'),
  };
}

function withTempRepo<T>(
  overrides: Record<string, string | null>,
  fn: (rootDir: string) => T,
): T {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-admin-kit-test-'));
  try {
    const merged: Record<string, string> = createCleanFixtureFiles();
    for (const [relPath, content] of Object.entries(overrides)) {
      if (content === null) {
        delete merged[relPath];
      } else {
        merged[relPath] = content;
      }
    }

    for (const [relPath, content] of Object.entries(merged)) {
      const absPath = path.join(tempDir, relPath);
      fs.mkdirSync(path.dirname(absPath), { recursive: true });
      fs.writeFileSync(absPath, content, 'utf8');
    }

    return fn(tempDir);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

function runFixtureCheck(
  overrides: Record<string, string | null>,
  options?: ConventionCheckOptions,
): ConventionCheckResult {
  return withTempRepo(overrides, (dir) => checkAiConventions(dir, options));
}

function assertRuleTriggered(
  result: ConventionCheckResult,
  rule: string,
  expectedFile?: string,
): void {
  assert.equal(result.ok, false, `Expected failure for rule '${rule}'`);
  const matched = result.violations.filter(
    (v) => v.rule === rule && (expectedFile === undefined || v.file === expectedFile),
  );
  assert.ok(
    matched.length > 0,
    `Expected at least one '${rule}' violation${expectedFile ? ` in ${expectedFile}` : ''}, got: ${JSON.stringify(result.violations)}`,
  );
}

describe('checkAiConventions — live repository & synthetic baseline', () => {
  it('passes cleanly on the live repository with zero violations', () => {
    const result = checkAiConventions(REPO_ROOT);
    assert.equal(
      result.ok,
      true,
      `Expected live repo to pass, got violations: ${JSON.stringify(result.violations, null, 2)}`,
    );
    assert.equal(result.violations.length, 0);
    assert.ok(result.checkedFiles > 0, 'Expected checkedFiles > 0');
  });

  it('passes cleanly on a minimal valid full-stack synthetic fixture', () => {
    const result = runFixtureCheck({});
    assert.equal(
      result.ok,
      true,
      `Expected clean fixture to pass, got: ${JSON.stringify(result.violations, null, 2)}`,
    );
    assert.equal(result.violations.length, 0);
  });
});

describe('checkAiConventions — styling, icons & frontend API rules', () => {
  it('flags raw Tailwind palette classes (no-raw-tailwind-palette)', () => {
    const result = runFixtureCheck(
      {
        'web/src/pages/BadPage.tsx':
          'export function BadPage() { return <div className="bg-blue-500 text-slate-900" />; }\n',
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(result, 'no-raw-tailwind-palette', 'web/src/pages/BadPage.tsx');
  });

  it('flags hardcoded hex and rgba/hsl colors in pages/components while allowing chart/theme allowlist', () => {
    const badResult = runFixtureCheck(
      {
        'web/src/pages/BadPage.tsx': [
          'export function BadPage() {',
          '  return (',
          '    <div style={{ color: "#ff0000", background: "rgba(0, 0, 0, 0.5)" }} />',
          '  );',
          '}',
        ].join('\n'),
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(badResult, 'no-hardcoded-colors', 'web/src/pages/BadPage.tsx');
    const colorViolations = badResult.violations.filter(
      (v) => v.rule === 'no-hardcoded-colors',
    );
    assert.equal(colorViolations.length, 2);

    const allowlistResult = runFixtureCheck(
      {
        'web/src/components/ui/chart.tsx':
          'export const chartGrid = "[stroke=\'#ccc\']";\n',
        'web/src/components/shell/ThemeSwitcher.tsx':
          'export const swatch = "#18181b";\n',
        'web/src/lib/themePalettes.ts': 'export const primary = "#2563eb";\n',
      },
      { skipSpecIntegrity: true },
    );
    assert.equal(allowlistResult.ok, true);
  });

  it('flags raw fetch() outside http.ts while allowing web/src/lib/http.ts', () => {
    const result = runFixtureCheck(
      {
        'web/src/pages/BadPage.tsx': [
          'export async function loadBad() {',
          "  await fetch('/api/v1/x');",
          "  return window.fetch('/api/v1/y');",
          '}',
        ].join('\n'),
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(result, 'no-raw-fetch', 'web/src/pages/BadPage.tsx');
    const fetchViolations = result.violations.filter((v) => v.rule === 'no-raw-fetch');
    assert.equal(fetchViolations.length, 2);
  });

  it('flags native browser dialogs (no-browser-dialogs)', () => {
    const result = runFixtureCheck(
      {
        'web/src/pages/BadPage.tsx': [
          'export function triggerDialogs() {',
          "  window.alert('hi');",
          "  confirm('sure?');",
          "  return window.prompt('name');",
          '}',
        ].join('\n'),
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(result, 'no-browser-dialogs', 'web/src/pages/BadPage.tsx');
    const dialogViolations = result.violations.filter(
      (v) => v.rule === 'no-browser-dialogs',
    );
    assert.equal(dialogViolations.length, 3);
  });

  it('flags lucide-react imports (no-lucide-icons)', () => {
    const result = runFixtureCheck(
      {
        'web/src/pages/BadPage.tsx': [
          "import { Home } from 'lucide-react';",
          'export function BadPage() { return <Home />; }',
        ].join('\n'),
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(result, 'no-lucide-icons', 'web/src/pages/BadPage.tsx');
  });

  it('flags console.log/warn/info/debug in web/src while permitting console.error', () => {
    const badResult = runFixtureCheck(
      {
        'web/src/pages/BadPage.tsx': [
          'export function logStuff() {',
          "  console.log('a');",
          "  console.warn('b');",
          "  window.console.info('c');",
          "  console.debug('d');",
          '}',
        ].join('\n'),
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(badResult, 'no-console-in-web', 'web/src/pages/BadPage.tsx');
    assert.equal(
      badResult.violations.filter((v) => v.rule === 'no-console-in-web').length,
      4,
    );

    const errorOnlyResult = runFixtureCheck(
      {
        'web/src/pages/ErrorLogPage.tsx':
          "export function onFailure(e: unknown) { console.error('failed', e); }\n",
      },
      { skipSpecIntegrity: true },
    );
    assert.equal(errorOnlyResult.ok, true);
  });

  it('flags raw HTML table tags in pages while allowing <th scope="row"> inside TableRow', () => {
    const badResult = runFixtureCheck(
      {
        'web/src/pages/BadPage.tsx': [
          'export function BadTable() {',
          '  return (',
          '    <table>',
          '      <thead><tr><td>Header</td></tr></thead>',
          '      <tbody><tr><td>Body</td></tr></tbody>',
          '    </table>',
          '  );',
          '}',
        ].join('\n'),
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(
      badResult,
      'no-raw-html-table-in-pages',
      'web/src/pages/BadPage.tsx',
    );

    const allowedThResult = runFixtureCheck(
      {
        'web/src/pages/TreePage.tsx': [
          "import { Table, TableRow } from '@/components/ui/table';",
          'export function TreePage() {',
          '  return (',
          '    <Table>',
          '      <TableRow>',
          '        <th scope="row">Engineering</th>',
          '      </TableRow>',
          '    </Table>',
          '  );',
          '}',
        ].join('\n'),
      },
      { skipSpecIntegrity: true },
    );
    assert.equal(allowedThResult.ok, true);
  });

  it('flags raw <select> and <textarea> in web/src/pages (no-raw-form-controls-in-pages)', () => {
    const result = runFixtureCheck(
      {
        'web/src/pages/BadPage.tsx': [
          'export function BadForm() {',
          '  return (',
          '    <form>',
          '      <select><option value="1">One</option></select>',
          '      <textarea rows={3} />',
          '    </form>',
          '  );',
          '}',
        ].join('\n'),
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(
      result,
      'no-raw-form-controls-in-pages',
      'web/src/pages/BadPage.tsx',
    );
    assert.equal(
      result.violations.filter((v) => v.rule === 'no-raw-form-controls-in-pages')
        .length,
      2,
    );
  });

  it('flags native date/time inputs in web/src/pages (no-native-date-inputs-in-pages)', () => {
    const result = runFixtureCheck(
      {
        'web/src/pages/BadDatePage.tsx': [
          "import { Input } from '@/components/ui/input';",
          'export function BadDateFilter() {',
          '  return (',
          '    <div>',
          '      <input type="date" />',
          '      <Input type="datetime-local" />',
          '      <Input type="search" />',
          '    </div>',
          '  );',
          '}',
        ].join('\n'),
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(
      result,
      'no-native-date-inputs-in-pages',
      'web/src/pages/BadDatePage.tsx',
    );
    assert.equal(
      result.violations.filter((v) => v.rule === 'no-native-date-inputs-in-pages')
        .length,
      2,
    );
  });
});

describe('checkAiConventions — boundaries, type safety, server envelopes & i18n', () => {
  it('flags server TypeScript and SQL files at 1000 lines', () => {
    const result = runFixtureCheck(
      {
        'server/store/too-large.ts': '// fixture\n'.repeat(1000),
        'server/db/migrations/999_too_large.sql': '-- fixture\r\n'.repeat(1000),
        'server/store/at-limit.ts': '// fixture\n'.repeat(999),
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(result, 'server-file-line-count', 'server/store/too-large.ts');
    assertRuleTriggered(
      result,
      'server-file-line-count',
      'server/db/migrations/999_too_large.sql',
    );
    assert.equal(
      result.violations.filter((entry) => entry.rule === 'server-file-line-count')
        .length,
      2,
    );
  });

  it('flags cross-layer imports across web/, server/, and shared/', () => {
    const result = runFixtureCheck(
      {
        'web/src/pages/BadPage.tsx':
          "import { ok } from '@server/lib/response';\nexport const x = ok;\n",
        'server/routes/bad.ts':
          "import { httpGet } from '@/lib/http';\nexport const y = httpGet;\n",
        'shared/bad.ts': [
          "import { KitMarker } from '@/components/kit';",
          "import { ok } from '@server/lib/response';",
          'export const z = { KitMarker, ok };',
        ].join('\n'),
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(result, 'no-cross-layer-imports', 'web/src/pages/BadPage.tsx');
    assertRuleTriggered(result, 'no-cross-layer-imports', 'server/routes/bad.ts');
    assertRuleTriggered(result, 'no-cross-layer-imports', 'shared/bad.ts');
    assert.equal(
      result.violations.filter((v) => v.rule === 'no-cross-layer-imports').length,
      4,
    );
  });

  it('flags explicit any across layers while respecting dataTableConfig allowlist', () => {
    const badResult = runFixtureCheck(
      {
        'web/src/pages/BadPage.tsx': 'export const bad: any = 1;\n',
        'server/routes/bad.ts': 'export const bad = (v: unknown) => v as any;\n',
        'shared/bad.ts': 'export type BadType = any;\n',
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(badResult, 'no-explicit-any', 'web/src/pages/BadPage.tsx');
    assertRuleTriggered(badResult, 'no-explicit-any', 'server/routes/bad.ts');
    assertRuleTriggered(badResult, 'no-explicit-any', 'shared/bad.ts');

    const allowlistResult = runFixtureCheck(
      {
        'web/src/components/kit/dataTableConfig.ts':
          'export type HelperCol<T> = { value: any; row: T };\n',
      },
      { skipSpecIntegrity: true },
    );
    assert.equal(allowlistResult.ok, true);
  });

  it('flags direct c.json()/ctx.json() in server/routes while permitting await c.req.json()', () => {
    const result = runFixtureCheck(
      {
        'server/routes/bad.ts': [
          'export async function badRoute(',
          '  c: { req: { json: () => Promise<unknown> }; json: (d: unknown) => Response },',
          '  ctx: { json: (d: unknown) => Response },',
          ') {',
          '  const body = await c.req.json();',
          '  if (!body) return ctx.json({ error: true });',
          '  return c.json({ ok: true });',
          '}',
        ].join('\n'),
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(result, 'server-response-envelope', 'server/routes/bad.ts');
    const envelopeViolations = result.violations.filter(
      (v) => v.rule === 'server-response-envelope',
    );
    assert.equal(envelopeViolations.length, 2);
  });

  it('flags missing and orphan i18n keys between en.ts (as const) and zh-CN.ts', () => {
    const result = runFixtureCheck(
      {
        'web/src/i18n/locales/en.ts': [
          'export const en = {',
          "  'brand.name': 'Agent Admin Kit',",
          "  'only.in.en': 'English only',",
          '} as const;',
        ].join('\n'),
        'web/src/i18n/locales/zh-CN.ts': [
          'export const zhCN = {',
          "  'brand.name': 'Agent Admin Kit',",
          "  'orphan.in.zh': '仅中文',",
          '};',
        ].join('\n'),
      },
      { skipSpecIntegrity: true },
    );
    assertRuleTriggered(result, 'i18n-locale-parity', 'web/src/i18n/locales/zh-CN.ts');
    assertRuleTriggered(result, 'i18n-locale-parity', 'web/src/i18n/locales/en.ts');
  });
});

describe('checkAiConventions — ai-spec-integrity rules', () => {
  it('flags stale package.json name "react-admin"', () => {
    const result = runFixtureCheck({
      'package.json': JSON.stringify({
        name: 'react-admin',
        scripts: { check: 'echo ok', build: 'echo ok' },
      }),
    });
    assertRuleTriggered(result, 'ai-spec-integrity', 'package.json');
  });

  it('flags missing AI entrypoint file', () => {
    const result = runFixtureCheck({
      'CLAUDE.md': null,
    });
    assertRuleTriggered(result, 'ai-spec-integrity', 'CLAUDE.md');
  });

  it('flags AI entrypoint that does not reference AGENTS.md', () => {
    const result = runFixtureCheck({
      'GEMINI.md': '# Gemini Instructions\nFollow local conventions.\n',
    });
    assertRuleTriggered(result, 'ai-spec-integrity', 'GEMINI.md');
  });

  it('flags non-existent backticked repo path in AGENTS.md', () => {
    const clean = createCleanFixtureFiles();
    const result = runFixtureCheck({
      'AGENTS.md': `${clean['AGENTS.md']}\nSee \`server/routes/nonexistent.ts\`.\n`,
    });
    assertRuleTriggered(result, 'ai-spec-integrity', 'AGENTS.md');
  });

  it('flags non-existent pnpm script referenced in AGENTS.md', () => {
    const clean = createCleanFixtureFiles();
    const result = runFixtureCheck({
      'AGENTS.md': `${clean['AGENTS.md']}\nRun \`pnpm nonexistent:script\`.\n`,
    });
    assertRuleTriggered(result, 'ai-spec-integrity', 'AGENTS.md');
  });

  it('flags stale "React Admin" brand string in README.md', () => {
    const result = runFixtureCheck({
      'README.md': '# React Admin\nLegacy heading.\n',
    });
    assertRuleTriggered(result, 'ai-spec-integrity', 'README.md');
  });
});

describe('R4 — OSS community files & GitHub Actions CI verification', () => {
  const requiredFiles = [
    'LICENSE',
    'CONTRIBUTING.md',
    'CODE_OF_CONDUCT.md',
    'SECURITY.md',
    '.github/ISSUE_TEMPLATE/bug_report.yml',
    '.github/ISSUE_TEMPLATE/feature_request.yml',
    '.github/ISSUE_TEMPLATE/config.yml',
    '.github/PULL_REQUEST_TEMPLATE.md',
    '.github/workflows/ci.yml',
  ] as const;

  it('has all required OSS community files, issue/PR templates, and CI workflow', () => {
    for (const relPath of requiredFiles) {
      const absPath = path.join(REPO_ROOT, relPath);
      assert.ok(fs.existsSync(absPath), `Expected required OSS/CI file: ${relPath}`);
      const content = fs.readFileSync(absPath, 'utf8').trim();
      assert.ok(content.length > 0, `Expected non-empty content in ${relPath}`);
    }
  });

  it('configures .github/workflows/ci.yml to run frozen install and all verification gates', () => {
    const ciPath = path.join(REPO_ROOT, '.github/workflows/ci.yml');
    const ciContent = fs.readFileSync(ciPath, 'utf8');

    const expectedCommands = [
      'pnpm install --frozen-lockfile',
      'pnpm typecheck',
      'pnpm lint',
      'pnpm format:check',
      'pnpm check:conventions',
      'pnpm test',
      'pnpm build',
    ];

    for (const cmd of expectedCommands) {
      assert.ok(
        ciContent.includes(cmd),
        `Expected .github/workflows/ci.yml to invoke '${cmd}'`,
      );
    }
  });

  it('references AGENTS.md and verification gates in CONTRIBUTING.md and PR template', () => {
    const contributing = fs.readFileSync(
      path.join(REPO_ROOT, 'CONTRIBUTING.md'),
      'utf8',
    );
    const prTemplate = fs.readFileSync(
      path.join(REPO_ROOT, '.github/PULL_REQUEST_TEMPLATE.md'),
      'utf8',
    );
    const license = fs.readFileSync(path.join(REPO_ROOT, 'LICENSE'), 'utf8');

    assert.ok(contributing.includes('AGENTS.md'));
    assert.ok(contributing.includes('pnpm check'));
    assert.ok(prTemplate.includes('AGENTS.md'));
    assert.ok(prTemplate.includes('pnpm check'));
    assert.ok(license.includes('MIT License'));
  });
});
