import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function readDotEnv(filePath: string): Record<string, string> {
  if (!fs.existsSync(filePath)) {
    return {};
  }
  const result: Record<string, string> = {};
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eqIndex = line.indexOf('=');
    if (eqIndex <= 0) {
      continue;
    }
    const key = line.slice(0, eqIndex).trim();
    const rawValue = line.slice(eqIndex + 1).trim();
    const value = rawValue.replace(/^(['"])(.*)\1$/, '$2');
    if (key) {
      result[key] = value;
    }
  }
  return result;
}

const dotEnv = readDotEnv(path.resolve(process.cwd(), '.env'));
const webPort = process.env.WEB_PORT?.trim() || dotEnv.WEB_PORT || '8080';
const apiPort = process.env.API_PORT?.trim() || dotEnv.API_PORT || '4000';

const extraArgs = process.argv.slice(2);
const composeFileIndex = extraArgs.indexOf('-f');
const composeFileArgs =
  composeFileIndex >= 0 && extraArgs[composeFileIndex + 1]
    ? ['-f', extraArgs[composeFileIndex + 1] as string]
    : [];
const remainingArgs = extraArgs.filter(
  (_arg, idx) =>
    composeFileArgs.length === 0 ||
    (idx !== composeFileIndex && idx !== composeFileIndex + 1),
);
const isProd = composeFileArgs[1]?.includes('prod') ?? false;
const composeArgs = [
  'compose',
  ...composeFileArgs,
  'up',
  '-d',
  '--build',
  ...remainingArgs,
];

const run = spawnSync('docker', composeArgs, {
  stdio: 'inherit',
  cwd: process.cwd(),
});

if (run.error) {
  process.stderr.write(`Failed to run docker compose: ${run.error.message}\n`);
  process.exit(1);
}

if (typeof run.status === 'number' && run.status !== 0) {
  process.exit(run.status);
}

const modeLabel = isProd ? 'Docker Production (Nginx)' : 'Docker Live Preview (HMR)';

process.stdout.write(
  [
    '',
    '============================================================',
    `  Agent Admin Kit (${modeLabel}) is up!`,
    `  Frontend (Web) : http://127.0.0.1:${webPort}`,
    `  Backend  (API) : http://127.0.0.1:${apiPort}/api/v1`,
    `  Health Check   : http://127.0.0.1:${apiPort}/api/v1/health`,
    '  Demo Accounts  : super / admin / viewer (password: 123456)',
    '============================================================',
    '',
  ].join('\n'),
);
