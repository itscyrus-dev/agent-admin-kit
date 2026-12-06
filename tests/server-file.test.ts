import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { app } from '@server/app';

test('local persistence preserves corrupt files and rolls back failed writes', async () => {
  const original = process.env;
  const temporary = await mkdtemp(path.join(tmpdir(), 'agent-admin-file-'));
  const storage = path.join(temporary, 'storage');
  const storeFile = path.join(storage, 'store.json');
  process.env = {
    ...original,
    NODE_ENV: 'test',
    DEMO_MODE: '1',
    STORE_FILE: storeFile,
  };
  delete process.env.DATABASE_URL;
  delete process.env.DISABLE_FILE_PERSIST;

  try {
    await mkdir(storage);
    await writeFile(storeFile, 'incomplete JSON');
    assert.equal((await app.request('/api/v1/health')).status, 503);
    assert.equal(await readFile(storeFile, 'utf8'), 'incomplete JSON');
    await rm(storeFile);
    assert.equal((await app.request('/api/v1/health')).status, 200);

    const login = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'super', password: '123456' }),
    });
    assert.equal(login.status, 200);
    const { data } = await login.json();
    const headers = {
      Authorization: `Bearer ${data.accessToken}`,
      'Content-Type': 'application/json',
    };
    await rename(storage, path.join(temporary, 'backup'));
    await writeFile(storage, 'storage path is temporarily unavailable');
    const write = await app.request('/api/v1/system/departments', {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'Not committed', code: 'NOT_COMMITTED' }),
    });
    assert.equal(write.status, 500);

    const read = await app.request('/api/v1/system/departments', { headers });
    assert.equal(read.status, 200);
    const { data: departments }: { data: { code: string }[] } = await read.json();
    assert.ok(departments.every((department) => department.code !== 'NOT_COMMITTED'));
  } finally {
    process.env = original;
    await rm(temporary, { recursive: true, force: true });
  }
});
