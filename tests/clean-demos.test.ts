import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkAiConventions } from '../scripts/check-ai-conventions.ts';
import {
  DEMO_MARKER_FILES,
  cleanDemos,
  stripDemoMarkers,
} from '../scripts/clean-demos.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const SNAPSHOT_DIRS = ['shared', 'server', 'web', 'scripts', 'docs', 'tests'] as const;
const SNAPSHOT_FILES = [
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'eslint.config.js',
  '.prettierrc',
  '.prettierignore',
  'components.json',
  'AGENTS.md',
  'CLAUDE.md',
  'GEMINI.md',
  '.github/copilot-instructions.md',
  '.cursor/rules/project.mdc',
] as const;

function createTempRepoCopy(): string {
  const tempDir = fs.mkdtempSync(
    path.join(os.tmpdir(), 'agent-admin-kit-clean-demos-'),
  );

  for (const relDir of SNAPSHOT_DIRS) {
    const src = path.join(REPO_ROOT, relDir);
    if (fs.existsSync(src)) {
      fs.cpSync(src, path.join(tempDir, relDir), { recursive: true });
    }
  }

  for (const relFile of SNAPSHOT_FILES) {
    const src = path.join(REPO_ROOT, relFile);
    if (!fs.existsSync(src)) continue;
    const dst = path.join(tempDir, relFile);
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }

  const nodeModulesSrc = path.join(REPO_ROOT, 'node_modules');
  const nodeModulesDst = path.join(tempDir, 'node_modules');
  fs.symlinkSync(
    nodeModulesSrc,
    nodeModulesDst,
    process.platform === 'win32' ? 'junction' : 'dir',
  );

  return tempDir;
}

describe('stripDemoMarkers', () => {
  it('strips line, JSX, and HTML comment demo blocks and applies replace markers', () => {
    const sample = [
      'const keepA = 1;',
      '// <demos-only>',
      'const removeMe = 2;',
      '// </demos-only>',
      '// <demos-only:replace with="export type Mode = \'minimal\';">',
      "export type Mode = 'minimal' | 'demo';",
      '// </demos-only:replace>',
      '<div>',
      '  {/* <demos-only> */}',
      '  <DemoOnly />',
      '  {/* </demos-only> */}',
      '</div>',
      '<!-- <demos-only:replace with="Clean docs."> -->',
      'Demo docs line 1',
      'Demo docs line 2',
      '<!-- </demos-only:replace> -->',
    ].join('\n');

    const result = stripDemoMarkers(sample, 'sample.tsx');
    assert.equal(result.removals, 2);
    assert.equal(result.replacements, 2);
    assert.equal(
      result.content,
      [
        'const keepA = 1;',
        "export type Mode = 'minimal';",
        '<div>',
        '</div>',
        'Clean docs.',
      ].join('\n'),
    );
  });

  it('throws on unclosed, unexpected closing, or nested markers', () => {
    assert.throws(
      () => stripDemoMarkers('// <demos-only>\nconst x = 1;', 'bad.ts'),
      /Unclosed demos-only marker/,
    );
    assert.throws(
      () => stripDemoMarkers('const x = 1;\n// </demos-only>', 'bad.ts'),
      /Unexpected closing demos-only marker/,
    );
    assert.throws(
      () =>
        stripDemoMarkers(
          '// <demos-only>\n// <demos-only>\n// </demos-only>\n// </demos-only>',
          'bad.ts',
        ),
      /Nested demos-only marker/,
    );
  });
});

describe('cleanDemos end-to-end on isolated repository copy', () => {
  it('strips demo pages/routes/permissions cleanly and passes tsc + conventions', () => {
    const tempDir = createTempRepoCopy();

    try {
      // Seed a fake local data/store.json to verify reset behavior
      const localStore = path.join(tempDir, 'data', 'store.json');
      fs.mkdirSync(path.dirname(localStore), { recursive: true });
      fs.writeFileSync(localStore, '{"demo":true}\n', 'utf8');

      // 1. Dry-run must report planned changes without modifying disk
      const dryResult = cleanDemos({
        rootDir: tempDir,
        dryRun: true,
        brand: 'Acme Ops',
      });
      assert.equal(dryResult.dryRun, true);
      assert.equal(dryResult.alreadyClean, false);
      assert.deepEqual(dryResult.removedDirs, ['web/src/pages/demos']);
      assert.deepEqual(dryResult.removedFiles, ['data/store.json']);
      assert.equal(dryResult.updatedFiles.length, DEMO_MARKER_FILES.length);
      assert.equal(fs.existsSync(path.join(tempDir, 'web/src/pages/demos')), true);
      assert.equal(fs.existsSync(localStore), true);

      // 2. Real execution removes demos, resets local store, applies brand + locked appearance, and formats
      const cleanResult = cleanDemos({
        rootDir: tempDir,
        brand: 'Acme Ops',
        appearance: {
          theme: 'light',
          palette: 'cobalt',
          radius: '0.5',
          fontSize: 14,
          darkSidebar: true,
          lockPreferences: true,
        },
        format: true,
      });
      assert.equal(cleanResult.alreadyClean, false);
      assert.deepEqual(cleanResult.appearanceUpdatedFiles, [
        'web/src/lib/appPreferences.ts',
      ]);
      assert.equal(fs.existsSync(path.join(tempDir, 'web/src/pages/demos')), false);
      assert.equal(fs.existsSync(localStore), false);

      // Kit & UI libraries must remain completely intact
      assert.equal(
        fs.existsSync(path.join(tempDir, 'web/src/components/kit/ChartsKit.tsx')),
        true,
      );
      assert.equal(
        fs.existsSync(path.join(tempDir, 'web/src/components/kit/SchemaForm.tsx')),
        true,
      );
      assert.equal(
        fs.existsSync(path.join(tempDir, 'web/src/components/ui/button.tsx')),
        true,
      );

      // No leftover markers or demo view references in cleaned target files
      for (const relPath of DEMO_MARKER_FILES) {
        const content = fs.readFileSync(path.join(tempDir, relPath), 'utf8');
        assert.equal(content.includes('<demos-only'), false, `${relPath} had markers`);
        assert.equal(
          content.includes('demo:components:view'),
          false,
          `${relPath} still referenced demo:components:view`,
        );
      }

      // Upload button permissions re-parented cleanly under menu-dir-system
      const seedSource = fs.readFileSync(
        path.join(tempDir, 'server/store/seeds/menus.ts'),
        'utf8',
      );
      assert.equal(seedSource.includes("parentId: 'menu-components'"), false);
      assert.equal(seedSource.includes("id: 'btn-upload-read'"), true);

      // Rebranding applied
      assert.match(
        fs.readFileSync(path.join(tempDir, 'web/index.html'), 'utf8'),
        /<title>Acme Ops<\/title>/,
      );
      assert.match(
        fs.readFileSync(path.join(tempDir, 'web/src/i18n/locales/en.ts'), 'utf8'),
        /'brand\.name':\s*'Acme Ops'/,
      );
      assert.match(
        fs.readFileSync(path.join(tempDir, 'server/lib/openapi.ts'), 'utf8'),
        /title:\s*'Acme Ops API'/,
      );

      // Fixed appearance locked in web/src/lib/appPreferences.ts
      const appPrefs = fs.readFileSync(
        path.join(tempDir, 'web/src/lib/appPreferences.ts'),
        'utf8',
      );
      assert.match(appPrefs, /enablePreferencesDrawer:\s*false,/);
      assert.match(appPrefs, /theme:\s*'light',/);
      assert.match(appPrefs, /palette:\s*'cobalt',/);
      assert.match(appPrefs, /radius:\s*'0\.5',/);
      assert.match(appPrefs, /fontSize:\s*14,/);
      assert.match(appPrefs, /darkSidebar:\s*true,/);

      // 3. Idempotent re-run reports alreadyClean
      const secondRun = cleanDemos({ rootDir: tempDir, format: false });
      assert.equal(secondRun.alreadyClean, true);

      // 4. Cleaned repo MUST pass TypeScript strict typecheck
      const tscBin = path.join(
        REPO_ROOT,
        'node_modules',
        '.bin',
        process.platform === 'win32' ? 'tsc.cmd' : 'tsc',
      );
      try {
        execFileSync(tscBin, ['--noEmit'], { cwd: tempDir, encoding: 'utf8' });
      } catch (error) {
        const output =
          error && typeof error === 'object' && 'stdout' in error
            ? String((error as { stdout?: unknown }).stdout ?? '')
            : String(error);
        throw new Error(`tsc --noEmit failed after clean:demos:\n${output}`, {
          cause: error,
        });
      }

      // 5. Cleaned repo MUST pass ESLint & Prettier on all modified files
      const modifiedCodeFiles = DEMO_MARKER_FILES.filter(
        (file) => file.endsWith('.ts') || file.endsWith('.tsx'),
      );
      const eslintBin = path.join(
        REPO_ROOT,
        'node_modules',
        '.bin',
        process.platform === 'win32' ? 'eslint.cmd' : 'eslint',
      );
      try {
        execFileSync(
          eslintBin,
          [
            ...modifiedCodeFiles,
            'web/src/lib/appPreferences.ts',
            'server/lib/openapi.ts',
          ],
          {
            cwd: tempDir,
            encoding: 'utf8',
          },
        );
      } catch (error) {
        const output =
          error && typeof error === 'object' && 'stdout' in error
            ? String((error as { stdout?: unknown }).stdout ?? '')
            : String(error);
        throw new Error(`eslint failed after clean:demos:\n${output}`, {
          cause: error,
        });
      }

      const prettierBin = path.join(
        REPO_ROOT,
        'node_modules',
        '.bin',
        process.platform === 'win32' ? 'prettier.cmd' : 'prettier',
      );
      execFileSync(
        prettierBin,
        [
          '--check',
          ...DEMO_MARKER_FILES,
          'web/src/lib/appPreferences.ts',
          'web/index.html',
          'server/lib/openapi.ts',
        ],
        { cwd: tempDir, stdio: 'pipe' },
      );

      // 6. Cleaned repo MUST pass all automated AI architecture & i18n convention gates
      const conventionResult = checkAiConventions(tempDir);
      assert.equal(
        conventionResult.violations.length,
        0,
        `Convention violations after clean:demos:\n${conventionResult.violations
          .map((v) => `${v.rule} ${v.file}:${v.line ?? 0} ${v.message}`)
          .join('\n')}`,
      );
    } finally {
      fs.rmSync(tempDir, { recursive: true, force: true });
    }
  });
});
