import {
  IconChevronDown,
  IconCode,
  IconGitBranch,
  IconHistory,
} from '@tabler/icons-react';
import { useState } from 'react';
import {
  JsonViewer,
  StepIndicator,
  Timeline,
  type StepItem,
  type TimelineEntry,
} from '@/components/kit';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';
import { KitDisplayShowcase } from './KitExtendedShowcase';

const SAMPLE_JSON = {
  workspace: 'agent-admin-kit',
  auth: { provider: 'hono/jwt', rbac: 'casbin', role: 'role:super' },
  gates: ['typecheck', 'lint', 'format:check', 'check:conventions', 'test'],
  status: 'healthy',
};

export function KitDisplayPage() {
  const { locale } = useI18n();
  const isZh = locale === 'zh-CN';
  const [stepIndex, setStepIndex] = useState(1);
  const [notesOpen, setNotesOpen] = useState(true);

  const steps: readonly StepItem[] = [
    {
      key: 'schema',
      title: isZh ? '定义共享契约' : 'Shared Contracts',
      description: isZh
        ? '在 shared/ 声明类型与 Zod Schema'
        : 'Define Zod schemas in shared/',
    },
    {
      key: 'api',
      title: isZh ? '挂载 Hono 路由' : 'Hono API & Casbin',
      description: isZh
        ? '接入 JWT、Casbin 与统一响应包装'
        : 'Wire JWT + casbinGuard + envelopes',
    },
    {
      key: 'ui',
      title: isZh ? '组装 Kit 页面' : 'Compose Kit UI',
      description: isZh
        ? '复用 DataTable 与 SchemaForm'
        : 'Compose DataTable & SchemaForm',
    },
    {
      key: 'verify',
      title: isZh ? '门禁与构建' : 'Verify & Build',
      description: isZh
        ? '通过 pnpm check 与 pnpm build'
        : 'Pass pnpm check and pnpm build',
    },
  ];

  const timelineItems: readonly TimelineEntry[] = [
    {
      key: 'ev-1',
      title: isZh ? 'Casbin 策略实时同步完成' : 'Casbin policies synced live',
      description: isZh
        ? '已为 role:admin 更新 18 条资源权限并刷新在线会话。'
        : 'Updated 18 permissions for role:admin and refreshed active sessions.',
      timestamp: '2026-12-06 10:42',
      actor: '@itscyrus-dev',
      tone: 'success',
    },
    {
      key: 'ev-2',
      title: isZh ? 'GitHub Actions CI 门禁通过' : 'GitHub Actions CI Verify passed',
      description: isZh
        ? '29 项单元测试与 190 文件静态规范扫描全部零违规。'
        : '29 unit tests and 190-file AI convention audit passed with 0 violations.',
      timestamp: '2026-12-06 10:10',
      actor: 'github-actions[bot]',
      tone: 'accent',
    },
    {
      key: 'ev-3',
      title: isZh ? '检测到重复请求头键名告警' : 'Duplicate header key warning',
      description: isZh
        ? 'Webhook 表单拦截到重复键 X-Agent-Source，已自动标红提示。'
        : 'KeyValueEditor flagged duplicate X-Agent-Source before submission.',
      timestamp: '2026-12-06 09:58',
      actor: 'system-validator',
      tone: 'warning',
    },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <KitDisplayShowcase />

      <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
            <IconGitBranch aria-hidden="true" className="size-4 text-primary" />
            <span>StepIndicator</span>
          </CardTitle>
          <CardDescription className="text-xs">
            {isZh
              ? '多步骤向导/审批进度条，支持点击切换步骤与完成/当前/错误状态。'
              : 'Interactive multi-step progress indicator for onboarding, imports, and approvals.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 pt-0">
          <StepIndicator
            steps={steps}
            currentStep={stepIndex}
            onStepClick={setStepIndex}
          />
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={stepIndex <= 0}
              onClick={() => setStepIndex((prev) => Math.max(0, prev - 1))}
              className="rounded-lg"
            >
              {isZh ? '上一步' : 'Previous'}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={stepIndex >= steps.length - 1}
              onClick={() =>
                setStepIndex((prev) => Math.min(steps.length - 1, prev + 1))
              }
              className="rounded-lg"
            >
              {isZh ? '下一步' : 'Next Step'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconHistory aria-hidden="true" className="size-4 text-primary" />
              <span>Timeline & ScrollArea</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '审计日志、部署流水线与审批记录时间轴，结合 ScrollArea 保持优雅滚动体验。'
                : 'Audit log and activity timeline paired with custom ScrollArea.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <ScrollArea className="h-64 pr-3">
              <Timeline items={timelineItems} />
            </ScrollArea>
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconCode aria-hidden="true" className="size-4 text-primary" />
              <span>JsonViewer & Collapsible</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '结构化 JSON 载荷检视器（支持一键复制）与轻量可折叠面板 Collapsible。'
                : 'Formatted JSON payload viewer with one-click copy and Collapsible panel.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 pt-0">
            <JsonViewer data={SAMPLE_JSON} title="GET /api/v1/health" />

            <Collapsible open={notesOpen} onOpenChange={setNotesOpen}>
              <div className="rounded-xl border border-border/80 bg-card px-3.5 py-2.5">
                <CollapsibleTrigger asChild>
                  <button
                    type="button"
                    className="flex w-full cursor-pointer items-center justify-between text-xs font-medium text-foreground"
                  >
                    <span>
                      {isZh ? 'Collapsible 轻量折叠说明' : 'Collapsible inline details'}
                    </span>
                    <IconChevronDown
                      aria-hidden="true"
                      className={cn(
                        'size-4 text-muted-foreground transition-transform duration-150',
                        notesOpen && 'rotate-180',
                      )}
                    />
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent className="pt-2 text-xs leading-relaxed text-muted-foreground">
                  {isZh
                    ? '当页面只需要单个区域的展开/收起（例如高级选项或调试信息）时，使用 Collapsible 比 Accordion 更轻量。'
                    : 'Use Collapsible for single-block progressive disclosure such as advanced options or debug details.'}
                </CollapsibleContent>
              </div>
            </Collapsible>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
