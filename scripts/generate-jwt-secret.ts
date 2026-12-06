import { randomBytes, randomUUID } from 'node:crypto';
import { lstat, open, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs, parseEnv } from 'node:util';

export async function generateJwtSecret(file: string, rotate = false): Promise<void> {
  const path = resolve(file);
  const lockPath = `${path}.keygen.lock`;
  const lock = await open(lockPath, 'wx');
  try {
    await writeSecret(path, rotate);
  } finally {
    await lock.close();
    await rm(lockPath, { force: true });
  }
}

async function writeSecret(path: string, rotate: boolean): Promise<void> {
  let source = '';
  try {
    if (!(await lstat(path)).isFile())
      throw new Error('The environment file must be a regular file.');
    source = await readFile(path, 'utf8');
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT'))
      throw error;
  }

  const value = parseEnv(source).JWT_SECRET;
  if (value?.trim() && !rotate)
    throw new Error(
      'JWT_SECRET already exists. Use --rotate to replace it and invalidate existing tokens.',
    );

  const assignment = /^[\t ]*(?:export[\t ]+)?JWT_SECRET[\t ]*=[^\r\n]*$/gm;
  const matches = [...source.matchAll(assignment)];
  if (matches.length > 1 || value?.includes('\n') || value?.includes('\r')) {
    throw new Error(
      'Resolve duplicate or multiline JWT_SECRET assignments before generating a key.',
    );
  }

  const secret = randomBytes(32).toString('hex');
  const key = `JWT_SECRET=${secret}`;
  const newline = source.includes('\r\n') ? '\r\n' : '\n';
  const next =
    value !== undefined && matches.length
      ? source.replace(assignment, key)
      : `${source}${source && !source.endsWith('\n') ? newline : ''}${key}${newline}`;
  if (parseEnv(next).JWT_SECRET !== secret)
    throw new Error('Could not safely update JWT_SECRET in this file.');
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, next, { mode: 0o600, flag: 'wx' });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values } = parseArgs({
      options: {
        file: { type: 'string', default: '.env' },
        rotate: { type: 'boolean' },
      },
    });
    await generateJwtSecret(values.file, values.rotate);
    console.log(`JWT_SECRET written to ${values.file}.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
