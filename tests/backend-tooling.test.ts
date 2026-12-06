import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { parseEnv } from 'node:util';
import { generateJwtSecret } from '../scripts/generate-jwt-secret';
import { makeCrud } from '../scripts/make-crud';

test('generates and rotates a JWT secret without replacing existing settings', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'admin-jwt-'));
  const file = join(directory, '.env');
  try {
    await writeFile(file, 'HOST=127.0.0.1\nJWT_SECRET=\nDEMO_MODE=0\n');
    await generateJwtSecret(file);
    const initial = await readFile(file, 'utf8');
    assert.match(parseEnv(initial).JWT_SECRET ?? '', /^[0-9a-f]{64}$/);
    assert.equal(parseEnv(initial).DEMO_MODE, '0');
    await assert.rejects(generateJwtSecret(file), /already exists/);
    assert.equal(await readFile(file, 'utf8'), initial);
    await generateJwtSecret(file, true);
    const rotated = parseEnv(await readFile(file, 'utf8'));
    assert.notEqual(rotated.JWT_SECRET, parseEnv(initial).JWT_SECRET);
    assert.equal(rotated.HOST, '127.0.0.1');
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test('scaffolds a resource and refuses conflicts with built-in or generated routes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'admin-scaffold-'));
  try {
    await mkdir(join(root, 'shared'));
    await mkdir(join(root, 'server', 'generated'), { recursive: true });
    await mkdir(join(root, 'server', 'routes'), { recursive: true });
    await mkdir(join(root, 'server', 'db', 'migrations'), { recursive: true });
    for (const file of [
      'shared/generated-permissions.ts',
      'server/generated/crud.ts',
      'server/app.ts',
      'server/routes/system.ts',
    ]) {
      await writeFile(join(root, file), await readFile(file, 'utf8'));
    }
    await writeFile(join(root, 'server/db/migrations/002_existing.sql'), '');
    await assert.rejects(makeCrud(root, '../items'), /kebab-case/);
    await assert.rejects(makeCrud(root, 'items\n'), /kebab-case/);
    await assert.rejects(makeCrud(root, 'users'), /already registered/);
    await assert.rejects(makeCrud(root, 'audit-logs'), /already registered/);
    assert.ok(
      (await makeCrud(root, 'export', true)).includes('server/services/export.ts'),
    );

    const paths = await makeCrud(root, 'order-items', true);
    assert.ok(paths.includes('server/db/migrations/003_crud_order_items.sql'));
    assert.ok(paths.includes('server/services/order-items.ts'));
    await assert.rejects(readFile(join(root, 'shared/generated/order-items.ts')), {
      code: 'ENOENT',
    });
    assert.deepEqual(await makeCrud(root, 'order-items'), paths);
    assert.match(
      await readFile(join(root, 'server/generated/crud.ts'), 'utf8'),
      /crud_order_items/,
    );
    assert.match(
      await readFile(join(root, 'server/generated/order-items.ts'), 'utf8'),
      /createCrudResource\(\s*['"]order-items['"],\s*createSchema,\s*service,?\s*\)/,
    );
    assert.match(
      await readFile(join(root, 'server/services/order-items.ts'), 'utf8'),
      /createCrudService\(['"]order-items['"]\)/,
    );
    assert.match(
      await readFile(join(root, 'shared/generated-permissions.ts'), 'utf8'),
      /system:order-items:delete/,
    );
    assert.match(
      await readFile(
        join(root, 'server/db/migrations/003_crud_order_items.sql'),
        'utf8',
      ),
      /CREATE TABLE crud_order_items/,
    );
    await assert.rejects(makeCrud(root, 'order-items'), /already registered/);
    assert.ok(
      (await makeCrud(root, 'products')).includes(
        'server/db/migrations/004_crud_products.sql',
      ),
    );
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
