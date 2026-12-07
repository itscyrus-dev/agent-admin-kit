<div align="center">

# Agent Admin Kit

**面向 AI Agent 的全栈企业级管理后台模板** —— 基于 **React 19 + Vite 8 + Tailwind CSS v4 + shadcn/ui**（`web/`）、**HonoJS + JWT + Casbin RBAC**（`server/`）与端到端 **TypeScript & Zod 共享契约**（`shared/`），内置单一权威规范（[`AGENTS.md`](AGENTS.md)）与自动化质量门禁。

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
  <a href="#如何交给-ai-使用">交给 AI 使用</a> ·
  <a href="#快速开始">快速开始</a> ·
  <a href="#常用脚本">常用脚本</a> ·
  <a href="AGENTS.md">AI 规范</a> ·
  <a href="docs/COMPONENT_KIT.md">组件手册</a> ·
  <a href="docs/BACKEND_TOOLING.md">后端与部署</a>
</p>

</div>

## 如何交给 AI 使用

支持 **Claude Code、Cursor、Antigravity、Codex、GitHub Copilot** 等主流 AI 工具，只需 3 步：

1. **打开 AI 编程工具**（在空目录或已克隆的本仓库目录中打开）。
2. **复制下面整段提示词发给 AI**，把最后一行替换成你的业务需求。
3. **等待 AI 自动交付**：环境初始化、全栈编码、`pnpm check && pnpm build` 门禁校验与预览启动。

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

## 核心特性

- **AI 规范体系与防跑偏门禁**：以 [`AGENTS.md`](AGENTS.md) 为单一规范源（`CLAUDE.md`、`GEMINI.md`、`.cursor/rules/project.mdc`、`.github/copilot-instructions.md` 均统一指向），通过 `pnpm check:conventions` 自动校验语义 Token、无环层级边界、响应封装、零 `any` 与中英文 i18n 对称性。
- **全栈单仓架构（`web/` + `server/` + `shared/`）**：前后端共享 TypeScript 类型与 Zod 4 契约，基于 React 19 + HonoJS 4 + PostgreSQL 17（本地无库自动回退 JSON 持久化），内置 OpenAPI 3.1（`/api/v1/openapi.json`）。
- **认证鉴权、30 天免登录与个人中心**：基于 `hono/jwt` 与 HttpOnly Refresh Cookie（支持 30 天免登录或浏览器会话级登录）、并发无感续签、滑动验证登录，以及自助个人中心（修改基本资料与密码）。
- **真 Casbin RBAC 权限控制**：后端 `casbinGuard(obj, act)` 强校验联动前端 `<AccessControl>`、`useAccess()`、路由拦截与在线策略管理。
- **开箱即用系统管理与组件套件**：内置用户、角色权限、菜单、部门管理模块及 `web/src/components/kit/` 高复用组件库（详见 [`docs/COMPONENT_KIT.md`](docs/COMPONENT_KIT.md)）。
- **现代壳层与主题体系**：手风琴侧边栏、多标签页、命令面板（`⌘K`）、锁屏（`⌥L`）、中英双语、浅色/深色/跟随系统 + 12 套内置主题配色，支持一键固定外观配置。

## 技术栈

| 层级              | 技术选型                                                                                                                                                                                                                           |
| :---------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 前端（`web/`）    | [React 19](https://react.dev/) · [Vite 8](https://vite.dev/) · [Tailwind CSS v4](https://tailwindcss.com/) · [shadcn/ui](https://ui.shadcn.com/) · [Radix UI](https://www.radix-ui.com/) · [Tabler Icons](https://tabler.io/icons) |
| 表格与图表        | [shadcn/ui Data Table](https://ui.shadcn.com/docs/components/data-table) · [shadcn/ui Charts](https://ui.shadcn.com/charts) · [Motion](https://motion.dev/)                                                                        |
| 后端（`server/`） | [HonoJS 4](https://hono.dev/) · `hono/jwt` · [Casbin](https://casbin.org/) · [PostgreSQL 17 (`pg`)](https://www.postgresql.org/)                                                                                                   |
| 共享与工具链      | [TypeScript 5.9](https://www.typescriptlang.org/) · [Zod 4](https://zod.dev/) · [pnpm 11](https://pnpm.io/) · ESLint 10 · Prettier · Docker Compose                                                                                |

## 快速开始

需要 **Node.js 22+** 与 **pnpm 11+**。

```bash
# 本地启动（前端 :5173 + 后端 API :4000，默认使用本地 JSON 存储）
pnpm install
cp .env.example .env
pnpm dev

# 或一键 Docker 启动（PostgreSQL 17 + API :4000 + Vite 前端 :8080）
pnpm docker:up
```

### 一键转为极简业务模板

剥离内置演示案例页面与路由，完整保留 `@/components/kit`、`@/components/ui`、系统管理、Casbin RBAC 与 `AGENTS.md`：

```bash
pnpm clean:demos \
  --brand "我的管理后台" \
  --theme light \
  --palette cobalt \
  --radius 0.5 \
  --font-size 14 \
  --lock-preferences
```

> 也可先在右上角「偏好设置」里实时调优，点击「复制固定配置」粘贴到 [`web/src/lib/appPreferences.ts`](web/src/lib/appPreferences.ts)。

### 内置演示账号

| 账号     | 密码     | Casbin 角色   | 权限范围                                                                |
| :------- | :------- | :------------ | :---------------------------------------------------------------------- |
| `super`  | `123456` | `role:super`  | 超级管理员（完整权限）                                                  |
| `admin`  | `123456` | `role:admin`  | 按授权管理访客账号、部门和上传记录                                      |
| `viewer` | `123456` | `role:viewer` | 只读访客（可查看概览、分析、用户、部门、组件与权限演示；角色/菜单 403） |

> 生产 Docker 部署、数据库迁移、后端 CRUD 脚手架（`pnpm make:crud`）、读副本、异步队列与审计日志请查阅 [`docs/BACKEND_TOOLING.md`](docs/BACKEND_TOOLING.md) 与 [`docs/PRODUCTION_OBSERVABILITY.md`](docs/PRODUCTION_OBSERVABILITY.md)。

## 常用脚本

| 命令               | 说明                                                                                 |
| :----------------- | :----------------------------------------------------------------------------------- |
| `pnpm dev`         | 并行启动 Hono API（`:4000`）与 Vite 前端（`:5173`）                                  |
| `pnpm docker:up`   | 启动 PostgreSQL 17、API 与 Web 容器（`pnpm docker:down` 停止）                       |
| `pnpm clean:demos` | 一键清理演示页面转为极简模板（支持 `--dry-run`、`--brand` 与外观锁定参数）           |
| `pnpm db:migrate`  | 执行 `server/db/migrations/` 中的 PostgreSQL 迁移                                    |
| `pnpm make:crud`   | 生成后端 CRUD 资源脚手架（如 `pnpm make:crud order-items`）                          |
| `pnpm check`       | 完整质量门禁（`typecheck` + `lint` + `format:check` + `check:conventions` + `test`） |
| `pnpm build`       | 构建前端生产包到 `dist/`                                                             |

## 接口概览

所有后端接口挂载于 `/api/v1`，统一返回 `{ code, message, error, data }`（[`shared/api.ts`](shared/api.ts)），OpenAPI 3.1 文档位于 `GET /api/v1/openapi.json`：

- **认证与个人中心**：`POST /auth/login`、`POST /auth/refresh`、`POST /auth/logout`、`GET /auth/me`、`PUT /auth/profile`、`PUT /auth/password`
- **系统管理**：`/system/users`、`/system/roles`（含 `/:id/policies`）、`/system/menus`、`/system/departments`、`/system/audit-logs`
- **权限、上传与仪表盘**：`/rbac/policies`、`/rbac/enforce`、`POST /uploads`、`/dashboard/workspaces`、`/dashboard/snapshot`、`/health`

## 快捷键

| 快捷键          | 功能                       |
| :-------------- | :------------------------- |
| `⌘K` / `Ctrl+K` | 打开 / 关闭全局命令面板    |
| `⌥L` / `Alt+L`  | 锁定工作区屏幕             |
| `Esc`           | 关闭当前弹层或退出画布全屏 |

## 开源协议与社区

[MIT](LICENSE) · [贡献指南](CONTRIBUTING.md) · [行为准则](CODE_OF_CONDUCT.md) · [安全策略](SECURITY.md)
