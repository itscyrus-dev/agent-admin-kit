import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { app } from '@server/app';
import { validateServerConfig } from '@server/config';
import type { openApiDocument } from '@server/lib/openapi';

const prefix = '/api/v1';
const jsonHeaders = { 'Content-Type': 'application/json' };
const updatedPassword = 'test-new-account-password';
const originalEnv = process.env;

before(() => {
  process.env = {
    ...originalEnv,
    NODE_ENV: 'test',
    DEMO_MODE: '1',
    DISABLE_FILE_PERSIST: '1',
    JWT_SECRET: randomBytes(32).toString('hex'),
  };
  delete process.env.DATABASE_URL;
});

after(() => {
  process.env = originalEnv;
});

async function request(path: string, method = 'GET', payload?: object, token?: string) {
  return app.request(prefix + path, {
    method,
    headers: {
      ...(payload ? jsonHeaders : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: payload ? JSON.stringify(payload) : undefined,
  });
}

async function login(username: string, password = '123456') {
  const response = await request('/auth/login', 'POST', { username, password });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  const { data } = await response.json();
  assert.equal(data.expiresIn, 900);
  return data as { accessToken: string; refreshToken: string };
}

test('production requires explicit signing and storage configuration', () => {
  const saved = process.env;
  try {
    process.env = { NODE_ENV: 'production' };
    assert.throws(validateServerConfig, /JWT_SECRET/);
    process.env.JWT_SECRET = randomBytes(32).toString('hex');
    assert.throws(validateServerConfig, /DATABASE_URL/);
    process.env.DATABASE_URL = 'postgresql://postgres:postgres@localhost/admin';
    assert.throws(validateServerConfig, /default PostgreSQL password/);
    process.env.DATABASE_URL = 'postgresql://localhost/admin';
    process.env.DEMO_MODE = '1';
    assert.throws(validateServerConfig, /DEMO_MODE/);
    process.env.DEMO_MODE = '0';
    process.env.DATABASE_URL = 'postgresql://localhost/admin?password=%25example';
    validateServerConfig();
  } finally {
    process.env = saved;
  }
});

test('documents all mounted operations and resolves schema references', async () => {
  const response = await request('/openapi.json');
  assert.equal(response.status, 200);
  const document: typeof openApiDocument = await response.json();
  assert.equal(document.openapi, '3.1.0');
  const httpMethods = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
  const mounted = new Set(
    app.routes
      .filter(
        ({ method, path }) =>
          httpMethods.has(method) &&
          path.startsWith(prefix) &&
          !path.endsWith('/openapi.json'),
      )
      .map(
        ({ method, path }) =>
          `${method} ${path.slice(prefix.length).replace(/:(\w+)/g, '{$1}')}`,
      ),
  );
  const documented = new Set(
    Object.entries(document.paths).flatMap(([path, methods]) =>
      Object.keys(methods).map((method) => `${method.toUpperCase()} ${path}`),
    ),
  );
  assert.deepEqual(documented, mounted);

  for (const match of JSON.stringify(document).matchAll(/"\$ref":"#\/([^"]+)"/g)) {
    let target: unknown = document;
    for (const key of (match[1] ?? '').split('/')) {
      assert.ok(target && typeof target === 'object' && key in target, match[0]);
      target = (target as Record<string, unknown>)[key];
    }
  }
});

test('applies user and policy authorization and requires a password for new users', async () => {
  const admin = await login('admin');
  const owner = await login('super');
  const newUser = {
    username: 'audit-test',
    name: 'Audit test',
    email: 'audit-test@example.com',
    departmentId: 'dept-hq',
    roleIds: ['role-viewer'],
  };
  assert.equal(
    (await request('/system/users', 'POST', newUser, admin.accessToken)).status,
    400,
  );
  const created = await request(
    '/system/users',
    'POST',
    { ...newUser, password: updatedPassword },
    admin.accessToken,
  );
  assert.equal(created.status, 201);
  const { data } = await created.json();
  assert.equal(
    (
      await request(
        `/system/users/${data.id}`,
        'PUT',
        { name: 'Updated' },
        admin.accessToken,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await request(
        `/system/users/${data.id}`,
        'PUT',
        { password: 'test-replacement-password' },
        admin.accessToken,
      )
    ).status,
    403,
  );
  const member = await login(newUser.username, updatedPassword);
  assert.equal(
    (await request('/system/roles', 'GET', undefined, member.accessToken)).status,
    403,
  );
  assert.equal(
    (
      await request(
        '/system/roles',
        'POST',
        {
          code: 'auditor-test',
          name: 'Auditor',
          permissions: ['system:user:read'],
        },
        owner.accessToken,
      )
    ).status,
    201,
  );
  assert.equal(
    (
      await request(
        '/system/roles',
        'POST',
        {
          code: 'typo-test',
          name: 'Invalid policy',
          permissions: ['unknown:permission'],
        },
        owner.accessToken,
      )
    ).status,
    400,
  );
});

test('revokes both access and refresh tokens at logout', async () => {
  const { accessToken, refreshToken } = await login('viewer');
  assert.equal((await request('/auth/me', 'GET', undefined, accessToken)).status, 200);
  assert.equal((await request('/auth/refresh', 'POST', { refreshToken })).status, 200);
  assert.equal((await request('/auth/logout', 'POST', { refreshToken })).status, 200);
  assert.equal((await request('/auth/me', 'GET', undefined, accessToken)).status, 401);
  assert.equal((await request('/auth/refresh', 'POST', { refreshToken })).status, 401);
});

test('limits repeated sign-in requests and reports retry time', async () => {
  const now = Date.now;
  Date.now = () => Math.floor(now() / 60_000) * 60_000 + 1000;
  try {
    for (let i = 0; i < 10; i++) {
      assert.equal(
        (
          await request('/auth/login', 'POST', {
            username: 'rate-limit-fixture',
            password: 'test-password',
          })
        ).status,
        401,
      );
    }
    const blocked = await request('/auth/login', 'POST', {
      username: 'rate-limit-fixture',
      password: 'test-password',
    });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get('Retry-After'), '59');
  } finally {
    Date.now = now;
  }
});

test('stores file bytes and provides an authenticated attachment URL', async () => {
  const { accessToken } = await login('admin');
  const form = new FormData();
  const content = 'Text file from the API test.';
  form.set('file', new File([content], 'notes.txt', { type: 'text/plain' }));
  const uploaded = await app.request(prefix + '/uploads', {
    method: 'POST',
    body: form,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  assert.equal(uploaded.status, 201);
  const { data: file } = await uploaded.json();
  assert.equal((await app.request(file.url)).status, 401);
  const download = await app.request(file.url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  assert.equal(download.status, 200);
  assert.match(download.headers.get('Content-Disposition') ?? '', /^attachment;/);
  assert.equal(await download.text(), content);
  const oversized = await app.request(prefix + '/uploads', {
    method: 'POST',
    body: 'too large',
    headers: { 'Content-Length': '7000000' },
  });
  assert.equal(oversized.status, 413);
});
