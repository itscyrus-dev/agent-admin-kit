import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

export interface ConventionViolation {
  rule: string;
  file: string;
  line?: number;
  message: string;
}

export interface ConventionCheckResult {
  ok: boolean;
  violations: ConventionViolation[];
  checkedFiles: number;
}

export interface ConventionCheckOptions {
  skipSpecIntegrity?: boolean;
}

const SKIPPED_DIRS = new Set([
  'node_modules',
  'dist',
  'dist-server',
  '.git',
  '.agents',
  'data',
]);

const RAW_TAILWIND_PALETTE_RE =
  /\b(?:bg|text|border|ring|from|to|via|fill|stroke)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-(?:50|100|200|300|400|500|600|700|800|900|950)\b/;

const HARDCODED_HEX_COLOR_RE = /#[0-9a-fA-F]{3,8}\b/;
const HARDCODED_FN_COLOR_RE = /\b(?:rgb|rgba|hsl|hsla)\s*\(/i;

const HARDCODED_COLOR_ALLOWLIST = new Set([
  'web/src/components/shell/ThemeSwitcher.tsx',
  'web/src/components/ui/chart.tsx',
  'web/src/lib/themePalettes.ts',
  'web/src/index.css',
]);

const RAW_FETCH_ALLOWLIST = new Set(['web/src/lib/http.ts']);
const RESPONSE_ENVELOPE_ALLOWLIST = new Set(['server/lib/response.ts']);
const NO_EXPLICIT_ANY_ALLOWLIST = new Set([
  'web/src/components/kit/dataTableConfig.ts',
]);

const RAW_HTML_TABLE_TAGS = new Set(['table', 'thead', 'tbody', 'tr', 'td']);
const RAW_FORM_CONTROL_TAGS = new Set(['select', 'textarea']);
const DISALLOWED_DATE_INPUT_TYPES = new Set([
  'date',
  'datetime-local',
  'time',
  'month',
  'week',
]);

function getJsxStringAttribute(
  attributes: ts.JsxAttributes,
  attrName: string,
): string | null {
  for (const prop of attributes.properties) {
    if (!ts.isJsxAttribute(prop) || !ts.isIdentifier(prop.name)) continue;
    if (prop.name.text !== attrName || !prop.initializer) continue;
    if (ts.isStringLiteral(prop.initializer)) {
      return prop.initializer.text;
    }
    if (
      ts.isJsxExpression(prop.initializer) &&
      prop.initializer.expression &&
      (ts.isStringLiteral(prop.initializer.expression) ||
        ts.isNoSubstitutionTemplateLiteral(prop.initializer.expression))
    ) {
      return prop.initializer.expression.text;
    }
  }
  return null;
}

const BROWSER_DIALOG_NAMES = new Set(['alert', 'confirm', 'prompt']);
const GLOBAL_RECEIVERS = new Set(['window', 'globalThis', 'self']);
const DISALLOWED_CONSOLE_METHODS = new Set(['log', 'warn', 'info', 'debug']);

const ENTRYPOINT_FILES = [
  'CLAUDE.md',
  'GEMINI.md',
  '.github/copilot-instructions.md',
  '.cursor/rules/project.mdc',
] as const;

const REQUIRED_AGENTS_SECTIONS: ReadonlyArray<{ label: string; pattern: RegExp }> = [
  { label: 'Design System / Visual Tokens', pattern: /design|visual\s*tokens/i },
  { label: 'Directory / Module Boundaries', pattern: /directory|module\s*boundar/i },
  { label: 'API / Shared Contracts', pattern: /\bapi\b|contract/i },
  { label: 'RBAC', pattern: /\brbac\b|access\s*control|permission/i },
  { label: 'Code Quality', pattern: /code\s*quality|typescript|lint/i },
  { label: 'Agent Workflow', pattern: /workflow|execution|acceptance/i },
];

const PNPM_BUILTINS = new Set([
  'install',
  'i',
  'add',
  'remove',
  'rm',
  'update',
  'up',
  'exec',
  'dlx',
  'store',
  'env',
  'approve-builds',
  'audit',
  'list',
  'ls',
  'why',
  'outdated',
  'publish',
  'pack',
  'init',
  'config',
  'help',
  'create',
  'fetch',
  'patch',
  'prune',
  'rebuild',
  'unlink',
  'link',
]);

const BRAND_FILES_TO_CHECK = [
  'web/index.html',
  'web/src/i18n/locales/en.ts',
  'web/src/i18n/locales/zh-CN.ts',
  'README.md',
] as const;

const STALE_BRAND_RE = /\bReact Admin\b/;
const REPO_PATH_IN_BACKTICKS_RE =
  /^(?:web|server|shared|docker|scripts|tests)\/[A-Za-z0-9_./-]+\.[a-z]+$/;

type Layer = 'web' | 'server' | 'shared';

function toPosixPath(filePath: string): string {
  return filePath.split(path.sep).join('/');
}

function getLineNumber(sourceFile: ts.SourceFile, pos: number): number {
  return sourceFile.getLineAndCharacterOfPosition(pos).line + 1;
}

function collectSourceFiles(
  rootDir: string,
  relativeStartDir: string,
  extensions: readonly string[] = ['.ts', '.tsx'],
): string[] {
  const startDir = path.join(rootDir, relativeStartDir);
  if (!fs.existsSync(startDir)) {
    return [];
  }

  const results: string[] = [];

  function walk(currentDir: string): void {
    const entries = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const entry of entries) {
      if (SKIPPED_DIRS.has(entry.name)) {
        continue;
      }
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile() && extensions.includes(path.extname(entry.name))) {
        results.push(toPosixPath(path.relative(rootDir, fullPath)));
      }
    }
  }

  walk(startDir);
  results.sort();
  return results;
}

function getLayer(relPath: string): Layer | null {
  if (relPath === 'web' || relPath.startsWith('web/')) return 'web';
  if (relPath === 'server' || relPath.startsWith('server/')) return 'server';
  if (relPath === 'shared' || relPath.startsWith('shared/')) return 'shared';
  return null;
}

function resolveImportTargetLayer(
  rootDir: string,
  fromFileRel: string,
  specifier: string,
): Layer | null {
  if (specifier === '@server' || specifier.startsWith('@server/')) return 'server';
  if (specifier === '@shared' || specifier.startsWith('@shared/')) return 'shared';
  if (specifier === '@' || specifier.startsWith('@/')) return 'web';
  if (specifier === 'server' || specifier.startsWith('server/')) return 'server';
  if (specifier === 'shared' || specifier.startsWith('shared/')) return 'shared';
  if (specifier === 'web' || specifier.startsWith('web/')) return 'web';

  if (specifier.startsWith('.')) {
    const fromDirAbs = path.dirname(path.join(rootDir, fromFileRel));
    const resolvedAbs = path.resolve(fromDirAbs, specifier);
    const resolvedRel = toPosixPath(path.relative(rootDir, resolvedAbs));
    return getLayer(resolvedRel);
  }

  return null;
}

function unwrapExpression(expr: ts.Expression): ts.Expression {
  let current = expr;
  while (
    ts.isAsExpression(current) ||
    ts.isSatisfiesExpression(current) ||
    ts.isParenthesizedExpression(current) ||
    ts.isTypeAssertionExpression(current)
  ) {
    current = current.expression;
  }
  return current;
}

function extractLocaleKeys(filePathAbs: string): Map<string, number> | null {
  if (!fs.existsSync(filePathAbs)) {
    return null;
  }
  const content = fs.readFileSync(filePathAbs, 'utf8');
  const sourceFile = ts.createSourceFile(
    filePathAbs,
    content,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TS,
  );

  const keys = new Map<string, number>();

  for (const stmt of sourceFile.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    const isExported = stmt.modifiers?.some(
      (mod) => mod.kind === ts.SyntaxKind.ExportKeyword,
    );
    if (!isExported) continue;

    for (const decl of stmt.declarationList.declarations) {
      if (!decl.initializer) continue;
      const expr = unwrapExpression(decl.initializer);
      if (!ts.isObjectLiteralExpression(expr)) continue;

      for (const prop of expr.properties) {
        if (!ts.isPropertyAssignment(prop)) continue;
        let keyName: string | undefined;
        if (
          ts.isStringLiteral(prop.name) ||
          ts.isNoSubstitutionTemplateLiteral(prop.name) ||
          ts.isIdentifier(prop.name)
        ) {
          keyName = prop.name.text;
        }
        if (keyName !== undefined) {
          keys.set(keyName, getLineNumber(sourceFile, prop.name.getStart(sourceFile)));
        }
      }
      return keys;
    }
  }

  return keys;
}

function checkLocaleParity(rootDir: string, violations: ConventionViolation[]): number {
  const enRel = 'web/src/i18n/locales/en.ts';
  const zhRel = 'web/src/i18n/locales/zh-CN.ts';
  const enAbs = path.join(rootDir, enRel);
  const zhAbs = path.join(rootDir, zhRel);

  if (!fs.existsSync(enAbs) || !fs.existsSync(zhAbs)) {
    return 0;
  }

  const enKeys = extractLocaleKeys(enAbs);
  const zhKeys = extractLocaleKeys(zhAbs);

  if (!enKeys || !zhKeys) {
    return 2;
  }

  for (const [key, line] of enKeys) {
    if (!zhKeys.has(key)) {
      violations.push({
        rule: 'i18n-locale-parity',
        file: zhRel,
        line,
        message: `Missing Chinese translation key '${key}' (present in ${enRel}).`,
      });
    }
  }

  for (const [key, line] of zhKeys) {
    if (!enKeys.has(key)) {
      violations.push({
        rule: 'i18n-locale-parity',
        file: enRel,
        line,
        message: `Orphan Chinese translation key '${key}' not found in ${enRel}.`,
      });
    }
  }

  return 2;
}

function checkSpecIntegrity(
  rootDir: string,
  violations: ConventionViolation[],
): number {
  let checkedCount = 0;

  const agentsPath = path.join(rootDir, 'AGENTS.md');
  const agentsExists = fs.existsSync(agentsPath);
  if (agentsExists) {
    checkedCount += 1;
  } else {
    violations.push({
      rule: 'ai-spec-integrity',
      file: 'AGENTS.md',
      message: 'Canonical AI specification file AGENTS.md is missing.',
    });
  }

  for (const entryRel of ENTRYPOINT_FILES) {
    const entryAbs = path.join(rootDir, entryRel);
    if (!fs.existsSync(entryAbs)) {
      violations.push({
        rule: 'ai-spec-integrity',
        file: entryRel,
        message: `AI tool entrypoint file ${entryRel} is missing.`,
      });
      continue;
    }
    checkedCount += 1;
    const entryContent = fs.readFileSync(entryAbs, 'utf8');
    if (!entryContent.includes('AGENTS.md')) {
      violations.push({
        rule: 'ai-spec-integrity',
        file: entryRel,
        line: 1,
        message: `Entrypoint ${entryRel} must reference AGENTS.md as the single source of truth.`,
      });
    }
  }

  let scriptsMap: Record<string, unknown> = {};
  const pkgPath = path.join(rootDir, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    violations.push({
      rule: 'ai-spec-integrity',
      file: 'package.json',
      message: 'package.json is missing.',
    });
  } else {
    checkedCount += 1;
    const pkgRaw = fs.readFileSync(pkgPath, 'utf8');
    try {
      const pkg = JSON.parse(pkgRaw) as {
        name?: unknown;
        scripts?: Record<string, unknown>;
      };
      if (pkg.name !== 'agent-admin-kit') {
        violations.push({
          rule: 'ai-spec-integrity',
          file: 'package.json',
          line: 2,
          message: `package.json "name" must be "agent-admin-kit" (found ${JSON.stringify(pkg.name)}).`,
        });
      }
      if (pkg.scripts && typeof pkg.scripts === 'object') {
        scriptsMap = pkg.scripts;
      }
    } catch {
      violations.push({
        rule: 'ai-spec-integrity',
        file: 'package.json',
        line: 1,
        message: 'package.json is not valid JSON.',
      });
    }

    const pkgLines = pkgRaw.split(/\r?\n/);
    for (let i = 0; i < pkgLines.length; i++) {
      const line = pkgLines[i] ?? '';
      if (STALE_BRAND_RE.test(line)) {
        violations.push({
          rule: 'ai-spec-integrity',
          file: 'package.json',
          line: i + 1,
          message: 'Stale "React Admin" brand string found in package.json.',
        });
      }
    }
  }

  for (const brandRel of BRAND_FILES_TO_CHECK) {
    const brandAbs = path.join(rootDir, brandRel);
    if (!fs.existsSync(brandAbs)) continue;
    checkedCount += 1;
    const lines = fs.readFileSync(brandAbs, 'utf8').split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i] ?? '';
      if (STALE_BRAND_RE.test(line)) {
        violations.push({
          rule: 'ai-spec-integrity',
          file: brandRel,
          line: i + 1,
          message: `Stale "React Admin" brand string found in ${brandRel}.`,
        });
      }
    }
  }

  if (!agentsExists) {
    return checkedCount;
  }

  const agentsContent = fs.readFileSync(agentsPath, 'utf8');
  const agentsLines = agentsContent.split(/\r?\n/);

  const headings: string[] = [];
  for (const line of agentsLines) {
    const headingMatch = /^#{1,6}\s+(.+)$/.exec(line.trim());
    if (headingMatch?.[1]) {
      headings.push(headingMatch[1]);
    }
  }

  for (const section of REQUIRED_AGENTS_SECTIONS) {
    const found = headings.some((h) => section.pattern.test(h));
    if (!found) {
      violations.push({
        rule: 'ai-spec-integrity',
        file: 'AGENTS.md',
        line: 1,
        message: `AGENTS.md is missing a required canonical section heading for: ${section.label}.`,
      });
    }
  }

  let inFencedCodeBlock = false;
  for (let i = 0; i < agentsLines.length; i++) {
    const line = agentsLines[i] ?? '';
    const lineNum = i + 1;
    if (/^\s*```/.test(line)) {
      inFencedCodeBlock = !inFencedCodeBlock;
      continue;
    }

    const backtickMatches = line.matchAll(/`([^`\n]+)`/g);
    for (const match of backtickMatches) {
      const token = (match[1] ?? '').trim();
      if (!token) continue;

      if (
        !token.includes('*') &&
        !token.includes('<') &&
        !token.includes('>') &&
        REPO_PATH_IN_BACKTICKS_RE.test(token)
      ) {
        const targetAbs = path.join(rootDir, token);
        if (!fs.existsSync(targetAbs)) {
          violations.push({
            rule: 'ai-spec-integrity',
            file: 'AGENTS.md',
            line: lineNum,
            message: `Referenced path \`${token}\` in AGENTS.md does not exist on disk.`,
          });
        }
      }

      const pnpmMatches = token.matchAll(/\bpnpm\s+(?:run\s+)?([a-zA-Z0-9:_-]+)/g);
      for (const pnpmMatch of pnpmMatches) {
        const scriptName = pnpmMatch[1];
        if (!scriptName || PNPM_BUILTINS.has(scriptName)) {
          continue;
        }
        if (
          scriptName.startsWith('-') ||
          scriptName.includes('<') ||
          scriptName.includes('*')
        ) {
          continue;
        }
        if (!Object.prototype.hasOwnProperty.call(scriptsMap, scriptName)) {
          violations.push({
            rule: 'ai-spec-integrity',
            file: 'AGENTS.md',
            line: lineNum,
            message: `Referenced command \`pnpm ${scriptName}\` in AGENTS.md is not defined in package.json scripts.`,
          });
        }
      }
    }

    if (inFencedCodeBlock) {
      const pnpmMatches = line.matchAll(/\bpnpm\s+(?:run\s+)?([a-zA-Z0-9:_-]+)/g);
      for (const pnpmMatch of pnpmMatches) {
        const scriptName = pnpmMatch[1];
        if (!scriptName || PNPM_BUILTINS.has(scriptName)) {
          continue;
        }
        if (
          scriptName.startsWith('-') ||
          scriptName.includes('<') ||
          scriptName.includes('*')
        ) {
          continue;
        }
        if (!Object.prototype.hasOwnProperty.call(scriptsMap, scriptName)) {
          violations.push({
            rule: 'ai-spec-integrity',
            file: 'AGENTS.md',
            line: lineNum,
            message: `Referenced command \`pnpm ${scriptName}\` in AGENTS.md is not defined in package.json scripts.`,
          });
        }
      }
    }
  }

  return checkedCount;
}

export function checkAiConventions(
  rootDir: string,
  options?: ConventionCheckOptions,
): ConventionCheckResult {
  const absRoot = path.resolve(rootDir);
  const violations: ConventionViolation[] = [];

  const webFiles = collectSourceFiles(absRoot, 'web/src');
  const serverFiles = collectSourceFiles(absRoot, 'server', ['.ts', '.tsx', '.sql']);
  const sharedFiles = collectSourceFiles(absRoot, 'shared');

  const allSourceFiles = Array.from(
    new Set([...webFiles, ...serverFiles, ...sharedFiles]),
  ).sort();

  for (const relPath of allSourceFiles) {
    const fullPath = path.join(absRoot, relPath);
    const content = fs.readFileSync(fullPath, 'utf8');
    if (relPath.startsWith('server/')) {
      const lineCount =
        content.split(/\r\n|\r|\n/).length - Number(/[\r\n]$/.test(content));
      if (lineCount >= 1000) {
        violations.push({
          rule: 'server-file-line-count',
          file: relPath,
          message: `Server source has ${lineCount} lines. Keep it under 1000 by separating responsibilities.`,
        });
      }
    }
    if (relPath.endsWith('.sql')) continue;
    const scriptKind = relPath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
    const sourceFile = ts.createSourceFile(
      fullPath,
      content,
      ts.ScriptTarget.Latest,
      true,
      scriptKind,
    );

    const isWeb = relPath.startsWith('web/src/');
    const isWebPage = relPath.startsWith('web/src/pages/');
    const isWebPageOrComponent = isWebPage || relPath.startsWith('web/src/components/');
    const isServerRoute = relPath.startsWith('server/routes/');
    const sourceLayer = getLayer(relPath);

    function checkModuleSpecifier(specifier: string, node: ts.Node): void {
      const line = getLineNumber(sourceFile, node.getStart(sourceFile));

      if (
        isWeb &&
        (specifier === 'lucide-react' || specifier.startsWith('lucide-react/'))
      ) {
        violations.push({
          rule: 'no-lucide-icons',
          file: relPath,
          line,
          message: `Forbidden icon library '${specifier}'. Use '@tabler/icons-react' instead.`,
        });
      }

      if (sourceLayer) {
        const targetLayer = resolveImportTargetLayer(absRoot, relPath, specifier);
        if (
          targetLayer &&
          ((sourceLayer === 'web' && targetLayer === 'server') ||
            (sourceLayer === 'server' && targetLayer === 'web') ||
            (sourceLayer === 'shared' &&
              (targetLayer === 'web' || targetLayer === 'server')))
        ) {
          violations.push({
            rule: 'no-cross-layer-imports',
            file: relPath,
            line,
            message: `Cross-layer import '${specifier}' from '${sourceLayer}/' into '${targetLayer}/' is forbidden.`,
          });
        }
      }
    }

    function checkStringText(text: string, node: ts.Node): void {
      const line = getLineNumber(sourceFile, node.getStart(sourceFile));

      if (isWeb) {
        const paletteMatch = RAW_TAILWIND_PALETTE_RE.exec(text);
        if (paletteMatch) {
          violations.push({
            rule: 'no-raw-tailwind-palette',
            file: relPath,
            line,
            message: `Raw Tailwind color class '${paletteMatch[0]}' is forbidden. Use semantic design tokens instead.`,
          });
        }
      }

      if (isWebPageOrComponent && !HARDCODED_COLOR_ALLOWLIST.has(relPath)) {
        const hexMatch = HARDCODED_HEX_COLOR_RE.exec(text);
        if (hexMatch) {
          violations.push({
            rule: 'no-hardcoded-colors',
            file: relPath,
            line,
            message: `Hardcoded hex color '${hexMatch[0]}' is forbidden outside theme/chart allowlist. Use semantic CSS variables or token classes.`,
          });
        } else {
          const fnMatch = HARDCODED_FN_COLOR_RE.exec(text);
          if (fnMatch) {
            violations.push({
              rule: 'no-hardcoded-colors',
              file: relPath,
              line,
              message: `Hardcoded color function '${fnMatch[0]}' is forbidden outside theme/chart allowlist. Use semantic CSS variables or token classes.`,
            });
          }
        }
      }
    }

    function visit(node: ts.Node): void {
      if (
        node.kind === ts.SyntaxKind.AnyKeyword &&
        !NO_EXPLICIT_ANY_ALLOWLIST.has(relPath)
      ) {
        violations.push({
          rule: 'no-explicit-any',
          file: relPath,
          line: getLineNumber(sourceFile, node.getStart(sourceFile)),
          message: `Explicit 'any' type is forbidden. Use 'unknown', generics, or shared Zod types.`,
        });
      }

      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
        checkModuleSpecifier(node.moduleSpecifier.text, node.moduleSpecifier);
      } else if (
        ts.isExportDeclaration(node) &&
        node.moduleSpecifier &&
        ts.isStringLiteral(node.moduleSpecifier)
      ) {
        checkModuleSpecifier(node.moduleSpecifier.text, node.moduleSpecifier);
      } else if (
        ts.isImportEqualsDeclaration(node) &&
        ts.isExternalModuleReference(node.moduleReference) &&
        ts.isStringLiteral(node.moduleReference.expression)
      ) {
        checkModuleSpecifier(
          node.moduleReference.expression.text,
          node.moduleReference.expression,
        );
      }

      if (
        ts.isStringLiteral(node) ||
        ts.isNoSubstitutionTemplateLiteral(node) ||
        ts.isTemplateHead(node) ||
        ts.isTemplateMiddle(node) ||
        ts.isTemplateTail(node)
      ) {
        checkStringText(node.text, node);
      }

      if (ts.isCallExpression(node)) {
        const line = getLineNumber(sourceFile, node.getStart(sourceFile));

        if (
          node.expression.kind === ts.SyntaxKind.ImportKeyword &&
          node.arguments[0] &&
          (ts.isStringLiteral(node.arguments[0]) ||
            ts.isNoSubstitutionTemplateLiteral(node.arguments[0]))
        ) {
          checkModuleSpecifier(node.arguments[0].text, node.arguments[0]);
        }

        if (isWeb) {
          if (ts.isIdentifier(node.expression)) {
            const name = node.expression.text;
            if (name === 'fetch' && !RAW_FETCH_ALLOWLIST.has(relPath)) {
              violations.push({
                rule: 'no-raw-fetch',
                file: relPath,
                line,
                message: `Direct 'fetch()' call is forbidden outside web/src/lib/http.ts. Use the shared 'http' client.`,
              });
            }
            if (BROWSER_DIALOG_NAMES.has(name)) {
              violations.push({
                rule: 'no-browser-dialogs',
                file: relPath,
                line,
                message: `Native browser dialog '${name}()' is forbidden. Use 'ConfirmDialog', 'Popconfirm', or 'useToast()'.`,
              });
            }
          } else if (ts.isPropertyAccessExpression(node.expression)) {
            const propName = node.expression.name.text;
            const receiver = node.expression.expression;

            if (ts.isIdentifier(receiver) && GLOBAL_RECEIVERS.has(receiver.text)) {
              if (propName === 'fetch' && !RAW_FETCH_ALLOWLIST.has(relPath)) {
                violations.push({
                  rule: 'no-raw-fetch',
                  file: relPath,
                  line,
                  message: `Direct '${receiver.text}.fetch()' call is forbidden outside web/src/lib/http.ts. Use the shared 'http' client.`,
                });
              }
              if (BROWSER_DIALOG_NAMES.has(propName)) {
                violations.push({
                  rule: 'no-browser-dialogs',
                  file: relPath,
                  line,
                  message: `Native browser dialog '${receiver.text}.${propName}()' is forbidden. Use 'ConfirmDialog', 'Popconfirm', or 'useToast()'.`,
                });
              }
            }

            if (
              ts.isIdentifier(receiver) &&
              receiver.text === 'console' &&
              DISALLOWED_CONSOLE_METHODS.has(propName)
            ) {
              violations.push({
                rule: 'no-console-in-web',
                file: relPath,
                line,
                message: `'console.${propName}()' is forbidden in web/src/.`,
              });
            } else if (
              ts.isPropertyAccessExpression(receiver) &&
              ts.isIdentifier(receiver.expression) &&
              GLOBAL_RECEIVERS.has(receiver.expression.text) &&
              receiver.name.text === 'console' &&
              DISALLOWED_CONSOLE_METHODS.has(propName)
            ) {
              violations.push({
                rule: 'no-console-in-web',
                file: relPath,
                line,
                message: `'${receiver.expression.text}.console.${propName}()' is forbidden in web/src/.`,
              });
            }
          }
        }

        if (
          isServerRoute &&
          !RESPONSE_ENVELOPE_ALLOWLIST.has(relPath) &&
          ts.isPropertyAccessExpression(node.expression) &&
          node.expression.name.text === 'json' &&
          ts.isIdentifier(node.expression.expression)
        ) {
          violations.push({
            rule: 'server-response-envelope',
            file: relPath,
            line,
            message: `Direct '${node.expression.expression.text}.json()' is forbidden in server/routes/. Use ok/created/paginated/fail from '@server/lib/response'.`,
          });
        }
      }

      if (
        isWebPage &&
        (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
        ts.isIdentifier(node.tagName)
      ) {
        const tag = node.tagName.text;
        const line = getLineNumber(sourceFile, node.getStart(sourceFile));
        if (RAW_HTML_TABLE_TAGS.has(tag)) {
          violations.push({
            rule: 'no-raw-html-table-in-pages',
            file: relPath,
            line,
            message: `Raw HTML element '<${tag}>' is forbidden in web/src/pages/. Use 'DataTable' or '@/components/ui/table'.`,
          });
        }
        if (RAW_FORM_CONTROL_TAGS.has(tag)) {
          violations.push({
            rule: 'no-raw-form-controls-in-pages',
            file: relPath,
            line,
            message: `Raw HTML form control '<${tag}>' is forbidden in web/src/pages/. Use '@/components/ui/${tag}' or 'CrudSearchSelect'.`,
          });
        }
        if (tag === 'input' || tag === 'Input') {
          const inputType = getJsxStringAttribute(node.attributes, 'type');
          if (inputType && DISALLOWED_DATE_INPUT_TYPES.has(inputType)) {
            violations.push({
              rule: 'no-native-date-inputs-in-pages',
              file: relPath,
              line,
              message: `Native date/time input '<${tag} type="${inputType}">' is forbidden in web/src/pages/. Use 'DateTimeRangePicker' from '@/components/kit'.`,
            });
          }
        }
      }

      ts.forEachChild(node, visit);
    }

    visit(sourceFile);
  }

  const localeChecked = checkLocaleParity(absRoot, violations);
  const specChecked = options?.skipSpecIntegrity
    ? 0
    : checkSpecIntegrity(absRoot, violations);

  return {
    ok: violations.length === 0,
    violations,
    checkedFiles: allSourceFiles.length + localeChecked + specChecked,
  };
}

const isMainModule =
  Boolean(process.argv[1]) &&
  pathToFileURL(path.resolve(process.argv[1] ?? '')).href === import.meta.url;

if (isMainModule) {
  const rootArg = process.argv[2] ?? process.cwd();
  const result = checkAiConventions(rootArg);
  if (result.ok) {
    process.stdout.write(
      `AI conventions check passed (${result.checkedFiles} files checked, 0 violations).\n`,
    );
    process.exit(0);
  }

  for (const v of result.violations) {
    const loc = v.line !== undefined ? `${v.file}:${v.line}` : v.file;
    process.stderr.write(`[${v.rule}] ${loc} - ${v.message}\n`);
  }
  process.stderr.write(
    `AI conventions check failed: ${result.violations.length} violation(s) across ${result.checkedFiles} checked files.\n`,
  );
  process.exit(1);
}
