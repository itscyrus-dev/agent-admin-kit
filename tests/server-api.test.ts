import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { BROWSER_AUTH_HEADER, BROWSER_AUTH_MODE } from '@shared/auth';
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

test('preserves tree filtering and first-value handling for department queries', async () => {
  const { accessToken } = await login('super');
  const path = '/system/departments';
  const tree = await request(
    `${path}?tree=true&tree=false&keyword=Platform&keyword=Other&status=unknown`,
    'GET',
    undefined,
    accessToken,
  );
  const flat = await request(
    `${path}?tree=%20true&keyword=Platform`,
    'GET',
    undefined,
    accessToken,
  );

  assert.equal(tree.status, 200);
  assert.equal(flat.status, 200);
  const { data: roots }: { data: { id: string; children: { id: string }[] }[] } =
    await tree.json();
  const { data: departments }: { data: { id: string }[] } = await flat.json();
  assert.deepEqual(
    roots.map(({ id, children }) => ({
      id,
      children: children.map((child) => child.id),
    })),
    [{ id: 'dept-hq', children: ['dept-eng'] }],
  );
  assert.deepEqual(
    departments.map(({ id }) => id),
    ['dept-eng'],
  );
});

test('applies user and policy authorization and requires a password for new users', async () => {
  const admin = await login('admin');
  const owner = await login('super');

  const roles = await request(
    '/system/roles?keyword=super&status=active',
    'GET',
    undefined,
    owner.accessToken,
  );
  const repeatedRoleFilters = await request(
    '/system/roles?keyword=super&keyword=viewer&status=active&status=disabled',
    'GET',
    undefined,
    owner.accessToken,
  );
  assert.equal(roles.status, 200);
  assert.equal(repeatedRoleFilters.status, 200);
  assert.deepEqual(await repeatedRoleFilters.json(), await roles.json());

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

test('requires explicit RBAC inspection permission on both policy endpoints', async () => {
  const viewer = await login('viewer');
  const admin = await login('admin');
  const owner = await login('super');
  const query = { sub: 'role:super', obj: 'system:user', act: 'read' };

  for (const token of [
    undefined,
    viewer.accessToken,
    admin.accessToken,
    owner.accessToken,
  ]) {
    const expected = token === owner.accessToken ? 200 : token ? 403 : 401;
    assert.equal(
      (await request('/rbac/policies', 'GET', undefined, token)).status,
      expected,
    );
    assert.equal(
      (await request('/rbac/enforce', 'POST', query, token)).status,
      expected,
    );
  }
});

test('sets an HttpOnly refresh cookie, accepts same-origin refresh, and revokes it at logout', async () => {
  const browserHeaders = {
    [BROWSER_AUTH_HEADER]: BROWSER_AUTH_MODE,
    'Sec-Fetch-Site': 'same-origin',
  };
  const response = await app.request(prefix + '/auth/login', {
    method: 'POST',
    headers: { ...jsonHeaders, ...browserHeaders },
    body: JSON.stringify({ username: 'viewer', password: '123456' }),
  });
  assert.equal(response.status, 200);
  const { data } = await response.json();
  assert.equal(Object.hasOwn(data, 'refreshToken'), false);
  const setCookie = response.headers.get('Set-Cookie') ?? '';
  assert.match(setCookie, /; HttpOnly\b/);
  assert.match(setCookie, /; SameSite=Strict\b/);
  assert.match(setCookie, /; Path=\/api\/v1\/auth\b/);
  assert.match(setCookie, /; Max-Age=604800\b/);
  const cookie = setCookie.split(';', 1)[0] ?? '';
  const headers = { ...browserHeaders, Cookie: cookie };
  const refresh = (site: string) =>
    app.request(prefix + '/auth/refresh', {
      method: 'POST',
      headers: { ...headers, 'Sec-Fetch-Site': site },
    });
  assert.equal((await refresh('same-site')).status, 403);
  assert.equal((await refresh('same-origin')).status, 200);

  const preflight = await app.request(prefix + '/auth/refresh', {
    method: 'OPTIONS',
    headers: {
      Origin: 'https://other.example',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': BROWSER_AUTH_HEADER,
    },
  });
  assert.ok(
    !preflight.headers
      .get('Access-Control-Allow-Headers')
      ?.toLowerCase()
      .includes(BROWSER_AUTH_HEADER.toLowerCase()),
  );
  assert.equal(
    (
      await app.request(prefix + '/auth/refresh', {
        method: 'POST',
        headers: browserHeaders,
      })
    ).status,
    401,
  );

  const logout = await app.request(prefix + '/auth/logout', {
    method: 'POST',
    headers,
  });
  assert.equal(logout.status, 200);
  assert.match(logout.headers.get('Set-Cookie') ?? '', /; Max-Age=0\b/);
  assert.equal((await refresh('same-origin')).status, 401);
  assert.equal(
    (await request('/auth/me', 'GET', undefined, data.accessToken)).status,
    401,
  );
});

test('extends refresh cookie and session lifetime to 30 days when rememberMe is enabled and uses session cookie when disabled', async () => {
  const browserHeaders = {
    [BROWSER_AUTH_HEADER]: BROWSER_AUTH_MODE,
    'Sec-Fetch-Site': 'same-origin',
  };

  // 1. rememberMe: true -> 30-day Max-Age=2592000 and session valid past 7 days
  const rememberedRes = await app.request(prefix + '/auth/login', {
    method: 'POST',
    headers: { ...jsonHeaders, ...browserHeaders },
    body: JSON.stringify({ username: 'viewer', password: '123456', rememberMe: true }),
  });
  assert.equal(rememberedRes.status, 200);
  const rememberedCookieHeader = rememberedRes.headers.get('Set-Cookie') ?? '';
  assert.match(rememberedCookieHeader, /; Max-Age=2592000\b/);
  const rememberedCookie = rememberedCookieHeader.split(';', 1)[0] ?? '';

  const now = Date.now;
  try {
    // Still valid after 20 days
    Date.now = () => now() + 20 * 24 * 60 * 60 * 1000;
    const refreshDay20 = await app.request(prefix + '/auth/refresh', {
      method: 'POST',
      headers: { ...browserHeaders, Cookie: rememberedCookie },
    });
    assert.equal(refreshDay20.status, 200);

    // Expired after 31 days
    Date.now = () => now() + 31 * 24 * 60 * 60 * 1000;
    const refreshDay31 = await app.request(prefix + '/auth/refresh', {
      method: 'POST',
      headers: { ...browserHeaders, Cookie: rememberedCookie },
    });
    assert.equal(refreshDay31.status, 401);
  } finally {
    Date.now = now;
  }

  // 2. rememberMe: false -> session cookie (no Max-Age attribute)
  const sessionOnlyRes = await app.request(prefix + '/auth/login', {
    method: 'POST',
    headers: { ...jsonHeaders, ...browserHeaders },
    body: JSON.stringify({ username: 'viewer', password: '123456', rememberMe: false }),
  });
  assert.equal(sessionOnlyRes.status, 200);
  const sessionOnlyCookie = sessionOnlyRes.headers.get('Set-Cookie') ?? '';
  assert.match(sessionOnlyCookie, /; HttpOnly\b/);
  assert.equal(/;\s*Max-Age=/i.test(sessionOnlyCookie), false);
});

test('keeps the expired refresh token response distinct from invalid credentials', async () => {
  const { refreshToken } = await login('viewer');
  const now = Date.now;
  Date.now = () => now() + 8 * 24 * 60 * 60 * 1000;
  try {
    const response = await request('/auth/refresh', 'POST', { refreshToken });
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), {
      code: 40101,
      error: 'TOKEN_EXPIRED',
      message: 'Refresh token has expired',
      data: null,
    });
  } finally {
    Date.now = now;
  }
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

  const unsupportedForm = new FormData();
  unsupportedForm.set(
    'file',
    new File(['Unsupported binary type'], 'notes.bin', {
      type: 'application/octet-stream',
    }),
  );
  const unsupported = await app.request(prefix + '/uploads', {
    method: 'POST',
    body: unsupportedForm,
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  assert.equal(unsupported.status, 415);
  assert.equal((await unsupported.json()).error, 'UNSUPPORTED_MEDIA_TYPE');

  const oversized = await app.request(prefix + '/uploads', {
    method: 'POST',
    body: 'too large',
    headers: { 'Content-Length': '7000000' },
  });
  assert.equal(oversized.status, 413);
});

test('allows any authenticated user to update own profile and password while revoking other sessions', async () => {
  const owner = await login('super');
  const initialPassword = 'ProfileTest!1234';
  const nextPassword = 'ProfileNext!5678';

  const created = await request(
    '/system/users',
    'POST',
    {
      username: 'profile-self-test',
      name: 'Initial Name',
      email: 'profile-self@example.com',
      phone: '+1-415-555-0199',
      password: initialPassword,
      departmentId: 'dept-cs',
      roleIds: ['role-viewer'],
    },
    owner.accessToken,
  );
  assert.equal(created.status, 201);
  const {
    data: { id: createdUserId },
  }: { data: { id: string } } = await created.json();

  try {
    assert.equal(
      (await request('/auth/profile', 'PUT', { name: 'No Auth' })).status,
      401,
    );
    assert.equal((await request('/auth/password', 'PUT', {})).status, 401);

    const signInCustom = async (password: string) => {
      const res = await request('/auth/login', 'POST', {
        username: 'profile-self-test',
        password,
      });
      return res;
    };

    const session1Res = await signInCustom(initialPassword);
    assert.equal(session1Res.status, 200);
    const session1 = (await session1Res.json()).data as { accessToken: string };

    const session2Res = await signInCustom(initialPassword);
    assert.equal(session2Res.status, 200);
    const session2 = (await session2Res.json()).data as { accessToken: string };

    // Conflict when trying to take another user's email
    const conflict = await request(
      '/auth/profile',
      'PUT',
      {
        name: 'Updated Name',
        email: 'super@acme.dev',
        phone: '+86-138-0013-8000',
        bio: 'Updated personal bio',
      },
      session1.accessToken,
    );
    assert.equal(conflict.status, 409);

    // Self-service profile update succeeds even for viewer role
    const updatedProfileRes = await request(
      '/auth/profile',
      'PUT',
      {
        name: 'Updated Name',
        email: 'profile-updated@example.com',
        phone: '+86-138-0013-8000',
        bio: 'Platform operations specialist',
      },
      session1.accessToken,
    );
    assert.equal(updatedProfileRes.status, 200);
    const updatedProfile = (await updatedProfileRes.json()).data.user;
    assert.equal(updatedProfile.name, 'Updated Name');
    assert.equal(updatedProfile.email, 'profile-updated@example.com');
    assert.equal(updatedProfile.phone, '+86-138-0013-8000');
    assert.equal(updatedProfile.bio, 'Platform operations specialist');

    const meRes = await request('/auth/me', 'GET', undefined, session1.accessToken);
    assert.equal(meRes.status, 200);
    const meUser = (await meRes.json()).data.user;
    assert.equal(meUser.name, 'Updated Name');
    assert.equal(meUser.phone, '+86-138-0013-8000');
    assert.equal(meUser.bio, 'Platform operations specialist');

    // Wrong current password returns 400 (does not invalidate current session)
    const wrongCurrent = await request(
      '/auth/password',
      'PUT',
      {
        currentPassword: 'WrongPassword!999',
        newPassword: nextPassword,
        confirmPassword: nextPassword,
      },
      session1.accessToken,
    );
    assert.equal(wrongCurrent.status, 400);
    assert.equal(
      (await request('/auth/me', 'GET', undefined, session1.accessToken)).status,
      200,
    );

    // Valid password change succeeds, keeps current session, revokes other sessions
    const changed = await request(
      '/auth/password',
      'PUT',
      {
        currentPassword: initialPassword,
        newPassword: nextPassword,
        confirmPassword: nextPassword,
      },
      session1.accessToken,
    );
    assert.equal(changed.status, 200);
    assert.equal(
      (await request('/auth/me', 'GET', undefined, session1.accessToken)).status,
      200,
    );
    assert.equal(
      (await request('/auth/me', 'GET', undefined, session2.accessToken)).status,
      401,
    );

    // Old password rejected, new password accepted
    assert.equal((await signInCustom(initialPassword)).status, 401);
    assert.equal((await signInCustom(nextPassword)).status, 200);
  } finally {
    await request(
      `/system/users/${createdUserId}`,
      'DELETE',
      undefined,
      owner.accessToken,
    );
  }
});

test('filters system users and CSV export payload by createdFrom and createdTo timestamps', async () => {
  const { accessToken } = await login('super');
  const allRes = await request(
    '/system/users?page=1&pageSize=100',
    'GET',
    undefined,
    accessToken,
  );
  assert.equal(allRes.status, 200);
  const allUsers = (await allRes.json()).data.items as Array<{
    id: string;
    createdAt: number;
  }>;
  assert.ok(allUsers.length >= 4);

  const sortedByCreated = [...allUsers].sort((a, b) => a.createdAt - b.createdAt);
  const from = sortedByCreated[1]!.createdAt;
  const to = sortedByCreated[3]!.createdAt;
  const expectedIds = sortedByCreated
    .filter((user) => user.createdAt >= from && user.createdAt <= to)
    .map((user) => user.id);

  const filteredRes = await request(
    `/system/users?page=1&pageSize=100&createdFrom=${from}&createdTo=${to}`,
    'GET',
    undefined,
    accessToken,
  );
  assert.equal(filteredRes.status, 200);
  const filteredItems = (await filteredRes.json()).data.items as Array<{
    id: string;
    createdAt: number;
  }>;
  assert.deepEqual(filteredItems.map((u) => u.id).sort(), [...expectedIds].sort());

  const exportedRes = await request(
    '/system/users/export',
    'POST',
    { page: 1, pageSize: 100, createdFrom: from, createdTo: to },
    accessToken,
  );
  assert.equal(exportedRes.status, 200);
  const exportedItems = (await exportedRes.json()).data.items as Array<{ id: string }>;
  assert.deepEqual(exportedItems.map((u) => u.id).sort(), [...expectedIds].sort());

  const invalidRes = await request(
    `/system/users?page=1&pageSize=10&createdFrom=${to + 1}&createdTo=${from}`,
    'GET',
    undefined,
    accessToken,
  );
  assert.equal(invalidRes.status, 400);
});
