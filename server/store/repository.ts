import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import type { PoolClient } from 'pg';
import type { PageResult } from '@shared/api';
import type { AuditEntry, AuditQuery } from '@shared/audit';
import type { CrudRecord } from '@shared/crud';
import { validateServerConfig } from '@server/config';
import { runMigrations } from '@server/db/migrate';
import { loadStoreFromPostgres, saveStoreChanges } from '@server/db/pgSync';
import { getReadPool, isPostgresConfigured, waitForDatabase } from '@server/db/pool';
import { inTransaction } from '@server/db/transaction';
import { insertAudit, listAudit } from './audit';
import { createDepartmentsStore } from './departments';
import { createDictsStore } from './dicts';
import { createMenusStore } from './menus';
import { createRolesStore } from './roles';
import { EMPTY_STORE, prepareStore } from './seed';
import { createSessionsStore } from './sessions';
import type { StoreData, StoreRequestAccess } from './types';
import { createUploadsStore } from './uploads';
import { createUsersStore } from './users';

export type {
  StoreData,
  StoredDepartment,
  StoredDictType,
  StoredMenu,
  StoredRole,
  StoredUser,
} from './types';
export type { ListUsersFilter } from './users';

interface StoreRequest {
  data: StoreData;
  client?: PoolClient;
  pendingUploads: Map<string, Buffer>;
  changed: boolean;
  readOnly: boolean;
}

const requestRejected = Symbol('request rejected');

function isPersistenceEnabled(): boolean {
  return process.env.DISABLE_FILE_PERSIST !== '1';
}

function isValidStoreData(raw: unknown): raw is StoreData {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<StoreData>;
  return (
    Array.isArray(candidate.users) &&
    candidate.users.length > 0 &&
    Array.isArray(candidate.roles) &&
    candidate.roles.length > 0 &&
    Array.isArray(candidate.menus) &&
    Array.isArray(candidate.departments) &&
    Array.isArray(candidate.dictTypes) &&
    Array.isArray(candidate.dictItems) &&
    Array.isArray(candidate.uploads)
  );
}

async function writeStoreFile(filename: string, snapshot: StoreData): Promise<void> {
  const directory = path.dirname(filename);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temporary = `${filename}.${randomUUID()}.tmp`;
  try {
    const file = await open(temporary, 'wx', 0o600);
    try {
      await file.writeFile(JSON.stringify(snapshot, null, 2), 'utf8');
      await file.sync();
    } finally {
      await file.close();
    }
    await rename(temporary, filename);
  } finally {
    await rm(temporary, { force: true });
  }
}

class Repository {
  static create() {
    const repository = new Repository();
    const store: StoreRequestAccess = {
      get data() {
        return repository.data;
      },
      get client() {
        return repository.request.client;
      },
      get pendingUploads() {
        return repository.request.pendingUploads;
      },
      markChanged: () => repository.markChanged(),
    };

    return Object.assign(repository, {
      ...createUsersStore(store),
      ...createRolesStore(store),
      ...createMenusStore(store),
      ...createDepartmentsStore(store),
      ...createDictsStore(store),
      ...createSessionsStore(store),
      ...createUploadsStore(store),
    });
  }

  private readonly requests = new AsyncLocalStorage<StoreRequest>();
  private localData: StoreData = structuredClone(EMPTY_STORE);
  private opening?: Promise<void>;
  private writing = Promise.resolve();
  private readonly snapshots: Partial<
    Record<'primary' | 'replica', { revision: string; data: StoreData }>
  > = {};

  private get storeFile(): string {
    return path.resolve(process.env.STORE_FILE || path.join('data', 'store.json'));
  }

  private get request(): StoreRequest {
    const request = this.requests.getStore();
    if (!request) throw new Error('A repository request is required.');
    return request;
  }

  private get data(): StoreData {
    return this.request.data;
  }

  getCurrentClient(): PoolClient | undefined {
    return this.request.client;
  }

  initialize(): Promise<void> {
    this.opening ??= this.open().catch((error: unknown) => {
      this.opening = undefined;
      throw error;
    });
    return this.opening;
  }

  private async open(): Promise<void> {
    validateServerConfig();
    if (isPostgresConfigured()) {
      await waitForDatabase();
      if (process.env.AUTO_MIGRATE !== '0') await runMigrations();
      await inTransaction(false, async (client) => {
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtext('agent-admin-kit:store'))",
        );
        const before = await loadStoreFromPostgres(client);
        const after = await prepareStore(before);
        await saveStoreChanges(client, before, after);
      });
      return;
    }

    let before: StoreData = structuredClone(EMPTY_STORE);
    if (isPersistenceEnabled()) {
      let content: string | undefined;
      try {
        content = await readFile(this.storeFile, 'utf8');
      } catch (error) {
        if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT'))
          throw error;
      }
      if (content !== undefined) {
        const parsed: unknown = JSON.parse(content);
        if (!isValidStoreData(parsed))
          throw new Error('Invalid store file. Restore it from a backup.');
        before = parsed;
      }
    }
    const after = await prepareStore(before);
    if (isPersistenceEnabled() && !isDeepStrictEqual(before, after)) {
      await writeStoreFile(this.storeFile, after);
    }
    this.localData = after;
  }

  private async postgresReadSnapshot(
    client: PoolClient,
    source: 'primary' | 'replica' = 'primary',
  ): Promise<StoreData> {
    const { rows } = await client.query<{ revision: string }>(
      'SELECT revision FROM app_store_revision WHERE singleton',
    );
    const revision = rows[0]?.revision;
    if (revision === undefined)
      throw new Error('PostgreSQL store revision is missing.');

    const previous = this.snapshots[source];
    if (previous?.revision === revision) return previous.data;
    const data = await loadStoreFromPostgres(client);
    this.snapshots[source] = { revision, data };
    return data;
  }

  async withRequest(write: boolean, run: () => Promise<boolean>): Promise<void> {
    await this.initialize();
    if (isPostgresConfigured()) {
      await inTransaction(!write, async (client) => {
        // Other API instances must validate writes against the latest committed state.
        if (write)
          await client.query(
            "SELECT pg_advisory_xact_lock(hashtext('agent-admin-kit:store'))",
          );
        const before = write
          ? await loadStoreFromPostgres(client)
          : await this.postgresReadSnapshot(client);
        const data = write ? structuredClone(before) : before;
        const request = {
          data,
          client,
          pendingUploads: new Map<string, Buffer>(),
          changed: false,
          readOnly: !write,
        };

        const success = await this.requests.run(request, run);
        if (!success) throw requestRejected;
        if (request.changed) await saveStoreChanges(client, before, data);
        for (const [id, content] of request.pendingUploads) {
          await client.query(
            'INSERT INTO upload_contents (upload_id, content) VALUES ($1, $2)',
            [id, content],
          );
        }
      }).catch((error: unknown) => {
        if (error !== requestRejected) throw error;
      });
      return;
    }

    const runLocal = async () => {
      const data = write ? structuredClone(this.localData) : this.localData;
      const request = {
        data,
        pendingUploads: new Map<string, Buffer>(),
        changed: false,
        readOnly: !write,
      };
      const success = await this.requests.run(request, run);
      if (success && request.changed) {
        if (isPersistenceEnabled()) await writeStoreFile(this.storeFile, data);
        this.localData = data;
      }
    };
    if (!write) return runLocal();
    const pending = this.writing.then(runLocal);
    this.writing = pending.catch(() => {});
    return pending;
  }

  // Only call after the route checks the current principal and grants on the primary.
  async readBusiness<T>(
    consistency: string | undefined,
    read: () => T | Promise<T>,
  ): Promise<T> {
    const scope = this.request;
    const pool = scope.readOnly && consistency !== 'primary' ? getReadPool() : null;
    if (!scope.client || !pool) return read();

    const result = await inTransaction(
      true,
      async (client) =>
        this.requests.run({ ...scope, client }, async () => ({ value: await read() })),
      pool,
    ).catch((error: unknown) => {
      console.warn('[agent-admin-api] Read replica unavailable, using primary', {
        code: error instanceof Error && 'code' in error ? error.code : undefined,
      });
      return undefined;
    });
    return result ? result.value : read();
  }

  async readBusinessSnapshot<T>(
    consistency: string | undefined,
    read: () => T,
  ): Promise<T> {
    const primary = this.request.client;
    return this.readBusiness(consistency, async () => {
      const scope = this.request;
      if (!scope.client || scope.client === primary) return read();
      const data = await this.postgresReadSnapshot(scope.client, 'replica');
      return this.requests.run({ ...scope, data }, read);
    });
  }

  getLocalCrudRecords(resource: string): readonly CrudRecord[] {
    const records = this.data.generatedResources;
    return records && Object.hasOwn(records, resource) ? (records[resource] ?? []) : [];
  }

  setLocalCrudRecords(resource: string, records: CrudRecord[]): void {
    (this.data.generatedResources ??= {})[resource] = records;
    this.markChanged();
  }

  async appendAuditEntry(entry: AuditEntry): Promise<void> {
    const { client } = this.request;
    if (client) {
      await insertAudit(client, entry);
      return;
    }
    (this.data.auditEntries ??= []).push(entry);
    this.markChanged();
  }

  async appendFailedAuditEntry(entry: AuditEntry): Promise<void> {
    if (isPostgresConfigured()) {
      await inTransaction(false, (client) => insertAudit(client, entry));
      return;
    }
    await this.withRequest(true, async () => {
      await this.appendAuditEntry(entry);
      return true;
    });
  }

  listAuditEntries(query: AuditQuery): Promise<PageResult<AuditEntry>> {
    return listAudit(this.request.client, this.data.auditEntries ?? [], query);
  }

  private markChanged(): void {
    this.request.changed = true;
  }
}

export const repository = Repository.create();
