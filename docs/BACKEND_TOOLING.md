# 后端开发工具

## Server 模块入口

| 要修改的内容       | 入口                                                                                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------- |
| 系统管理 HTTP 接口 | `server/routes/system.ts`，按用户、角色、部门、菜单、字典和审计分组                                      |
| 业务规则与数据读写 | `server/services/` 和 `server/store/` 中同名模块。事务和审计提交由 `server/store/repository.ts` 统一处理 |
| 初始账号与演示数据 | `server/store/seed.ts` 处理初始化，`server/store/seeds/` 保存各领域的初始记录                            |
| PostgreSQL 持久化  | `server/db/store/read.ts` 读取快照，`server/db/store/write.ts` 按既有顺序保存变更                        |
| OpenAPI            | `server/lib/openapi/paths.ts` 声明接口，`schemas.ts` 定义响应结构，`operations.ts` 生成文档条目          |
| 队列与 Worker      | `server/jobs/queue.ts` 提供统一队列接口，`server/jobs/drivers/` 实现 Redis 和 PostgreSQL 适配            |

运行 `pnpm check:conventions` 可检查目录边界和 Server 源码文件大小。TypeScript 和 SQL 文件须少于 1,000 行。

## 生成 JWT 签名密钥

在仓库根目录运行 `pnpm key:generate`。命令将随机生成的 32 字节密钥写入 `.env` 的 `JWT_SECRET`，保留其余配置。命令输出只包含文件名。

已有密钥时，使用 `pnpm key:generate --rotate` 显式轮换。所有 API 实例需要使用同一个新密钥并重启，已有 JWT 会失效。可使用 `--file <path>` 指定其他环境文件。

## 生成 CRUD 资源

内置系统管理接口集中在 `server/routes/system.ts`。用户、角色、部门、菜单、字典和审计在文件中各有一组路由，业务规则在 `server/services/`。

```bash
pnpm make:crud order-items --dry-run
pnpm make:crud order-items
pnpm db:migrate
```

生成器接受复数资源名，格式为小写 kebab-case。以 `order-items` 为例，按以下路径开发。

| 文件                                          | 职责                                                      |
| --------------------------------------------- | --------------------------------------------------------- |
| `shared/generated/order-items.ts`             | 用 Zod 定义字段和输入校验。                               |
| `server/services/order-items.ts`              | 添加资源规则。可以复用默认 Service 并覆盖需要定制的操作。 |
| `server/generated/order-items.ts`             | 把字段契约和 Service 接到共享的 Hono 路由。               |
| `server/db/migrations/*_crud_order_items.sql` | 创建该资源的 PostgreSQL 数据表。                          |

生成器同时将四种操作权限登记到 Casbin 权限目录。共享路由负责校验、权限、审计和响应，共享存储支持 PostgreSQL 和本地 JSON。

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

生产环境使用托管 PostgreSQL 和 Redis 时，在部署环境填入 `DATABASE_URL` 和 `REDIS_URL`，设置 `QUEUE_DRIVER=redis`。如果已有 PostgreSQL 读副本，填入同一业务数据库的只读连接地址 `DATABASE_READ_URL`。使用服务商提供的 TLS 连接设置。以下示例从 `.env.production.local` 读取变量。

```bash
docker compose --env-file .env.production.local \
  -f docker-compose.prod.yml -f docker-compose.jobs.yml \
  --profile jobs up -d --build
```

生产 Compose 通过 `DATABASE_URL` 连接主库。需要由 Compose 启动 PostgreSQL 时，额外使用 `-f docker-compose.postgres.yml`，设置独立的 `POSTGRES_PASSWORD`，并将 `DATABASE_URL` 指向容器网络的 `postgres:5432`。要启动 Compose 内置 Redis，启用 `redis` profile。它在容器内网运行并启用 AOF，可通过 `REDIS_PASSWORD` 和相应的 `REDIS_URL` 配置认证。使用独立 PostgreSQL 队列库时，为其提供允许管理专用 schema 的账号。

### Web 入口和登录

- 在入口配置 HTTPS，Web 与 `/api/v1` 使用同一个域名和端口。浏览器的刷新令牌存放在 `HttpOnly`、`SameSite=Strict` Cookie 中，生产环境还要求 `Secure`。升级前已经登录的浏览器可能需要重新登录一次。自动化客户端继续使用登录响应中的 JSON `refreshToken`，并把它放在刷新或退出请求的 JSON 请求体中。
- Nginx 会通过 Docker DNS 重新解析 API 地址。单实例 API 重建期间可能短暂返回 502。API 恢复后，即使 Web 容器未重启，代理也能恢复。Web 的 Docker 健康检查走 `/api/v1/health`，可验证代理和数据库是否就绪。`/healthz` 用于探测 Nginx 进程。
- 登录入口按 IP 限速，默认每秒 1 次，允许额外突发 20 次。API 用 PostgreSQL 按提交的账号标识共享计数，每分钟允许 10 次，超限返回 429 和 `Retry-After`。若在 Nginx 前部署负载均衡器，需把仅包含可信入口地址及其转发头设置的 `.conf` 文件只读挂载到 Web 容器的 `/etc/nginx/trusted-ingress/`。例如使用实际入口的地址设置 `set_real_ip_from`，设定入口覆盖的 `real_ip_header`，并让 Web 端口仅对入口开放。直接部署 API 时，在公开的入口配置按来源限流。
- 完整 Casbin 策略和权限模拟接口需要 `system:rbac:inspect`。超级管理员拥有该权限。需要委派时，由超级管理员通过角色策略接口为目标角色显式授予。

健康探针、指标采集、告警规则和管理审计查询见 [审计与 Worker 运维](PRODUCTION_OBSERVABILITY.md)。

## PostgreSQL 读写分离

`DATABASE_URL` 配置主库，`DATABASE_READ_URL` 可选配置已有读副本。副本的连接池大小由 `PG_READ_POOL_MAX` 控制。读副本由部署环境提供和维护。

配置副本后，菜单、部门、字典类型和脚手架资源的列表接口会使用只读事务查询副本，副本查询失败时回退主库。允许短暂的复制延迟。需要立即读到刚提交的数据时，可发送 `X-Read-Consistency: primary`。JWT 会话检查、Casbin 授权、资源详情、所有写操作和迁移仍使用主库。没有配置副本时，全部请求继续使用主库。
