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
  <a href="#快速开始">快速开始</a> ·
  <a href="#常用脚本与开发检查">开发检查</a> ·
  <a href="AGENTS.md">AI 规范文档</a> ·
  <a href="#restful-api-接口契约">接口契约</a> ·
  <a href="#自动发版与变更日志">自动发版</a>
</p>

</div>

专为「无需人工手写代码、交由 AI Agent 协作交付」设计：让不同大模型在扩展页面、接口与权限时保持视觉统一、边界清晰、代码质量可控，避免页面样式错乱或架构退化。

## 面向 AI Agent 的工程体系

- **单一权威规范源（[`AGENTS.md`](AGENTS.md)）**：集中定义前后端模块无环依赖边界、语义视觉 Token（`web/src/index.css` 与 `web/src/lib/themePalettes.ts`）、壳层布局与动效规则、公共组件复用矩阵、Hono/Casbin 接口契约、TypeScript/ESLint 质量标准以及 5 步标准交付工作流。
- **主流 AI 工具轻量入口**：[`CLAUDE.md`](CLAUDE.md)（Claude Code）、[`GEMINI.md`](GEMINI.md)（Gemini CLI / Antigravity）、[`.github/copilot-instructions.md`](.github/copilot-instructions.md)（GitHub Copilot）与 [`.cursor/rules/project.mdc`](.cursor/rules/project.mdc)（Cursor）均无条件指向 `AGENTS.md`，消除多工具间的规则冲突。
- **自动化防跑偏门禁（`pnpm check:conventions` & `pnpm test`）**：[`scripts/check-ai-conventions.ts`](scripts/check-ai-conventions.ts) 基于 TypeScript AST 与静态规则自动校验设计 Token 合规性、禁止裸调 `fetch`/浏览器弹窗/`lucide-react`/原生 HTML 表格、模块无环依赖、零显式 `any`、统一响应包装、中英文 i18n 键对称性及规范路径有效性，配套 [`tests/ai-conventions.test.ts`](tests/ai-conventions.test.ts) 与 GitHub Actions CI 强制执行。

## 核心特性

- **全栈单仓架构（`web/` + `server/` + `shared/`）**：前后端通过 `@shared/*` 共享同一套 TypeScript 类型与 Zod 校验契约。
- **HonoJS REST API 与统一响应封装**：所有接口统一返回 `{ code, message, error, data }`，结合 `zValidator` + `zodErrorHook` 与结构化错误码（[`shared/api.ts`](shared/api.ts)）。
- **JWT 双令牌鉴权（`hono/jwt`）**：支持 Access / Refresh Token（`HS256`）、[`web/src/lib/http.ts`](web/src/lib/http.ts) 单飞无感 401 刷新重试、退出吊销、会话恢复与演示账号一键切换。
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
  - `DataTable`、`DataTablePagination`、`DataTableColumnSettings`（基于 TanStack Table v9，支持排序、列显隐/固定/拖拽排序与内部固定视口滚动）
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
| 表格与图表            | [TanStack Table v9](https://tanstack.com/table) · [Recharts 3](https://recharts.org/) · [Motion](https://motion.dev/)                                                                                                              |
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

### 一键 Docker 启动（PostgreSQL + API + Web）

一条命令拉起完整生产化栈（PostgreSQL 17、自动 SQL 迁移与种子初始化、Hono API 与 Nginx 前端代理）：

```bash
docker compose up -d --build
# 或使用 pnpm 快捷脚本：
pnpm docker:up
```

- **Web 应用（Nginx + `/api` 代理）**：`http://127.0.0.1:8080`
- **Hono API 健康检查**：`http://127.0.0.1:4000/api/v1/health`
- **PostgreSQL 17**：`postgresql://postgres:postgres@127.0.0.1:5432/react_admin`

停止容器：`pnpm docker:down`（如需清空数据库卷请执行 `docker compose down -v`）。

### 数据库迁移（`server/db/migrations/`）

版本化 SQL 迁移位于 [`server/db/migrations/`](server/db/migrations/)，由 `schema_migrations` 表追踪执行记录：

- 当配置 `DATABASE_URL` 时（包含 Docker 环境），服务启动会自动在事务中执行待迁移脚本（`AUTO_MIGRATE=1`），并在空库时幂等写入演示用户、角色、菜单、部门、字典、上传记录与 `casbin_rule`。
- 手动执行迁移：

```bash
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:5432/react_admin pnpm db:migrate
```

- 本地开发未配置 `DATABASE_URL` 时，后端自动回退至本地 JSON 持久化（`data/store.json`），零依赖即可运行。

### 内置演示账号

| 账号     | 密码     | Casbin 角色   | 权限范围                                                                      |
| :------- | :------- | :------------ | :---------------------------------------------------------------------------- |
| `super`  | `123456` | `role:super`  | 超级管理员（全部 29 项权限，通配放行）                                        |
| `admin`  | `123456` | `role:admin`  | 运营管理员（可新增/编辑用户、部门、字典、上传；角色与菜单只读；无删除权限）   |
| `viewer` | `123456` | `role:viewer` | 只读访客（可查看概览、分析、用户、部门、字典、组件与权限演示；角色/菜单 403） |

## 常用脚本与开发检查

| 命令                     | 说明                                                                                 |
| :----------------------- | :----------------------------------------------------------------------------------- |
| `pnpm dev`               | 并行启动 Hono API（`:4000`）与 Vite 前端（`:5173`）                                  |
| `pnpm dev:api`           | 监听模式启动后端服务（`tsx watch server/index.ts`）                                  |
| `pnpm dev:web`           | 启动 Vite 前端开发服务（`web/`）                                                     |
| `pnpm start:api`         | 单次启动 Hono 后端服务（`tsx server/index.ts`）                                      |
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
| `pnpm release:notes`     | 根据 Git 提交历史生成全英文结构化 Release Notes 与 `changes.json`                    |
| `pnpm test`              | 运行自动化规范与发版日志单元测试（`tests/*.test.ts`）                                |
| `pnpm check`             | 完整质量门禁（`typecheck` + `lint` + `format:check` + `check:conventions` + `test`） |
| `pnpm build`             | 构建前端生产包到 `dist/`                                                             |
| `pnpm preview`           | 本地预览生产构建产物                                                                 |

## RESTful API 接口契约

所有后端接口均挂载于 `/api/v1`，并返回 [`shared/api.ts`](shared/api.ts) 中定义的统一响应包装：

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

- **健康检查**：`GET /api/v1/health`
- **认证鉴权**：`POST /api/v1/auth/login`、`POST /api/v1/auth/refresh`、`POST /api/v1/auth/logout`、`GET /api/v1/auth/me`
- **系统用户**：`GET / POST / PUT /:id / PATCH /:id/status / DELETE /:id` → `/api/v1/system/users`
- **角色与 Casbin 策略**：`GET / POST / PUT /:id / DELETE /:id` 及 `GET / PUT /:id/policies` → `/api/v1/system/roles`
- **系统菜单**：`GET (?tree=1) / POST / PUT /:id / DELETE /:id` → `/api/v1/system/menus`
- **组织部门**：`GET (?tree=1) / POST / PUT /:id / DELETE /:id` → `/api/v1/system/departments`
- **数据字典**：字典类型与 `/:code/items` 增删改查 → `/api/v1/system/dicts`
- **RBAC 实验室**：`GET /api/v1/rbac/policies`、`POST /api/v1/rbac/enforce`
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

## 自动发版与变更日志

推送符合 `v*` 规则的版本标签（如 `v1.0.0` 或 `v1.1.0-rc.1`）会自动触发 [`.github/workflows/release.yml`](.github/workflows/release.yml)：

1. 先运行全量门禁验证（`pnpm check` + `pnpm build`），确保质量不达标的标签不会发布；
2. 自动运行 [`scripts/generate-release-notes.ts`](scripts/generate-release-notes.ts)，基于 Git 历史生成**全英文**结构化 Release Notes（包含版本概览、提交与贡献者统计、目标提交链接、按 Conventional Commits 分类的改动条目、作者与涉及文件清单）以及机器可读的 `changes.json`；
3. 自动创建或更新对应的 GitHub Release，并将 `changes.json` 作为附件上传。

```bash
git tag v1.0.0
git push origin v1.0.0
```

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
