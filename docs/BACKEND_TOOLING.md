# 后端开发工具

## 生成 JWT 签名密钥

在仓库根目录运行 `pnpm key:generate`。命令将随机生成的 32 字节密钥写入 `.env` 的 `JWT_SECRET`，保留其余配置。命令输出只包含文件名。

已有密钥时，使用 `pnpm key:generate --rotate` 显式轮换。所有 API 实例需要使用同一个新密钥并重启，已有 JWT 会失效。可使用 `--file <path>` 指定其他环境文件。

## 生成 CRUD 资源

```bash
pnpm make:crud order-items --dry-run
pnpm make:crud order-items
pnpm db:migrate
```

生成器接受复数资源名，格式为小写 kebab-case。它创建共享 Zod 契约、Hono 资源注册模块和独立的 PostgreSQL 迁移，同时将四种操作权限注册到 Casbin 的权限目录。每个资源有独立的数据表。本地 JSON 模式也可使用生成的 API。

生成后可以在 `/api/v1/openapi.json` 查看接口。默认 API 包含以下操作。

| 操作     | 路径                                                               |
| -------- | ------------------------------------------------------------------ |
| 查询列表 | `GET /api/v1/system/order-items?page=1&pageSize=20&keyword=sample` |
| 读取详情 | `GET /api/v1/system/order-items/:id`                               |
| 新建     | `POST /api/v1/system/order-items`                                  |
| 更新     | `PUT /api/v1/system/order-items/:id`                               |
| 删除     | `DELETE /api/v1/system/order-items/:id`                            |

请求内容从 `{"name":"Sample"}` 起步，记录返回 `id`、`data`、`createdAt` 和 `updatedAt`。通过编辑生成的共享契约添加业务字段。生成器针对服务端 API，React 页面可按组件手册使用相同的数据契约。新权限默认由超级管理员持有，其他角色由管理员按需授予。

## 队列、Worker 和定时任务

队列保存待执行任务。Worker 是独立的消费进程。业务侧可用 `openJobQueue()` 入队，`pnpm worker:start` 执行，`pnpm jobs:status` 按 ID 查看状态。普通 API 开发和部署可以保持队列未配置。

| `QUEUE_DRIVER` | 后端              | 连接配置                                                                                  |
| -------------- | ----------------- | ----------------------------------------------------------------------------------------- |
| `postgres`     | pg-boss           | `QUEUE_DATABASE_URL`，留空时使用 `DATABASE_URL`。首次启动由 pg-boss 初始化其专用 schema。 |
| `redis`        | BullMQ 和 ioredis | `REDIS_URL`，支持 `redis://` 和 `rediss://`。Redis 应启用持久化并使用 `noeviction`。      |

```bash
QUEUE_DRIVER=postgres pnpm worker:start
```

在另一个使用同一队列配置的终端入队并查询返回的 ID。

```bash
QUEUE_DRIVER=postgres pnpm jobs:enqueue ping '{"message":"hello"}'
QUEUE_DRIVER=postgres pnpm jobs:enqueue ping '{"message":"later"}' --delay-ms 1000
QUEUE_DRIVER=postgres pnpm jobs:status <job-id>
```

队列库负责保存任务、延迟、重试和 Cron 调度。默认每个失败的任务最多执行三次，Worker 默认并发为 2，可通过 `QUEUE_CONCURRENCY` 修改。任务有可能被重复投递，涉及支付、邮件或其他外部副作用时，处理函数应使用业务幂等键。

已配置业务 PostgreSQL 时，Worker 默认每天按 `JOB_TIMEZONE` 的 03:15 入队 `prune-expired-auth`，清理过期会话和登录限流记录。默认时区是 UTC。使用 `AUTH_PRUNE_CRON` 修改 Cron，或设置为 `off` 取消这个计划。新增任务从 [任务注册表](../server/jobs/registry.ts) 开始，新增 Cron 计划从 [Worker 入口](../server/jobs/worker.ts) 开始。

### Docker Compose

PostgreSQL 队列复用现有 PostgreSQL 服务。

```bash
docker compose -f docker-compose.yml -f docker-compose.jobs.yml --profile jobs up -d --build
```

Redis 队列启用额外的 Redis 服务。

```bash
QUEUE_DRIVER=redis docker compose -f docker-compose.yml -f docker-compose.jobs.yml --profile jobs --profile redis up -d --build
```

生产环境将第一个 Compose 文件换为 `docker-compose.prod.yml`。接入托管 Redis 时设置 `REDIS_URL`，省略 `redis` profile。Compose 自带的 Redis 保留在容器内网并启用 AOF，可通过 `REDIS_PASSWORD` 和对应的 `REDIS_URL` 配置认证。使用独立 PostgreSQL 队列库时，为其提供允许管理专用 schema 的连接账号。

健康探针、指标采集、告警规则和管理审计查询见 [审计与 Worker 运维](PRODUCTION_OBSERVABILITY.md)。

## PostgreSQL 读写分离

`DATABASE_URL` 配置主库，`DATABASE_READ_URL` 可选配置已有读副本。副本的连接池大小由 `PG_READ_POOL_MAX` 控制。读副本由部署环境提供和维护。

配置副本后，菜单、部门、字典类型和脚手架资源的列表接口会使用只读事务查询副本，副本查询失败时回退主库。允许短暂的复制延迟。需要立即读到刚提交的数据时，可发送 `X-Read-Consistency: primary`。JWT 会话检查、Casbin 授权、资源详情、所有写操作和迁移仍使用主库。没有配置副本时，全部请求继续使用主库。
