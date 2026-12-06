import { serve } from '@hono/node-server';
import { app } from '@server/app';
import { closePool, isPostgresConfigured } from '@server/db/pool';
import { syncCasbinPolicies } from '@server/lib/casbin';
import { repository } from '@server/store/repository';

const hostname = process.env.HOST?.trim() || '127.0.0.1';
const port = Number(process.env.PORT) || 4000;

async function bootstrap() {
  await repository.initialize();
  await repository.withRequest(true, async () => {
    await syncCasbinPolicies();
    return true;
  });
  const storage = isPostgresConfigured()
    ? 'postgres'
    : process.env.DISABLE_FILE_PERSIST === '1'
      ? 'memory'
      : 'file';

  const server = serve(
    {
      fetch: app.fetch,
      serverOptions: { requestTimeout: 30_000, headersTimeout: 15_000 },
      hostname,
      port,
    },
    (info) => {
      console.log(
        `[agent-admin-api] Hono server listening on http://${info.address}:${info.port} (storage: ${storage})`,
      );
      const publicWebUrl = process.env.PUBLIC_WEB_URL?.trim();
      const publicApiUrl = process.env.PUBLIC_API_URL?.trim();
      if (publicWebUrl || publicApiUrl) {
        if (publicWebUrl) {
          console.log(`[agent-admin-api] Frontend (Web) : ${publicWebUrl}`);
        }
        if (publicApiUrl) {
          console.log(`[agent-admin-api] Backend  (API) : ${publicApiUrl}`);
          console.log(`[agent-admin-api] Health Check   : ${publicApiUrl}/health`);
        }
      }
    },
  );

  let closing = false;
  const shutdown = (signal: string) => {
    if (closing) return;
    closing = true;
    console.log(`[agent-admin-api] Received ${signal}, shutting down gracefully...`);
    server.close((error) => {
      void closePool()
        .then(() => {
          if (error) throw error;
        })
        .catch((shutdownError: unknown) => {
          console.error('[agent-admin-api] Shutdown failed:', shutdownError);
          process.exitCode = 1;
        });
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

void bootstrap().catch((error: unknown) => {
  console.error('[agent-admin-api] Failed to start server:', error);
  process.exit(1);
});
