# 审计与 Worker 运维

在生产环境中，API 和 Worker 的 `DATABASE_URL` 指向同一个业务 PostgreSQL 主库。升级时先执行 `pnpm db:migrate`，再更新 API 和 Worker。迁移 003 创建审计表和 Cron 状态表。使用 Compose 任务配置时，Worker 等待 API 就绪，API 可通过 `AUTO_MIGRATE=1` 执行迁移。

## 管理操作审计

`GET /api/v1/system/audit-logs` 需要 JWT 和 Casbin 的 `system:audit:read` 权限。超级管理员默认可访问，可按职责向其他角色授予该权限。接口从主库读取，按时间倒序返回，可按操作者、资源 ID、动作、结果、请求 ID 和时间范围组合筛选。

```http
GET /api/v1/system/audit-logs?action=role.permissions.update&outcome=succeeded&page=1&pageSize=20
```

可选参数包括 `actorId`、`targetId`、`action`、`outcome`、`requestId`、`from`、`to`、`page` 和 `pageSize`。时间范围使用 Unix 毫秒时间戳。结果包含操作者、操作、目标、HTTP 状态码和请求 ID。角色、权限、用户状态变更带有前后值。密码重置只记标记，用户导出只记返回条数。请求体、文件内容、密码和令牌均省略。

审计涵盖用户、角色、部门、菜单、字典、文件上传及脚手架资源的管理写操作，以及用户列表的当前页导出。成功记录与业务写入同事务提交。已识别操作者的拒绝和失败在业务回滚后单独写入，若写入失败，API 日志会记录请求 ID 和动作。应用仅提供查询接口，数据库保留期限由部署方决定。

## Worker 健康与指标

启动方式和两个队列驱动的连接参数见 [后端开发工具](BACKEND_TOOLING.md#队列worker-和定时任务)。Worker 的监控端口独立于 API。直接运行时默认监听 `127.0.0.1:9465`，可用 `WORKER_MONITOR_HOST` 和 `WORKER_MONITOR_PORT` 配置。Compose 将监控监听在容器网络，供健康检查和 Prometheus 使用。

| 路径            | 用途                                                                                      |
| --------------- | ----------------------------------------------------------------------------------------- |
| `/health/live`  | 确认 Worker 的 HTTP 监听可响应。                                                          |
| `/health/ready` | 队列可访问且 Worker 可消费、Cron 状态可读时返回 200。探测失败、状态过期或退出时返回 503。 |
| `/metrics`      | Prometheus 指标。部署时仅允许探针和采集器从私有网络访问。                                 |

指标包含 Worker 心跳、就绪状态、等待中与延迟任务、进行中任务、队列保留的最终失败、各类任务的执行次数和耗时，以及每个 Cron 的下次计划时间、最近一次成功时间与逾期状态。pg-boss 的队列计数按其内置统计周期更新。多个 Worker 副本的队列计数反映同一共享队列。

Cron 成功状态按队列驱动、命名空间和计划 ID 存入业务 PostgreSQL，即使队列本身使用 Redis。重启后继续使用同一状态。修改表达式或时区会开启新的计时周期。最迟应成功的计划轮次超过宽限仍无成功记录时，逾期指标置为 1。宽限默认 120 秒，通过 `WORKER_CRON_GRACE_SECONDS` 设置。

## Prometheus 告警

将 [告警规则](../ops/prometheus/worker-alerts.yml) 加入 Prometheus 的规则目录。示例假定采集器和 Worker 位于同一私有网络，多个实例可使用服务发现逐个采集。

```yaml
rule_files:
  - /etc/prometheus/rules/worker-alerts.yml
scrape_configs:
  - job_name: agent-admin-worker
    scrape_interval: 15s
    static_configs:
      - targets: ['worker:9465']
```

默认规则覆盖 Worker 失联或停止消费、就绪队列积压、最终失败任务、Cron 逾期和 Cron 成功状态落库故障。失败任务告警会持续到任务被处理或其保留期结束。配置 Prometheus 的 Alertmanager 目标与接收渠道后，告警才能投递。按环境调整积压阈值和通知路由。未启用 Worker 的环境可以省略这组规则。 [Prometheus 告警规则](https://prometheus.io/docs/prometheus/latest/configuration/alerting_rules/)
