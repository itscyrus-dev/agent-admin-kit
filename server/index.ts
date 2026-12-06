import { serve } from '@hono/node-server';
import { app } from '@server/app';
import { closePool } from '@server/db/pool';
import { getCasbinEnforcer } from '@server/lib/casbin';
import { repository } from '@server/store/repository';

const hostname = process.env.HOST?.trim() || '127.0.0.1';
const port = Number(process.env.PORT) || 4000;

async function bootstrap() {
  const initResult = await repository.initialize();
  await getCasbinEnforcer();

  const server = serve(
    {
      fetch: app.fetch,
      hostname,
      port,
    },
    (info) => {
      console.log(
        `[agent-admin-api] Hono server listening on http://${info.address}:${info.port} (storage: ${initResult.storage})`,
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

  const shutdown = (signal: string) => {
    console.log(`[react-admin-api] Received ${signal}, shutting down gracefully...`);
    server.close(() => {
      void repository
        .flushPendingPersist()
        .then(() => closePool())
        .finally(() => process.exit(0));
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

void bootstrap().catch((error: unknown) => {
  console.error('[react-admin-api] Failed to start server:', error);
  process.exit(1);
});
