import { mkdir, open, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { format, resolveConfig } from 'prettier';

const resourceName = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const actions = ['read', 'create', 'update', 'delete'] as const;
const permissionRegistry = 'shared/generated-permissions.ts';
const routeRegistry = 'server/generated/crud.ts';
const migrationDirectory = 'server/db/migrations';

function insertBefore(source: string, marker: string, addition: string): string {
  const offset = source.indexOf(marker);
  if (offset < 0 || source.indexOf(marker, offset + marker.length) >= 0) {
    throw new Error(`Expected one scaffold marker: ${marker.trim()}`);
  }
  return source.slice(0, offset) + addition + '\n' + source.slice(offset);
}

interface ScaffoldFile {
  name: string;
  content: string;
  original?: string;
}

export async function makeCrud(
  root: string,
  resource: string,
  dryRun = false,
): Promise<string[]> {
  if (
    resource.length > 48 ||
    resource !== resource.trim() ||
    !resourceName.test(resource)
  ) {
    throw new Error(
      'Use a lowercase plural resource name in kebab-case, for example order-items.',
    );
  }

  const lockPath = join(root, '.make-crud.lock');
  const lock = await open(lockPath, 'wx').catch((error: unknown) => {
    if (error instanceof Error && 'code' in error && error.code === 'EEXIST') {
      throw new Error('A CRUD generator is already running in this workspace.');
    }
    throw error;
  });
  try {
    const systemPath = `/${resource}`;
    const path = `/api/v1/system${systemPath}`;
    const [permissions, routes, app, systemRoutes, migrations] = await Promise.all([
      readFile(join(root, permissionRegistry), 'utf8'),
      readFile(join(root, routeRegistry), 'utf8'),
      readFile(join(root, 'server/app.ts'), 'utf8'),
      readFile(join(root, 'server/routes/system.ts'), 'utf8'),
      readdir(join(root, migrationDirectory)),
    ]);
    const grant = `system:${resource}:read`;
    if (
      [`'${path}'`, JSON.stringify(path)].some((literal) => app.includes(literal)) ||
      [`'${systemPath}'`, JSON.stringify(systemPath)].some((literal) =>
        systemRoutes.includes(`.route(${literal},`),
      ) ||
      [`'${grant}'`, JSON.stringify(grant)].some((literal) =>
        permissions.includes(literal),
      )
    ) {
      throw new Error(`The resource "${resource}" is already registered.`);
    }
    const sqlName = `crud_${resource.replaceAll('-', '_')}`;
    const currentVersion = Math.max(
      0,
      ...migrations.map((name) => Number(name.match(/^(\d+)_.*\.sql$/)?.[1] ?? 0)),
    );
    const version = String(currentVersion + 1).padStart(3, '0');
    const variable = sqlName;
    const files: ScaffoldFile[] = [
      {
        name: `shared/generated/${resource}.ts`,
        content: `import { z } from 'zod';

export const createSchema = z.object({
  name: z.string().trim().min(1).max(120),
});
export type CreateInput = z.infer<typeof createSchema>;
export type UpdateInput = Partial<CreateInput>;
`,
      },
      {
        name: `server/services/${resource}.ts`,
        content: `import { createCrudService } from '@server/services/crud';

// Add resource-specific rules here by extending the default operations.
export const service = createCrudService('${resource}');
`,
      },
      {
        name: `server/generated/${resource}.ts`,
        content: `import { createSchema } from '@shared/generated/${resource}';
import { createCrudResource } from '@server/routes/crud';
import { service } from '@server/services/${resource}';

export const ${variable} = createCrudResource('${resource}', createSchema, service);
`,
      },
      {
        name: `${migrationDirectory}/${version}_${sqlName}.sql`,
        content: `CREATE TABLE ${sqlName} (
  id UUID PRIMARY KEY,
  data JSONB NOT NULL CHECK (jsonb_typeof(data) = 'object'),
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX ${sqlName}_created_idx ON ${sqlName} (created_at DESC, id DESC);
`,
      },
      {
        name: permissionRegistry,
        original: permissions,
        content: insertBefore(
          permissions,
          '  // make:crud inserts permissions here.',
          actions.map((action) => `  'system:${resource}:${action}',`).join('\n'),
        ),
      },
      {
        name: routeRegistry,
        original: routes,
        content: insertBefore(
          insertBefore(
            routes,
            '// make:crud inserts imports here.',
            `import { ${variable} } from './${resource}';`,
          ),
          '  // make:crud inserts resources here.',
          `  ${variable},`,
        ),
      },
    ];

    for (const file of files) {
      if (file.original === undefined) {
        const existing = await readFile(join(root, file.name)).catch(
          (error: unknown) => {
            if (error instanceof Error && 'code' in error && error.code === 'ENOENT')
              return undefined;
            throw error;
          },
        );
        if (existing !== undefined)
          throw new Error(`Refusing to overwrite ${file.name}.`);
      }
      if (file.name.endsWith('.ts')) {
        const filepath = join(root, file.name);
        file.content = await format(file.content, {
          ...(await resolveConfig(filepath)),
          filepath,
        });
      }
    }

    if (!dryRun) {
      const written: ScaffoldFile[] = [];
      try {
        for (const file of files) {
          const path = join(root, file.name);
          await mkdir(dirname(path), { recursive: true });
          const destination = await open(
            path,
            file.original === undefined ? 'wx' : 'r+',
          );
          written.push(file);
          try {
            await destination.truncate();
            await destination.writeFile(file.content, 'utf8');
          } finally {
            await destination.close();
          }
        }
      } catch (error) {
        for (const file of written.reverse()) {
          const path = join(root, file.name);
          if (file.original === undefined) await rm(path, { force: true });
          else await writeFile(path, file.original, 'utf8');
        }
        throw error;
      }
    }

    return files.map((file) => file.name);
  } finally {
    await lock.close();
    await rm(lockPath, { force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { positionals, values } = parseArgs({
      allowPositionals: true,
      options: {
        'dry-run': { type: 'boolean' },
      },
    });
    const [resource, ...rest] = positionals;
    if (!resource || rest.length)
      throw new Error('Usage: pnpm make:crud order-items [--dry-run]');
    const files = await makeCrud(process.cwd(), resource, values['dry-run']);
    console.log(files.join('\n'));
    if (!values['dry-run'])
      console.log(`CRUD API registered at /api/v1/system/${resource}.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
