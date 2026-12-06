import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { Pool } from 'pg';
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
