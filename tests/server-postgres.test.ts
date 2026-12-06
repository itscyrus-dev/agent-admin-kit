import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { Pool } from 'pg';
import { BROWSER_AUTH_HEADER, BROWSER_AUTH_MODE } from '@shared/auth';
import { app } from '@server/app';
import { closePool } from '@server/db/pool';

const databaseUrl = process.env.TEST_DATABASE_URL;

async function inAnotherProcess(
  path: string,
  method: string,
  headers: Record<string, string>,
  body?: object,
) {
  const child = spawn(
    process.execPath,
    [
      '--import',
      'tsx',
      '--input-type=module',
      '-e',
      `
    import { app } from './server/app.ts';
    import { closePool } from './server/db/pool.ts';
    const chunks = [];
    for await (const chunk of process.stdin) chunks.push(chunk);
    const { path, ...init } = JSON.parse(Buffer.concat(chunks).toString());
    try {
      const response = await app.request(path, init);
      process.stdout.write(String(response.status));
    } finally {
      await closePool();
    }
  `,
    ],
    { stdio: ['pipe', 'pipe', 'inherit'] },
  );
  child.stdin.end(
    JSON.stringify({
      path,
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    }),
  );
  let output = '';
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (chunk: string) => {
    output += chunk;
  });
  await new Promise<void>((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`The second API process exited with status ${code}.`));
    });
  });
  return Number(output);
}

test(
  'PostgreSQL commits individual writes and preserves extension tables',
  {
    skip:
      !databaseUrl && 'Set TEST_DATABASE_URL to enable PostgreSQL integration coverage',
  },
  async () => {
    assert.ok(databaseUrl);
    const schema = `agent_admin_test_${randomBytes(8).toString('hex')}`;
    const database = new Pool({ connectionString: databaseUrl });
    await database.query(`CREATE SCHEMA ${schema}`);
    const originalEnv = process.env;
    const scopedUrl = new URL(databaseUrl);
    scopedUrl.searchParams.set('options', `-csearch_path=${schema}`);
    process.env = {
      ...originalEnv,
      NODE_ENV: 'production',
      DEMO_MODE: '0',
      AUTO_MIGRATE: '1',
      DATABASE_URL: scopedUrl.toString(),
      JWT_SECRET: randomBytes(32).toString('hex'),
      BOOTSTRAP_ADMIN_USERNAME: 'test-owner',
      BOOTSTRAP_ADMIN_EMAIL: 'test-owner@example.com',
      BOOTSTRAP_ADMIN_PASSWORD: 'test-first-admin-credential',
    };

    try {
      const response = await app.request('/api/v1/health');
      assert.equal(response.status, 200);
      const initialUsers = await database.query(`SELECT username FROM ${schema}.users`);
      assert.deepEqual(initialUsers.rows, [{ username: 'test-owner' }]);

      // An exhausted budget left by an older API must not block unrelated accounts.
      await database.query(
        `INSERT INTO ${schema}.auth_login_limits (bucket, window_start, attempts)
         VALUES ('global', $1, 120)`,
        [Math.floor(Date.now() / 60_000) * 60_000],
      );
      const login = await app.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: 'test-owner',
          password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
        }),
      });
      assert.equal(login.status, 200);
      const { data } = await login.json();
      const headers = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${data.accessToken}`,
      };

      await database.query(`CREATE TABLE ${schema}.extension_records (
      id INTEGER PRIMARY KEY, owner_id TEXT REFERENCES ${schema}.users(id)
    )`);
      await database.query(`INSERT INTO ${schema}.extension_records
      SELECT 1, id FROM ${schema}.users WHERE username = 'test-owner'`);

      // Existing databases can have migration 002 recorded without the revision objects.
      await database.query(`
        DROP FUNCTION ${schema}.advance_app_store_revision() CASCADE;
        DROP TABLE ${schema}.app_store_revision;
        DELETE FROM ${schema}.schema_migrations WHERE version = '004';
      `);
      assert.equal(await inAnotherProcess('/api/v1/health', 'GET', {}), 200);

      const createDepartment = (code: string, name = code) =>
        app.request('/api/v1/system/departments', {
          method: 'POST',
          headers,
          body: JSON.stringify({ code, name }),
        });
      const results = await Promise.all([
        createDepartment('TEAM_A'),
        createDepartment('TEAM_B'),
      ]);
      for (const result of results) assert.equal(result.status, 201);
      assert.equal(
        (await database.query(`SELECT id FROM ${schema}.extension_records`)).rowCount,
        1,
      );
      const committed = await database.query(`SELECT code FROM ${schema}.departments
      WHERE code IN ('TEAM_A', 'TEAM_B') ORDER BY code`);
      assert.deepEqual(committed.rows, [{ code: 'TEAM_A' }, { code: 'TEAM_B' }]);

      const beforeOtherWrite = await app.request('/api/v1/system/departments', {
        headers,
      });
      assert.equal(beforeOtherWrite.status, 200);
      assert.equal(
        await inAnotherProcess('/api/v1/system/departments', 'POST', headers, {
          code: 'TEAM_C',
          name: 'Second API process',
        }),
        201,
      );
      const afterOtherWrite = await app.request('/api/v1/system/departments', {
        headers,
      });
      const { data: departments }: { data: { code: string }[] } =
        await afterOtherWrite.json();
      assert.ok(departments.some((department) => department.code === 'TEAM_C'));

      await database.query(`ALTER TABLE ${schema}.departments
      ADD CONSTRAINT dept_test_name CHECK (name <> 'Rejected test department')`);
      const rejected = await createDepartment('FAILED', 'Rejected test department');
      assert.equal(rejected.status, 500);
      assert.equal(
        (
          await database.query(
            `SELECT id FROM ${schema}.departments WHERE code = 'FAILED'`,
          )
        ).rowCount,
        0,
      );
      assert.equal(
        (await app.request('/api/v1/system/departments', { headers })).status,
        200,
      );

      const createdRole = await app.request('/api/v1/system/roles', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          code: 'audit-role-rollback',
          name: 'Audit role rollback',
        }),
      });
      assert.equal(createdRole.status, 201);
      const { data: role }: { data: { id: string } } = await createdRole.json();
      const assigned = await app.request(`/api/v1/system/users/${data.user.id}`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ roleIds: ['role-super', role.id] }),
      });
      assert.equal(assigned.status, 200);

      const readRoleState = async () => {
        const result = await database.query<{ roleExists: boolean; roleIds: string[] }>(
          `SELECT EXISTS (SELECT 1 FROM ${schema}.roles WHERE id = $1) AS "roleExists",
            role_ids AS "roleIds"
           FROM ${schema}.users WHERE username = 'test-owner'`,
          [role.id],
        );
        return result.rows[0];
      };
      const deleteRole = () =>
        app.request(`/api/v1/system/roles/${role.id}`, { method: 'DELETE', headers });

      await database.query(`ALTER TABLE ${schema}.admin_audit_logs
        ADD CONSTRAINT audit_test_reject_role_delete CHECK (action <> 'role.delete' OR outcome <> 'succeeded')`);
      assert.equal((await deleteRole()).status, 500);
      assert.deepEqual(await readRoleState(), {
        roleExists: true,
        roleIds: ['role-super', role.id],
      });

      await database.query(`ALTER TABLE ${schema}.admin_audit_logs
        DROP CONSTRAINT audit_test_reject_role_delete`);
      assert.equal((await deleteRole()).status, 200);
      assert.deepEqual(await readRoleState(), {
        roleExists: false,
        roleIds: ['role-super'],
      });
      const roleAudit = await database.query(
        `SELECT outcome, status_code FROM ${schema}.admin_audit_logs
         WHERE action = 'role.delete' AND target_id = $1 ORDER BY outcome`,
        [role.id],
      );
      assert.deepEqual(roleAudit.rows, [
        { outcome: 'failed', status_code: 500 },
        { outcome: 'succeeded', status_code: 200 },
      ]);

      await database.query(`ALTER TABLE ${schema}.admin_audit_logs
        ADD CONSTRAINT audit_test_force_rollback CHECK (action <> 'user.create' OR outcome <> 'succeeded')`);
      const rejectedAudit = await app.request('/api/v1/system/users', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          username: 'audit-rollback',
          email: 'audit-rollback@example.com',
          name: 'Audit rollback',
          password: 'audit-rollback-test-password',
          departmentId: 'dept-hq',
          roleIds: ['role-viewer'],
        }),
      });
      assert.equal(rejectedAudit.status, 500);
      assert.equal(
        (
          await database.query(
            `SELECT id FROM ${schema}.users WHERE username = 'audit-rollback'`,
          )
        ).rowCount,
        0,
      );
      const finalAudit =
        await database.query(`SELECT outcome, status_code FROM ${schema}.admin_audit_logs
        WHERE action = 'user.create'`);
      assert.deepEqual(finalAudit.rows, [{ outcome: 'failed', status_code: 500 }]);

      const logout = await app.request('/api/v1/auth/logout', {
        method: 'POST',
        headers,
        body: JSON.stringify({ refreshToken: data.refreshToken }),
      });
      assert.equal(logout.status, 200);
      assert.equal(
        (await database.query(`SELECT id FROM ${schema}.auth_sessions`)).rowCount,
        0,
      );
      assert.equal(await inAnotherProcess('/api/v1/auth/me', 'GET', headers), 401);

      const browserLogin = await app.request(
        'https://admin.example/api/v1/auth/login',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            [BROWSER_AUTH_HEADER]: BROWSER_AUTH_MODE,
            'Sec-Fetch-Site': 'same-origin',
          },
          body: JSON.stringify({
            username: 'test-owner',
            password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
          }),
        },
      );
      assert.equal(browserLogin.status, 200);
      const cookie = browserLogin.headers.get('Set-Cookie') ?? '';
      assert.match(cookie, /^__Secure-agent-admin-refresh=/);
      assert.match(cookie, /; Secure\b/);
      assert.match(cookie, /; HttpOnly\b/);
      assert.equal(
        Object.hasOwn((await browserLogin.json()).data, 'refreshToken'),
        false,
      );

      const now = Date.now;
      const windowStart = Math.floor(now() / 60_000) * 60_000;
      const username = 'throttle-test-account';
      const account = createHash('sha256').update(username).digest('hex');
      await database.query(
        `INSERT INTO ${schema}.auth_login_limits (bucket, window_start, attempts)
         VALUES ($1, $2, 9)`,
        [account, windowStart],
      );
      Date.now = () => windowStart + 1000;
      try {
        const attempt = () =>
          app.request('/api/v1/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password: 'unused-test-password' }),
          });
        const results = await Promise.all([attempt(), attempt()]);
        assert.deepEqual(results.map((result) => result.status).sort(), [401, 429]);
      } finally {
        Date.now = now;
      }
    } finally {
      await closePool();
      process.env = originalEnv;
      try {
        await database.query(`DROP SCHEMA ${schema} CASCADE`);
      } finally {
        await database.end();
      }
    }
  },
);
