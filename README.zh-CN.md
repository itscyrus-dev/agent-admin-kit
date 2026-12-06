<div align="center">

# Agent Admin Kit

**面向 AI Agent 的全栈企业级管理后台模板** —— 基于 **React 19 + Vite 8 + Tailwind CSS v4 + shadcn/ui**（`web/`）、**HonoJS + JWT + Casbin RBAC**（`server/`）与端到端 **TypeScript & Zod 共享契约**（`shared/`），内置面向多模型的权威规范文档（[`AGENTS.md`](AGENTS.md)）与自动化防跑偏门禁。

<p>
  <a href="https://github.com/itscyrus-dev/agent-admin-kit/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/itscyrus-dev/agent-admin-kit/ci.yml?branch=main&logo=github&label=CI" alt="CI" /></a>
  <a href="https://nodejs.org/"><img src="https://img.shields.io/badge/Node.js-22%2B-339933?logo=nodedotjs&logoColor=white" alt="Node.js 22+" /></a>
  <a href="https://pnpm.io/"><img src="https://img.shields.io/badge/pnpm-11-F69220?logo=pnpm&logoColor=white" alt="pnpm 11" /></a>
  <a href="https://react.dev/"><img src="https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white" alt="React 19" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5.9" /></a>
  <a href="https://hono.dev/"><img src="https://img.shields.io/badge/Hono-4-E36002?logo=hono&logoColor=white" alt="Hono 4" /></a>
  <a href="https://tailwindcss.com/"><img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-18181B" alt="MIT License" /></a>
</p>

<p>
  <a href="README.md">English</a> · <strong>简体中文</strong>
</p>

<p>
  <a href="#如何交给-ai-使用">如何交给 AI 使用</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#常用脚本与开发检查">开发检查</a> ·
  <a href="AGENTS.md">AI 规范文档</a> ·
  <a href="docs/COMPONENT_KIT.md">组件手册</a> ·
  <a href="#restful-api-接口契约">接口契约</a>
</p>

</div>

专为「无需人工手写代码、交由 AI Agent 协作交付」设计：让不同大模型在扩展页面、接口与权限时保持视觉统一、边界清晰、代码质量可控，避免页面样式错乱或架构退化。

## 如何交给 AI 使用

无需自己通读全部代码或手动配置环境。支持 **Claude Code、Cursor、Antigravity、Codex、GitHub Copilot** 等主流 AI 编程工具，只需 3 步：

1. **打开 AI 编程工具**（直接在空目录打开，或先克隆本仓库后在项目目录打开）。
2. **复制下面整段提示词发给 AI**，把最后一行替换成你想开发的业务需求即可。
3. **等待 AI 自动完成**：拉取并初始化环境、按规范完成全栈编码、通过 `pnpm check && pnpm build` 门禁检查并启动预览。

> 点击右上角直接复制整段丢给 AI：

```text
请使用开源全栈后台模板 https://github.com/itscyrus-dev/agent-admin-kit 帮我开发管理后台项目：

1. 如果当前目录还没有该项目代码，请先克隆仓库并执行 pnpm install 安装依赖；如果已经在项目目录中，请先检查依赖和本地环境是否就绪。
2. 编写任何代码前，必须先完整阅读仓库根目录的 AGENTS.md 和 docs/COMPONENT_KIT.md，严格遵守其中的目录边界（shared / server / web）、语义化设计 Token、组件复用规范（优先使用 @/components/kit 与 @/components/ui）、Casbin RBAC 权限控制与中英文 i18n 一致性要求。
3. 初始化正式业务项目时：（a）如果我需要去掉内置案例页面，先执行 `pnpm clean:demos`（仅删除演示案例，完整保留系统管理与组件库）；（b）根据我的偏好选定一套固定外观（主题模式、配色、圆角、字体大小、深色侧栏/顶栏），写入 `web/src/lib/appPreferences.ts` 并将 `enablePreferencesDrawer` 设为 `false`（或通过 `pnpm clean:demos --brand "..." --palette ... --radius ... --font-size ... --lock-preferences` 一步完成），让正常使用时直接应用固定外观、隐藏设置抽屉。
4. 严禁写死颜色值或 Tailwind 原色类、严禁使用原生 table/select/textarea/alert/confirm、严禁引入 lucide-react 或绕过 web/src/lib/http.ts 直接调用 fetch。
5. 新增或修改业务模块时，按「shared 共享契约 -> server 路由、Casbin 权限与数据库迁移 -> web 接口服务与中英文 i18n -> 页面组件与侧边栏路由挂载」的顺序交付完整全栈闭环。
6. 每次完成改动后，必须执行 pnpm check && pnpm build，确保类型检查、ESLint、代码格式、架构规范门禁与测试全部通过，然后启动服务供我预览。

请先确认项目环境已就绪，然后严格按以上规范帮我实现以下需求：
[在这里写你的业务需求与外观偏好，例如：清理演示案例，固定为钴蓝主题 + 0.5rem 圆角 + 14px 字体，并新增一个带筛选、服务端分页、CSV 导出、新建/编辑抽屉和权限控制的「订单管理」全栈模块]
```

## 面向 AI Agent 的工程体系

- **单一权威规范源（[`AGENTS.md`](AGENTS.md)）**：集中定义前后端模块无环依赖边界、语义视觉 Token（`web/src/index.css` 与 `web/src/lib/themePalettes.ts`）、壳层布局与动效规则、公共组件复用矩阵、Hono/Casbin 接口契约、TypeScript/ESLint 质量标准以及 5 步标准交付工作流。
- **主流 AI 工具轻量入口**：[`CLAUDE.md`](CLAUDE.md)（Claude Code）、[`GEMINI.md`](GEMINI.md)（Gemini CLI / Antigravity）、[`.github/copilot-instructions.md`](.github/copilot-instructions.md)（GitHub Copilot）与 [`.cursor/rules/project.mdc`](.cursor/rules/project.mdc)（Cursor）均无条件指向 `AGENTS.md`，消除多工具间的规则冲突。
- **自动化防跑偏门禁（`pnpm check:conventions` & `pnpm test`）**：[`scripts/check-ai-conventions.ts`](scripts/check-ai-conventions.ts) 基于 TypeScript AST 与静态规则自动校验设计 Token 合规性、禁止裸调 `fetch`/浏览器弹窗/`lucide-react`/原生 HTML 表格、模块无环依赖、零显式 `any`、统一响应包装、中英文 i18n 键对称性及规范路径有效性，配套 [`tests/ai-conventions.test.ts`](tests/ai-conventions.test.ts) 与 GitHub Actions CI 强制执行。

## 核心特性

- **全栈单仓架构（`web/` + `server/` + `shared/`）**：前后端通过 `@shared/*` 共享同一套 TypeScript 类型与 Zod 校验契约。
- **HonoJS REST API 与统一响应封装**：所有接口统一返回 `{ code, message, error, data }`，结合 `zValidator` + `zodErrorHook` 与结构化错误码（[`shared/api.ts`](shared/api.ts)）。
- **JWT 双令牌鉴权（`hono/jwt`）**：浏览器通过 HttpOnly Cookie 保存刷新令牌，生产环境要求 Secure。API 客户端可继续使用 JSON 双令牌。浏览器支持合并并发刷新、自动重试和退出吊销。
- **真 Casbin RBAC 权限控制**：
  - 后端 [`server/lib/casbin.ts`](server/lib/casbin.ts) 运行实时 Casbin `Enforcer`（支持 `keyMatch2` 资源匹配与 `role:super` 通配），在受保护业务路由上通过 `casbinGuard(obj, act)` 强校验。
  - 在**角色与权限**中修改角色权限后实时同步 Casbin 策略并刷新在线权限。
  - 前端 [`<AccessControl>`](web/src/auth/AccessControl.tsx) 与 [`useAccess()`](web/src/auth/useAccess.ts) 支持声明式按钮级显隐/禁用控制、菜单过滤与 403 `ForbiddenState` 页面拦截。
- **开箱即用的系统管理模块**：
  - **用户管理**：服务端分页 `DataTable`、部门与状态筛选、CSV 导出、状态切换、新建/编辑抽屉与删除确认。
  - **角色与权限**：角色 CRUD、三态勾选 `PermissionTree` 与实时 Casbin 策略表查看器（`Policies (p)`、`Role Bindings (g)`、`Model`）。
  - **菜单管理**：目录 / 菜单 / 按钮三级权限树表完整 CRUD。
  - **部门管理**：可折叠组织架构树、负责人与成员统计。
  - **数据字典**：主从分栏枚举类型与标签化字典项管理。
- **高复用公共组件套件（`web/src/components/kit/`，详见 [`docs/COMPONENT_KIT.md`](docs/COMPONENT_KIT.md)）**：
  - `SchemaForm`、`KeyValueEditor`（声明式类型安全表单与动态键值编辑器）
  - `DataTable`、`DataTablePagination`、`DataTableColumnSettings`（基于 shadcn/ui Data Table，支持排序、列显隐/固定/拖拽排序与内部固定视口滚动）
  - `CrudSearchForm`、`CrudSearchSelect`（超过单行自动出现展开/收起的搜索表单栏）
  - `ActionGroup`（内置 Casbin 权限校验、确认弹窗与超出自动折叠下拉的行操作组）
  - `CrudModal`、`ConfirmDialog`、`Popconfirm`（支持 Drawer / Dialog 形态、加载态与关闭保护）
  - `PageHeader`、`StatCard`、`CountTo`、`DescriptionList`、`EllipsisText`、`CopyButton` / `CopyableText`、`StatusBadge`
  - `FileUploader`、`PermissionTree`（拖拽多文件上传与三态 RBAC 权限树）
- **演示与交互实验室**：
  - **组件示例**：交互式演示 `FileUploader`、`DataTable`、`CrudModal`、`ConfirmDialog`、`StatusBadge` 与顶层原生 Toast。
  - **权限演示**：支持 `super` / `admin` / `viewer` 角色切换、`<AccessControl>` 显隐与禁用对比、`useAccess()` 能力矩阵、实时 Casbin `enforce(sub, obj, act)` 模拟器与真实后端接口守卫探测。
- **现代壳层、国际化与主题体系**：
  - 可折叠手风琴侧边栏、固定/可关闭多标签页、画布全屏、全局命令面板（`⌘K`）、锁屏（`⌥L`）、中英双语切换、**3 种外观模式（浅色 / 深色 / 跟随系统）+ 12 套内置配色**，以及原生 `popover="manual"` 顶层通知。

## 技术栈

| 层级                  | 技术选型                                                                                                                                                                                                                           |
| :-------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 前端（`web/`）        | [React 19](https://react.dev/) · [Vite 8](https://vite.dev/) · [Tailwind CSS v4](https://tailwindcss.com/) · [shadcn/ui](https://ui.shadcn.com/) · [Radix UI](https://www.radix-ui.com/) · [Tabler Icons](https://tabler.io/icons) |
| 表格与图表            | [shadcn/ui Data Table](https://ui.shadcn.com/docs/components/data-table) · [shadcn/ui Charts](https://ui.shadcn.com/charts) · [Motion](https://motion.dev/)                                                                        |
| 后端（`server/`）     | [HonoJS 4](https://hono.dev/) · `@hono/node-server` · `hono/jwt` · `@hono/zod-validator` · [PostgreSQL (`pg`)](https://www.postgresql.org/)                                                                                        |
| 容器化部署            | [Docker Compose](https://docs.docker.com/compose/)（`postgres:17-alpine` + Node 22 API + Nginx 1.27 SPA 反向代理）                                                                                                                 |
| 权限引擎              | [Casbin](https://casbin.org/)（RBAC 模型 + `keyMatch2`）                                                                                                                                                                           |
| 共享契约（`shared/`） | [TypeScript 5.9](https://www.typescriptlang.org/) · [Zod 4](https://zod.dev/)                                                                                                                                                      |
| 工程与质量门禁        | [pnpm](https://pnpm.io/) · [ESLint 10](https://eslint.org/) · [Prettier](https://prettier.io/) · `tsx` · TypeScript Compiler API + `node:test`                                                                                     |

## 快速开始

### 环境要求

- Node.js 22+
- [pnpm](https://pnpm.io/) 11+（`packageManager`: `pnpm@11.5.1`）

### 安装并本地启动（前端 + 后端）

```bash
pnpm install
cp .env.example .env
pnpm dev
```

`pnpm dev` 会同时启动前后端服务：

- **前端（`web/`）**：`http://127.0.0.1:5173`（自动代理 `/api` → `http://127.0.0.1:4000`）
- **后端 API（`server/`）**：`http://127.0.0.1:4000/api/v1`

### 一键转为极简模板（清理内置演示案例）

仓库默认自带「组件与演示」系列案例页（`web/src/pages/demos/`），方便开发前直观预览组件和图表效果。真正开始业务项目时，只需一条命令即可彻底剥离全部演示页面、演示菜单、演示权限码与演示词条，同时**完整保留** `@/components/kit` 与 `@/components/ui` 全部组件库、仪表盘、系统管理、Casbin RBAC 与 `AGENTS.md` 规范：

```bash
# 仅预览将清理的文件（不修改任何代码）
pnpm clean:demos --dry-run

# 一键清理所有演示页面与路由
pnpm clean:demos

# 可选：一步完成清理演示 + 改品牌名 + 固定主题/配色/圆角/字体并隐藏设置抽屉
pnpm clean:demos \
  --brand "我的管理后台" \
  --theme light \
  --palette cobalt \
  --radius 0.5 \
  --font-size 14 \
  --lock-preferences
```

> **固定全局外观（`web/src/lib/appPreferences.ts`）**：如果想先在界面里直观挑效果，打开右上角「偏好设置」调好主题、配色、圆角与字体后，点击底部**「复制固定配置」**并粘贴到 [`web/src/lib/appPreferences.ts`](web/src/lib/appPreferences.ts)（`enablePreferencesDrawer: false`），即可隐藏设置入口并在首屏直接生效。

### 一键 Docker 启动（PostgreSQL + API + Web）

启动包含 PostgreSQL 17、自动迁移、演示数据、Hono API 和 Vite 前端的开发环境。

```bash
docker compose up -d --build
# 或使用 pnpm 快捷脚本：
pnpm docker:up
```

- **Web 应用（Vite + `/api` 代理）**：`http://127.0.0.1:8080`
- **Hono API 健康检查**：`http://127.0.0.1:4000/api/v1/health`
- **PostgreSQL 17**：`postgresql://postgres:postgres@127.0.0.1:5432/react_admin`

停止容器：`pnpm docker:down`（如需清空数据库卷请执行 `docker compose down -v`）。

### 生产部署

在部署环境设置下列变量。使用环境文件时，可将 `.env.example` 复制为 `.env.production.local`，再填入服务连接配置。生产 Compose 会连接指定的 PostgreSQL 服务。

| 变量                                                | 用途                                                                   |
| --------------------------------------------------- | ---------------------------------------------------------------------- |
| `DATABASE_URL`                                      | PostgreSQL 主库连接地址，使用托管服务提供的 TLS 参数。                 |
| `DATABASE_READ_URL`                                 | 同一数据库的可选只读地址。                                             |
| `QUEUE_DRIVER`、`REDIS_URL`                         | 启用 BullMQ Worker 时设置 `QUEUE_DRIVER=redis` 并填入 Redis 连接地址。 |
| `JWT_SECRET`                                        | 至少 32 字符的随机签名密钥，可用 `openssl rand -hex 32` 生成。         |
| `BOOTSTRAP_ADMIN_EMAIL`、`BOOTSTRAP_ADMIN_PASSWORD` | 初始化管理员的邮箱和至少 16 字符的密码。初始化成功后移除这两个变量。   |
| `BOOTSTRAP_ADMIN_USERNAME`                          | 初始管理员用户名，默认 `owner`。                                       |
| `CORS_ORIGINS`                                      | API 单独运行时可配置，填逗号分隔的跨域浏览器来源。                     |

运行 `docker compose --env-file .env.production.local -f docker-compose.prod.yml up -d --build` 启动 API 和 Web。需要 Worker 时，在 `up` 前加上 `-f docker-compose.jobs.yml --profile jobs`。生产环境经 Nginx 同源发布 Web 和 API，默认端口为 `WEB_PORT=8080`。在入口代理配置 HTTPS。如果经过负载均衡器，在 Nginx 配置可信入口地址以识别实际来源。 [部署和登录配置](docs/BACKEND_TOOLING.md)

升级时，仍使用原始演示密码的种子账号会被停用。如果现有部署缺少已设置独立密码的超级管理员，升级前请配置初始管理员。旧 JWT 需要重新登录。旧上传记录保留元数据，之前未保存的文件正文需要重新上传。

### 后端开发工具

使用 `pnpm key:generate` 生成 JWT 密钥，使用 `pnpm make:crud order-items` 生成后端 CRUD。后台任务可选 BullMQ + Redis 或 pg-boss + PostgreSQL，支持独立 Worker、定时调度和可选的 PostgreSQL 读副本。 [后端开发工具](docs/BACKEND_TOOLING.md)

### 数据库迁移（`server/db/migrations/`）

版本化 SQL 迁移位于 [`server/db/migrations/`](server/db/migrations/)，由 `schema_migrations` 表追踪执行记录：

- 当配置 `DATABASE_URL` 时（包含 Docker 环境），服务启动会自动在事务中执行待迁移脚本（`AUTO_MIGRATE=1`），并初始化角色、菜单及管理员。开发演示模式会额外写入示例账号和内容。
- 手动执行迁移：

```bash
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/react_admin pnpm db:migrate
```

- 本地开发未配置 `DATABASE_URL` 时，后端使用原子写入的本地 JSON（`data/store.json`）。该模式适用于单个本地 API 进程。写入失败会返回错误，损坏的文件会被保留以便恢复。

### 内置演示账号

开发命令为新库启用演示数据。可以设置 `DEMO_MODE=0` 并初始化自己的管理员。

| 账号     | 密码     | Casbin 角色   | 权限范围                                                                      |
| :------- | :------- | :------------ | :---------------------------------------------------------------------------- |
| `super`  | `123456` | `role:super`  | 超级管理员（完整权限）                                                        |
| `admin`  | `123456` | `role:admin`  | 按授权管理访客账号、部门、字典和上传记录                                      |
| `viewer` | `123456` | `role:viewer` | 只读访客（可查看概览、分析、用户、部门、字典、组件与权限演示；角色/菜单 403） |

## 常用脚本与开发检查

| 命令                     | 说明                                                                                 |
| :----------------------- | :----------------------------------------------------------------------------------- |
| `pnpm dev`               | 并行启动 Hono API（`:4000`）与 Vite 前端（`:5173`）                                  |
| `pnpm dev:api`           | 监听模式启动后端服务（使用开发配置）                                                 |
| `pnpm dev:web`           | 启动 Vite 前端开发服务（`web/`）                                                     |
| `pnpm start:api`         | 单次启动 Hono 后端服务（使用生产配置）                                               |
| `pnpm db:migrate`        | 执行 `server/db/migrations/` 中尚未应用的 PostgreSQL 迁移                            |
| `pnpm docker:up`         | 构建并启动 PostgreSQL、API 与 Web 容器                                               |
| `pnpm docker:down`       | 停止并移除 Docker Compose 容器                                                       |
| `pnpm docker:logs`       | 实时查看容器聚合日志                                                                 |
| `pnpm typecheck`         | 全仓严格 TypeScript 类型检查（`web/src`、`server`、`shared`、`scripts`、`tests`）    |
| `pnpm lint`              | 全仓 ESLint 检查                                                                     |
| `pnpm lint:fix`          | 自动修复可修复的 ESLint 问题                                                         |
| `pnpm format`            | 使用 Prettier 格式化全仓代码                                                         |
| `pnpm format:check`      | 校验代码格式一致性                                                                   |
| `pnpm check:conventions` | 运行 AI 设计 Token、层级边界、i18n 对称性、响应封装与规范完整性自动化门禁            |
| `pnpm clean:demos`       | 一键清理内置演示页面与路由转为极简模板（支持 `--dry-run` 与 `--brand "名称"`）       |
| `pnpm release:notes`     | 根据 Git 提交历史生成全英文结构化 Release Notes 与 `changes.json`                    |
| `pnpm test`              | 运行自动化规范与发版日志单元测试（`tests/*.test.ts`）                                |
| `pnpm check`             | 完整质量门禁（`typecheck` + `lint` + `format:check` + `check:conventions` + `test`） |
| `pnpm build`             | 构建前端生产包到 `dist/`                                                             |
| `pnpm preview`           | 本地预览生产构建产物                                                                 |

## RESTful API 接口契约

所有后端接口均挂载于 `/api/v1`，业务 JSON 响应使用 [`shared/api.ts`](shared/api.ts) 定义的统一格式。

```json
{
  "code": 0,
  "message": "OK",
  "error": null,
  "data": {
    "items": [],
    "total": 14,
    "page": 1,
    "pageSize": 10,
    "totalPages": 2
  }
}
```

### 核心接口一览

- **OpenAPI 3.1** 提供给 Agent 和客户端生成工具，访问 `GET /api/v1/openapi.json`。
- **健康探针** 使用 `GET /api/v1/health/live` 检查进程存活，`GET /api/v1/health` 检查存储就绪。存储不可用时就绪接口返回 HTTP 503。
- **下载** 对新上传记录的 `url` 发送带令牌的请求，会以附件形式返回原始文件。元数据接口继续返回 JSON。
- **认证鉴权**：`POST /api/v1/auth/login`、`POST /api/v1/auth/refresh`、`POST /api/v1/auth/logout`、`GET /api/v1/auth/me`
- **系统用户**：`GET / POST / PUT /:id / PATCH /:id/status / DELETE /:id` → `/api/v1/system/users`
- **角色与 Casbin 策略**：`GET / POST / PUT /:id / DELETE /:id` 及 `GET / PUT /:id/policies` → `/api/v1/system/roles`
- **系统菜单**：`GET (?tree=1) / POST / PUT /:id / DELETE /:id` → `/api/v1/system/menus`
- **组织部门**：`GET (?tree=1) / POST / PUT /:id / DELETE /:id` → `/api/v1/system/departments`
- **数据字典**：字典类型与 `/:code/items` 增删改查 → `/api/v1/system/dicts`
- **RBAC 实验室**：`GET /api/v1/rbac/policies` 和 `POST /api/v1/rbac/enforce` 均需 `system:rbac:inspect`。
- **文件上传**：`GET / GET /:id / POST (multipart) / DELETE /:id` → `/api/v1/uploads`
- **仪表盘数据**：`GET /api/v1/dashboard/workspaces`、`GET /api/v1/dashboard/snapshot`

## 按钮级 Casbin 权限用法

```tsx
import { AccessControl, useAccess } from '@/auth';

// 声明式隐藏或禁用按钮
<AccessControl code="system:user:delete" mode="disable">
  <Button variant="destructive">删除用户</Button>
</AccessControl>;

// 编程式权限判断
const { hasPermission, hasRole } = useAccess();
const canExport = hasPermission('system:user:export');
```

## 目录结构

```text
├── AGENTS.md                        # 权威 AI 工程与设计规范（SSOT）
├── CLAUDE.md                        # Claude Code 入口 -> AGENTS.md
├── GEMINI.md                        # Gemini / Antigravity 入口 -> AGENTS.md
├── .cursor/rules/project.mdc        # Cursor alwaysApply 规则 -> AGENTS.md
├── .github/
│   ├── copilot-instructions.md      # GitHub Copilot 入口 -> AGENTS.md
│   ├── release.yml                  # GitHub 英文 Release 分类配置
│   ├── ISSUE_TEMPLATE/              # Bug 反馈与功能建议表单
│   ├── PULL_REQUEST_TEMPLATE.md     # PR 自查清单（含 AGENTS.md 与 pnpm check）
│   └── workflows/
│       ├── ci.yml                   # GitHub Actions CI（类型/规范/测试/构建）
│       └── release.yml              # 推送 v* 标签自动生成英文 Release 与 changes.json
├── scripts/
│   ├── check-ai-conventions.ts      # 样式、边界、i18n 与规范完整性自动化校验
│   └── generate-release-notes.ts    # 全英文结构化发版说明与 changes.json 生成器
├── tests/
│   ├── ai-conventions.test.ts       # 正反用例规范与结构门禁测试
│   └── release-notes.test.ts        # 发版日志分类与渲染单元测试
├── web/                             # React 19 + Vite 8 + Tailwind v4 前端应用
├── server/                          # HonoJS + JWT + Casbin + PostgreSQL 后端服务
├── shared/                          # 前后端共享 TypeScript 类型与 Zod 契约（@shared/*）
├── docker/                          # api.Dockerfile、web.Dockerfile、nginx.conf
├── docker-compose.yml               # 一键启动 PostgreSQL 17 + Hono API + Nginx Web
├── CONTRIBUTING.md                  # 贡献指南与 AI 协作 PR 规范
├── CODE_OF_CONDUCT.md               # 社区行为准则（Contributor Covenant v2.1）
├── SECURITY.md                      # 安全策略与漏洞披露流程
├── README.md                        # 英文说明文档
├── README.zh-CN.md                  # 简体中文说明文档
└── LICENSE                          # MIT 开源协议
```

## 后端验证

`pnpm test` 包含 Hono API 测试。需要验证 PostgreSQL 提交、回滚和扩展表数据时，将 `TEST_DATABASE_URL` 指向测试数据库。测试账号需要有创建 schema 的权限，测试会创建并清理独立的 schema。CI 为这些测试提供 PostgreSQL 17。

## 快捷键

| 快捷键          | 功能                       |
| :-------------- | :------------------------- |
| `⌘K` / `Ctrl+K` | 打开 / 关闭全局命令面板    |
| `⌥L` / `Alt+L`  | 锁定工作区屏幕             |
| `Esc`           | 关闭当前弹层或退出画布全屏 |

## 开源社区与贡献

- [贡献指南（CONTRIBUTING.md）](CONTRIBUTING.md)
- [行为准则（CODE_OF_CONDUCT.md）](CODE_OF_CONDUCT.md)
- [安全策略（SECURITY.md）](SECURITY.md)

## 开源协议

[MIT](LICENSE)
