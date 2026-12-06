import {
  IconAdjustments,
  IconArrowRight,
  IconChartArea,
  IconComponents,
  IconForms,
  IconKey,
  IconListDetails,
  IconPuzzle,
  IconTable,
  IconUpload,
  type Icon,
} from '@tabler/icons-react';
import type { DashboardView } from '@shared/dashboard';
import { PageHeader, StatCard, StatusBadge } from '@/components/kit';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useI18n } from '@/i18n';

interface KitHubEntry {
  view: DashboardView;
  icon: Icon;
  titleZh: string;
  titleEn: string;
  descZh: string;
  descEn: string;
  tags: readonly string[];
}

const HUB_ENTRIES: readonly KitHubEntry[] = [
  {
    view: 'kit-forms',
    icon: IconForms,
    titleZh: '声明式表单',
    titleEn: 'Schema Form',
    descZh: 'SchemaForm 12 种字段类型、1–2 列网格、校验态与基础单/复选控件。',
    descEn:
      'SchemaForm with 12 field types, 1–2 column grid, validation, and form controls.',
    tags: ['SchemaForm', 'Checkbox', 'RadioGroup', 'Switch', 'ToggleGroup'],
  },
  {
    view: 'kit-inputs',
    icon: IconAdjustments,
    titleZh: '高级输入控件',
    titleEn: 'Advanced Inputs',
    descZh: '可搜索下拉、多标签芯片、6 位验证码、区间滑块、键值对与图标选择。',
    descEn:
      'Searchable Combobox, TagInput, InputOTP, Slider, KeyValueEditor & IconPicker.',
    tags: [
      'Combobox',
      'TagInput',
      'InputOTP',
      'Slider',
      'KeyValueEditor',
      'IconPicker',
    ],
  },
  {
    view: 'kit-charts',
    icon: IconChartArea,
    titleZh: '图表组件（Charts）',
    titleEn: 'Charts Kit',
    descZh: '6 类主题联动 Recharts / shadcn 图表，切换 12 套配色实时生效。',
    descEn:
      'Six theme-synced Recharts wrappers adapting live to all 12 built-in palettes.',
    tags: ['AreaTrend', 'BarComparison', 'LineTrend', 'DonutPie', 'Radar', 'Radial'],
  },
  {
    view: 'kit-table',
    icon: IconTable,
    titleZh: '数据表格与行操作',
    titleEn: 'Data Table & Actions',
    descZh: '全高内部滚动表格、列固定/排序/显隐、搜索栏与 Casbin 行操作折叠组。',
    descEn:
      'Full-viewport DataTable, column settings, CrudSearchForm, and ActionGroup.',
    tags: ['DataTable', 'CrudSearchForm', 'ActionGroup', 'EllipsisText'],
  },
  {
    view: 'kit-display',
    icon: IconListDetails,
    titleZh: '详情、统计与工作流',
    titleEn: 'Display & Workflow',
    descZh:
      '指标卡、数字滚动、详情面板、文本省略、一键复制、步骤条、时间轴与 JSON 预览。',
    descEn: 'StatCard, CountTo, DescriptionList, StepIndicator, Timeline & JsonViewer.',
    tags: ['StatCard', 'DescriptionList', 'StepIndicator', 'Timeline', 'JsonViewer'],
  },
  {
    view: 'kit-overlays',
    icon: IconPuzzle,
    titleZh: '弹窗、抽屉与反馈',
    titleEn: 'Overlays & Feedback',
    descZh: '抽屉/弹窗表单、纯白确认框、气泡确认、右键菜单、悬停卡与顶层 Toast。',
    descEn: 'CrudModal, ConfirmDialog, Popconfirm, ContextMenu, HoverCard & Toasts.',
    tags: ['CrudModal', 'ConfirmDialog', 'ContextMenu', 'HoverCard', 'StatusBadge'],
  },
  {
    view: 'kit-upload',
    icon: IconUpload,
    titleZh: '文件上传',
    titleEn: 'File Upload',
    descZh: '直连 /api/v1/uploads 的拖拽上传、MIME/体积校验、图片预览与 RBAC 删除。',
    descEn: 'Live multipart FileUploader wired to /api/v1/uploads with RBAC deletion.',
    tags: ['FileUploader', 'MIME Check', 'Casbin Delete'],
  },
  {
    view: 'access-demo',
    icon: IconKey,
    titleZh: '权限控制演练场',
    titleEn: 'Access Control Lab',
    descZh: '一键切换角色、测试按钮级 AccessControl 与后端实时 Casbin enforce。',
    descEn: 'Switch demo roles, test button guards, and probe live Casbin enforcement.',
    tags: ['AccessControl', 'useAccess', 'Casbin Enforcer'],
  },
];

export interface ComponentsKitPageProps {
  onNavigate?: (view: DashboardView) => void;
}

export function ComponentsKitPage({ onNavigate }: ComponentsKitPageProps) {
  const { locale } = useI18n();
  const isZh = locale === 'zh-CN';

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title={isZh ? '组件套件与模式总览' : 'Component Kit & Pattern Hub'}
        description={
          isZh
            ? '所有高频管理后台组件与 shadcn/ui 原语均已按子分类拆分到左侧导航。AI Agent 开发新业务时直接查阅 docs/COMPONENT_KIT.md 复用即可。'
            : 'All reusable admin kit components and shadcn/ui primitives are organized into dedicated sidebar modules. Agents can compose directly via docs/COMPONENT_KIT.md.'
        }
        badge={
          <StatusBadge
            tone="success"
            label={isZh ? '26+ Kit · 39 UI 原语' : '26+ Kit · 39 UI Primitives'}
          />
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title={isZh ? '业务 Kit 组件' : 'Admin Kit Components'}
          value={26}
          suffix="+"
          delta="@/components/kit"
          trend="up"
          icon={IconComponents}
        />
        <StatCard
          title={isZh ? 'shadcn/ui 原语' : 'shadcn/ui Primitives'}
          value={39}
          delta="Radix Nova"
          trend="neutral"
          icon={IconPuzzle}
        />
        <StatCard
          title={isZh ? '主题联动图表' : 'Theme-Synced Charts'}
          value={6}
          delta="Recharts 3"
          trend="up"
          icon={IconChartArea}
        />
        <StatCard
          title={isZh ? '独立演示模块' : 'Sidebar Modules'}
          value={HUB_ENTRIES.length}
          delta="3 Sub-Groups"
          trend="neutral"
          icon={IconTable}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {HUB_ENTRIES.map((entry) => {
          const IconComp = entry.icon;
          return (
            <Card
              key={entry.view}
              className="glass-panel flex min-w-0 flex-col justify-between gap-3 rounded-2xl ring-0"
            >
              <CardHeader className="pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--selected-bg)] text-[var(--selected-foreground)]">
                    <IconComp aria-hidden="true" className="size-4.5" />
                  </span>
                  {onNavigate ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() => onNavigate(entry.view)}
                      className="rounded-lg text-xs text-muted-foreground hover:text-foreground"
                    >
                      <span>{isZh ? '进入' : 'Open'}</span>
                      <IconArrowRight aria-hidden="true" data-icon="inline-end" />
                    </Button>
                  ) : null}
                </div>
                <CardTitle className="pt-2 text-sm font-semibold text-foreground">
                  {isZh ? entry.titleZh : entry.titleEn}
                </CardTitle>
                <CardDescription className="text-xs leading-relaxed">
                  {isZh ? entry.descZh : entry.descEn}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-1.5 pt-0">
                {entry.tags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    className="font-mono text-[11px] font-normal"
                  >
                    {tag}
                  </Badge>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
