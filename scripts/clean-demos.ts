import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const DEMO_DIRECTORIES = ['web/src/pages/demos'] as const;

export const DEMO_MARKER_FILES = [
  'shared/dashboard.ts',
  'shared/auth.ts',
  'web/src/App.tsx',
  'web/src/lib/navigation.ts',
  'web/src/components/shell/TopBar.tsx',
  'web/src/components/shell/GlobalSearchDialog.tsx',
  'web/src/i18n/locales/en.ts',
  'web/src/i18n/locales/zh-CN.ts',
  'server/store/seeds/menus.ts',
  'server/store/seeds/roles.ts',
  'docs/COMPONENT_KIT.md',
] as const;

export interface StripDemoMarkersResult {
  content: string;
  removals: number;
  replacements: number;
}

export interface AppearanceOverrides {
  theme?: 'light' | 'dark' | 'system';
  palette?:
    | 'default'
    | 'cobalt'
    | 'sky'
    | 'lavender'
    | 'mint'
    | 'crimson'
    | 'indigo'
    | 'emerald'
    | 'ocean'
    | 'rose'
    | 'amber'
    | 'slate';
  radius?: '0' | '0.25' | '0.5' | '0.75' | '1';
  fontSize?: number;
  darkSidebar?: boolean;
  darkHeader?: boolean;
  lockPreferences?: boolean;
  lockTheme?: boolean;
}

export interface CleanDemosOptions {
  rootDir?: string;
  dryRun?: boolean;
  brand?: string;
  appearance?: AppearanceOverrides;
  keepData?: boolean;
  format?: boolean;
}

export interface CleanDemosResult {
  dryRun: boolean;
  removedDirs: string[];
  removedFiles: string[];
  updatedFiles: string[];
  brandUpdatedFiles: string[];
  appearanceUpdatedFiles: string[];
  totalRemovals: number;
  totalReplacements: number;
  alreadyClean: boolean;
}

const VALID_THEMES = new Set(['light', 'dark', 'system']);
const VALID_PALETTES = new Set([
  'default',
  'cobalt',
  'sky',
  'lavender',
  'mint',
  'crimson',
  'indigo',
  'emerald',
  'ocean',
  'rose',
  'amber',
  'slate',
]);
const VALID_RADII = new Set(['0', '0.25', '0.5', '0.75', '1']);

const REMOVE_START_RE =
  /^\s*(?:\/\/\s*<demos-only>|\{\/\*\s*<demos-only>\s*\*\/\}|<!--\s*<demos-only>\s*-->)\s*$/;
const REMOVE_END_RE =
  /^\s*(?:\/\/\s*<\/demos-only>|\{\/\*\s*<\/demos-only>\s*\*\/\}|<!--\s*<\/demos-only>\s*-->)\s*$/;
const REPLACE_START_RE =
  /^\s*(?:\/\/\s*<demos-only:replace\s+with="([^"]*)">|<!--\s*<demos-only:replace\s+with="([^"]*)">\s*-->)\s*$/;
const REPLACE_END_RE =
  /^\s*(?:\/\/\s*<\/demos-only:replace>|<!--\s*<\/demos-only:replace>\s*-->)\s*$/;

export function stripDemoMarkers(
  input: string,
  filePath = '<memory>',
): StripDemoMarkersResult {
  const newline = input.includes('\r\n') ? '\r\n' : '\n';
  const lines = input.split(/\r?\n/);
  const output: string[] = [];

  let mode: 'none' | 'remove' | 'replace' = 'none';
  let openLine = 0;
  let removals = 0;
  let replacements = 0;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    const lineNumber = index + 1;

    if (mode === 'none') {
      if (REMOVE_START_RE.test(line)) {
        mode = 'remove';
        openLine = lineNumber;
        removals += 1;
        continue;
      }

      const replaceMatch = REPLACE_START_RE.exec(line);
      if (replaceMatch) {
        const replacementLine = replaceMatch[1] ?? replaceMatch[2] ?? '';
        mode = 'replace';
        openLine = lineNumber;
        replacements += 1;
        output.push(replacementLine);
        continue;
      }

      if (REMOVE_END_RE.test(line) || REPLACE_END_RE.test(line)) {
        throw new Error(
          `Unexpected closing demos-only marker in ${filePath}:${lineNumber}`,
        );
      }

      output.push(line);
      continue;
    }

    if (mode === 'remove') {
      if (REMOVE_END_RE.test(line)) {
        mode = 'none';
        continue;
      }
      if (REMOVE_START_RE.test(line) || REPLACE_START_RE.test(line)) {
        throw new Error(
          `Nested demos-only marker in ${filePath}:${lineNumber} (opened at line ${openLine})`,
        );
      }
      continue;
    }

    if (REPLACE_END_RE.test(line)) {
      mode = 'none';
      continue;
    }
    if (REMOVE_START_RE.test(line) || REPLACE_START_RE.test(line)) {
      throw new Error(
        `Nested demos-only marker in ${filePath}:${lineNumber} (opened at line ${openLine})`,
      );
    }
  }

  if (mode !== 'none') {
    throw new Error(
      `Unclosed demos-only marker in ${filePath} (opened at line ${openLine})`,
    );
  }

  return {
    content: output.join(newline),
    removals,
    replacements,
  };
}

function escapeSingleQuotedTs(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function applyBrandName(rootDir: string, brand: string, dryRun: boolean): string[] {
  const trimmed = brand.trim();
  if (!trimmed) {
    throw new Error('--brand value must not be empty.');
  }

  const updated: string[] = [];
  const escapedTs = escapeSingleQuotedTs(trimmed);
  const escapedHtml = escapeHtml(trimmed);

  const localeFiles = [
    'web/src/i18n/locales/en.ts',
    'web/src/i18n/locales/zh-CN.ts',
  ] as const;

  for (const relPath of localeFiles) {
    const absPath = path.join(rootDir, relPath);
    if (!fs.existsSync(absPath)) continue;
    const current = fs.readFileSync(absPath, 'utf8');
    const next = current.replace(/('brand\.name':\s*')([^']*)(')/, `$1${escapedTs}$3`);
    if (next !== current) {
      if (!dryRun) {
        fs.writeFileSync(absPath, next, 'utf8');
      }
      updated.push(relPath);
    }
  }

  const htmlRel = 'web/index.html';
  const htmlAbs = path.join(rootDir, htmlRel);
  if (fs.existsSync(htmlAbs)) {
    const current = fs.readFileSync(htmlAbs, 'utf8');
    const next = current.replace(
      /<title>[^<]*<\/title>/,
      `<title>${escapedHtml}</title>`,
    );
    if (next !== current) {
      if (!dryRun) {
        fs.writeFileSync(htmlAbs, next, 'utf8');
      }
      updated.push(htmlRel);
    }
  }

  const openApiRel = 'server/lib/openapi.ts';
  const openApiAbs = path.join(rootDir, openApiRel);
  if (fs.existsSync(openApiAbs)) {
    const current = fs.readFileSync(openApiAbs, 'utf8');
    const next = current.replace(
      /(info:\s*\{\s*title:\s*')([^']*)(')/,
      `$1${escapedTs} API$3`,
    );
    if (next !== current) {
      if (!dryRun) {
        fs.writeFileSync(openApiAbs, next, 'utf8');
      }
      updated.push(openApiRel);
    }
  }

  return updated;
}

function applyAppearanceOverrides(
  rootDir: string,
  appearance: AppearanceOverrides,
  dryRun: boolean,
): string[] {
  const relPath = 'web/src/lib/appPreferences.ts';
  const absPath = path.join(rootDir, relPath);
  if (!fs.existsSync(absPath)) return [];

  if (appearance.theme !== undefined && !VALID_THEMES.has(appearance.theme)) {
    throw new Error(
      `Invalid --theme "${appearance.theme}". Use light | dark | system.`,
    );
  }
  if (appearance.palette !== undefined && !VALID_PALETTES.has(appearance.palette)) {
    throw new Error(
      `Invalid --palette "${appearance.palette}". Use one of: ${Array.from(VALID_PALETTES).join(', ')}.`,
    );
  }
  if (appearance.radius !== undefined && !VALID_RADII.has(appearance.radius)) {
    throw new Error(
      `Invalid --radius "${appearance.radius}". Use 0 | 0.25 | 0.5 | 0.75 | 1.`,
    );
  }
  if (
    appearance.fontSize !== undefined &&
    (!Number.isInteger(appearance.fontSize) ||
      appearance.fontSize < 12 ||
      appearance.fontSize > 20)
  ) {
    throw new Error(
      `Invalid --font-size "${appearance.fontSize}". Use an integer 12..20.`,
    );
  }

  const current = fs.readFileSync(absPath, 'utf8');
  let next = current;

  const replaceProp = (key: string, literalValue: string) => {
    const pattern = new RegExp(`(^\\s*${key}:\\s*)([^,\\n]+)(,)`, 'm');
    next = next.replace(pattern, `$1${literalValue}$3`);
  };

  if (appearance.lockPreferences !== undefined) {
    replaceProp('enablePreferencesDrawer', String(!appearance.lockPreferences));
  }
  if (appearance.lockTheme !== undefined) {
    replaceProp('allowThemeToggle', String(!appearance.lockTheme));
  }
  if (appearance.theme !== undefined) {
    replaceProp('theme', `'${appearance.theme}'`);
  }
  if (appearance.palette !== undefined) {
    replaceProp('palette', `'${appearance.palette}'`);
  }
  if (appearance.radius !== undefined) {
    replaceProp('radius', `'${appearance.radius}'`);
  }
  if (appearance.fontSize !== undefined) {
    replaceProp('fontSize', String(appearance.fontSize));
  }
  if (appearance.darkSidebar !== undefined) {
    replaceProp('darkSidebar', String(appearance.darkSidebar));
  }
  if (appearance.darkHeader !== undefined) {
    replaceProp('darkHeader', String(appearance.darkHeader));
  }

  if (next === current) return [];

  if (!dryRun) {
    fs.writeFileSync(absPath, next, 'utf8');
  }
  return [relPath];
}

function formatUpdatedFiles(rootDir: string, relPaths: readonly string[]): void {
  if (relPaths.length === 0) return;

  const prettierBin = path.join(
    rootDir,
    'node_modules',
    '.bin',
    process.platform === 'win32' ? 'prettier.cmd' : 'prettier',
  );
  if (!fs.existsSync(prettierBin)) return;

  execFileSync(prettierBin, ['--write', ...relPaths], {
    cwd: rootDir,
    stdio: 'pipe',
  });
}

export function cleanDemos(options: CleanDemosOptions = {}): CleanDemosResult {
  const rootDir = path.resolve(options.rootDir ?? process.cwd());
  const dryRun = options.dryRun ?? false;
  const keepData = options.keepData ?? false;
  const shouldFormat = options.format ?? !dryRun;

  const removedDirs: string[] = [];
  const removedFiles: string[] = [];
  const updatedFiles: string[] = [];
  let totalRemovals = 0;
  let totalReplacements = 0;

  for (const relDir of DEMO_DIRECTORIES) {
    const absDir = path.join(rootDir, relDir);
    if (!fs.existsSync(absDir)) continue;
    if (!dryRun) {
      fs.rmSync(absDir, { recursive: true, force: true });
    }
    removedDirs.push(relDir);
  }

  for (const relPath of DEMO_MARKER_FILES) {
    const absPath = path.join(rootDir, relPath);
    if (!fs.existsSync(absPath)) continue;

    const current = fs.readFileSync(absPath, 'utf8');
    const stripped = stripDemoMarkers(current, relPath);

    if (stripped.content !== current) {
      if (!dryRun) {
        fs.writeFileSync(absPath, stripped.content, 'utf8');
      }
      updatedFiles.push(relPath);
      totalRemovals += stripped.removals;
      totalReplacements += stripped.replacements;
    }
  }

  if (!keepData) {
    const localStoreRel = 'data/store.json';
    const localStoreAbs = path.join(rootDir, localStoreRel);
    if (fs.existsSync(localStoreAbs)) {
      if (!dryRun) {
        fs.rmSync(localStoreAbs, { force: true });
      }
      removedFiles.push(localStoreRel);
    }
  }

  const brandUpdatedFiles = options.brand
    ? applyBrandName(rootDir, options.brand, dryRun)
    : [];

  const appearanceUpdatedFiles =
    options.appearance && Object.keys(options.appearance).length > 0
      ? applyAppearanceOverrides(rootDir, options.appearance, dryRun)
      : [];

  const allModifiedFiles = Array.from(
    new Set([...updatedFiles, ...brandUpdatedFiles, ...appearanceUpdatedFiles]),
  );

  if (!dryRun && shouldFormat && allModifiedFiles.length > 0) {
    formatUpdatedFiles(rootDir, allModifiedFiles);
  }

  const alreadyClean =
    removedDirs.length === 0 &&
    removedFiles.length === 0 &&
    updatedFiles.length === 0 &&
    brandUpdatedFiles.length === 0 &&
    appearanceUpdatedFiles.length === 0;

  return {
    dryRun,
    removedDirs,
    removedFiles,
    updatedFiles,
    brandUpdatedFiles,
    appearanceUpdatedFiles,
    totalRemovals,
    totalReplacements,
    alreadyClean,
  };
}

interface ParsedCliArgs {
  dryRun: boolean;
  keepData: boolean;
  format: boolean;
  brand?: string;
  appearance: AppearanceOverrides;
  help: boolean;
}

function readFlagValue(argv: readonly string[], index: number, flag: string): string {
  const next = argv[index + 1];
  if (!next || next.startsWith('-')) {
    throw new Error(`Missing value for ${flag}`);
  }
  return next;
}

function parseCliArgs(argv: readonly string[]): ParsedCliArgs {
  let dryRun = false;
  let keepData = false;
  let format = true;
  let brand: string | undefined;
  const appearance: AppearanceOverrides = {};
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? '';
    if (arg === '--dry-run') {
      dryRun = true;
    } else if (arg === '--keep-data') {
      keepData = true;
    } else if (arg === '--no-format') {
      format = false;
    } else if (arg === '-h' || arg === '--help') {
      help = true;
    } else if (arg === '--brand') {
      brand = readFlagValue(argv, i, '--brand');
      i += 1;
    } else if (arg.startsWith('--brand=')) {
      brand = arg.slice('--brand='.length);
    } else if (arg === '--theme') {
      appearance.theme = readFlagValue(
        argv,
        i,
        '--theme',
      ) as AppearanceOverrides['theme'];
      i += 1;
    } else if (arg.startsWith('--theme=')) {
      appearance.theme = arg.slice('--theme='.length) as AppearanceOverrides['theme'];
    } else if (arg === '--palette') {
      appearance.palette = readFlagValue(
        argv,
        i,
        '--palette',
      ) as AppearanceOverrides['palette'];
      i += 1;
    } else if (arg.startsWith('--palette=')) {
      appearance.palette = arg.slice(
        '--palette='.length,
      ) as AppearanceOverrides['palette'];
    } else if (arg === '--radius') {
      appearance.radius = readFlagValue(
        argv,
        i,
        '--radius',
      ) as AppearanceOverrides['radius'];
      i += 1;
    } else if (arg.startsWith('--radius=')) {
      appearance.radius = arg.slice(
        '--radius='.length,
      ) as AppearanceOverrides['radius'];
    } else if (arg === '--font-size') {
      appearance.fontSize = Number(readFlagValue(argv, i, '--font-size'));
      i += 1;
    } else if (arg.startsWith('--font-size=')) {
      appearance.fontSize = Number(arg.slice('--font-size='.length));
    } else if (arg === '--dark-sidebar') {
      appearance.darkSidebar = true;
    } else if (arg === '--dark-header') {
      appearance.darkHeader = true;
    } else if (arg === '--lock-preferences') {
      appearance.lockPreferences = true;
    } else if (arg === '--lock-theme') {
      appearance.lockPreferences = true;
      appearance.lockTheme = true;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  return { dryRun, keepData, format, brand, appearance, help };
}

function printUsage(): void {
  console.log(`Usage: pnpm clean:demos [options]

Remove all built-in demo/showcase pages and navigation entries to convert this
repository into a clean minimal starter while keeping all reusable kit/ui
components, system management modules, Casbin RBAC, and AGENTS.md intact.

Options:
  --dry-run               Preview all changes without modifying files
  --brand "<Name>"        Update app brand name in locales, index.html, and OpenAPI
  --theme <mode>          Set default theme mode: light | dark | system
  --palette <id>          Set default palette: default | cobalt | sky | lavender | mint |
                          crimson | indigo | emerald | ocean | rose | amber | slate
  --radius <rem>          Set default border radius: 0 | 0.25 | 0.5 | 0.75 | 1
  --font-size <px>        Set default base font size (12..20)
  --dark-sidebar          Enable dark sidebar in light mode by default
  --dark-header           Enable dark top header in light mode by default
  --lock-preferences      Lock appearance in web/src/lib/appPreferences.ts and hide drawer
  --lock-theme            Lock both Preferences drawer and Light/Dark switcher
  --keep-data             Keep local data/store.json instead of resetting it
  --no-format             Skip running Prettier on modified files
  -h, --help              Show this help message`);
}

function runCli(): void {
  const args = parseCliArgs(process.argv.slice(2));
  if (args.help) {
    printUsage();
    return;
  }

  const result = cleanDemos({
    rootDir: process.cwd(),
    dryRun: args.dryRun,
    keepData: args.keepData,
    format: args.format,
    brand: args.brand,
    appearance: args.appearance,
  });

  const prefix = result.dryRun ? '[clean:demos dry-run]' : '[clean:demos]';

  if (result.alreadyClean) {
    console.log(
      `${prefix} Repository is already clean (no demo pages or markers found).`,
    );
    return;
  }

  console.log(`${prefix} Converted template to minimal starter:`);
  for (const dir of result.removedDirs) {
    console.log(`  - remove dir:  ${dir}/`);
  }
  for (const file of result.removedFiles) {
    console.log(`  - remove file: ${file}`);
  }
  for (const file of result.updatedFiles) {
    console.log(`  - cleaned:     ${file}`);
  }
  for (const file of result.brandUpdatedFiles) {
    console.log(`  - rebranded:   ${file}`);
  }
  for (const file of result.appearanceUpdatedFiles) {
    console.log(`  - appearance:  ${file}`);
  }

  if (result.dryRun) {
    console.log('\nDry run complete. Re-run without --dry-run to apply changes.');
    return;
  }

  console.log(
    '\nDone! Kept all @/components/kit, @/components/ui, dashboard, system management, Casbin RBAC, and AGENTS.md.',
  );
  console.log('Next steps:');
  console.log('  1. Run `pnpm check && pnpm build` to verify your clean workspace.');
  console.log(
    '  2. If using PostgreSQL with previously seeded demo menus, reset the DB or remove "Demos & Kit" in System -> Menus.',
  );
}

const isMainModule =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMainModule) {
  try {
    runCli();
  } catch (error) {
    console.error(
      `[clean:demos] Error: ${error instanceof Error ? error.message : String(error)}`,
    );
    process.exit(1);
  }
}
