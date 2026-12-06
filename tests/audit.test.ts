import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { auditEntrySchema, type AuditEntry } from '@shared/audit';
import { app } from '@server/app';

const previousEnv = process.env;

before(() => {
  process.env = {
    ...previousEnv,
    NODE_ENV: 'test',
    DEMO_MODE: '1',
    DISABLE_FILE_PERSIST: '1',
    JWT_SECRET: randomBytes(32).toString('hex'),
  };
  delete process.env.DATABASE_URL;
});
after(() => {
  process.env = previousEnv;
});

function request(
  path: string,
  method: string,
  token?: string,
  input?: object,
  requestId?: string,
) {
  return app.request(`/api/v1${path}`, {
    method,
    body: input ? JSON.stringify(input) : undefined,
    headers: {
      ...(input ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(requestId ? { 'X-Request-Id': requestId } : {}),
    },
  });
}

async function signIn(username: string): Promise<string> {
  const response = await request('/auth/login', 'POST', undefined, {
    username,
    password: '123456',
  });
  assert.equal(response.status, 200);
  const payload: { data: { accessToken: string } } = await response.json();
  return payload.data.accessToken;
}

async function logs(query: string, token: string): Promise<AuditEntry[]> {
  const response = await request(`/system/audit-logs?${query}`, 'GET', token);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  const payload = await response.json();
  return auditEntrySchema.array().parse(payload.data.items);
}

test('captures authorized management operations and rejected authenticated attempts without secrets', async () => {
  const owner = await signIn('super');
  const viewer = await signIn('viewer');
  assert.equal((await request('/system/audit-logs', 'GET')).status, 401);
  assert.equal((await request('/system/audit-logs', 'GET', viewer)).status, 403);

  const password = 'test-audit-password-unique';
  const created = await request(
    '/system/users',
    'POST',
    owner,
    {
      username: 'audit-fixture',
      email: 'audit-fixture@example.com',
      name: 'Audit fixture',
      departmentId: 'dept-hq',
      roleIds: ['role-viewer'],
      password,
    },
    'audit-create-fixture',
  );
  assert.equal(created.status, 201);
  const {
    data: { id },
  }: { data: { id: string } } = await created.json();
  const userPath = `/system/users/${id}`;
  const resetPassword = 'test-reset-password-unique';
  assert.equal(
    (
      await request(
        userPath,
        'PUT',
        owner,
        { password: resetPassword, roleIds: ['role-admin'] },
        'audit-update-fixture',
      )
    ).status,
    200,
  );
  assert.equal(
    (await request(`${userPath}/status`, 'PATCH', owner, { status: 'disabled' }))
      .status,
    200,
  );
  assert.equal(
    (await request(userPath, 'DELETE', viewer, undefined, 'audit-denied-fixture'))
      .status,
    403,
  );

  const exportResponse = await request(
    '/system/users/export',
    'POST',
    owner,
    { page: 1, pageSize: 2 },
    'audit-export-fixture',
  );
  assert.equal(exportResponse.status, 200);
  const { data }: { data: { items: unknown[] } } = await exportResponse.json();
  assert.equal(data.items.length, 2);
  assert.equal((await request(userPath, 'DELETE', owner)).status, 200);

  const entries = await logs(`targetId=${id}`, owner);
  assert.equal(entries.length, 5);
  const updated = entries.find((entry) => entry.requestId === 'audit-update-fixture');
  assert.deepEqual(updated?.changes, {
    passwordReset: true,
    roles: { before: ['role-viewer'], after: ['role-admin'] },
  });
  const denied = entries.find((entry) => entry.requestId === 'audit-denied-fixture');
  assert.equal(denied?.outcome, 'denied');
  assert.equal(denied?.actorUsername, 'viewer');
  assert.deepEqual(denied?.changes, {});
  const stopped = entries.find((entry) => entry.action === 'user.status.update');
  assert.deepEqual(stopped?.changes.status, { before: 'active', after: 'disabled' });
  const [exported] = await logs('requestId=audit-export-fixture', owner);
  assert.equal(exported?.changes.exportedCount, 2);
  const audit = JSON.stringify(entries);
  assert.ok(!audit.includes(password) && !audit.includes(resetPassword));
  assert.ok(!audit.includes('audit-fixture@example.com') && !audit.includes(owner));
});

test('captures previous and updated Casbin permissions for policy changes', async () => {
  const owner = await signIn('super');
  const role = await request('/system/roles', 'POST', owner, {
    code: 'audit-fixture',
    name: 'Audit fixture role',
    permissions: ['system:user:read'],
  });
  assert.equal(role.status, 201);
  const {
    data: { id },
  }: { data: { id: string } } = await role.json();
  const updated = await request(`/system/roles/${id}/policies`, 'PUT', owner, {
    permissions: ['system:user:read', 'system:dept:read'],
  });
  assert.equal(updated.status, 200);
  const [entry] = await logs(`action=role.permissions.update&targetId=${id}`, owner);
  assert.deepEqual(entry?.changes.permissions, {
    before: ['system:user:read'],
    after: ['system:user:read', 'system:dept:read'],
  });
});
