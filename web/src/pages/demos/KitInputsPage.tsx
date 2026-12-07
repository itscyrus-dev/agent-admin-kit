import {
  IconAdjustments,
  IconCalendar,
  IconIcons,
  IconKey,
  IconSearch,
  IconShieldLock,
  IconTag,
} from '@tabler/icons-react';
import { useState } from 'react';
import {
  Combobox,
  DateTimeRangePicker,
  DynamicIcon,
  IconPicker,
  KeyValueEditor,
  PageHeader,
  StatusBadge,
  TagInput,
  type ComboboxOption,
  type DateTimeRangeValue,
  type KeyValuePair,
} from '@/components/kit';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { InputOTP } from '@/components/ui/input-otp';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { useI18n } from '@/i18n';

const FRAMEWORK_OPTIONS: readonly ComboboxOption[] = [
  {
    value: 'react-19',
    label: 'React 19 + Vite 8',
    description: 'Modern SPA frontend with Tailwind v4 & shadcn/ui',
    keywords: ['frontend', 'ui'],
  },
  {
    value: 'hono-4',
    label: 'HonoJS 4 + Node',
    description: 'Typed REST API with Zod validator & JWT auth',
    keywords: ['backend', 'api'],
  },
  {
    value: 'casbin-rbac',
    label: 'Casbin RBAC Enforcer',
    description: 'Live keyMatch2 policy & role enforcement',
    keywords: ['security', 'auth', 'permission'],
  },
  {
    value: 'postgres-17',
    label: 'PostgreSQL 17',
    description: 'Transactional SQL migrations & write-through storage',
    keywords: ['db', 'sql'],
  },
];

export function KitInputsPage() {
  const { locale } = useI18n();
  const isZh = locale === 'zh-CN';

  const [selectedStack, setSelectedStack] = useState('react-19');
  const [tags, setTags] = useState<string[]>(['ai-agent', 'rbac', 'typescript']);
  const [otpCode, setOtpCode] = useState('482910');
  const [maskOtp, setMaskOtp] = useState(false);
  const [rateLimit, setRateLimit] = useState<number[]>([65]);
  const [budgetRange, setBudgetRange] = useState<number[]>([20, 80]);
  const [selectedIcon, setSelectedIcon] = useState('sparkles');
  const [dateRange, setDateRange] = useState<DateTimeRangeValue | null>(null);
  const [kvPairs, setKvPairs] = useState<KeyValuePair[]>([
    { id: 'kv-1', key: 'X-Agent-Source', value: 'agent-admin-kit' },
    { id: 'kv-2', key: 'X-Trace-Region', value: 'ap-southeast-1' },
  ]);

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title={isZh ? '高级输入控件' : 'Advanced Input Controls'}
        description={
          isZh
            ? '覆盖后台高频复合输入场景：可搜索下拉 Combobox、多标签输入 TagInput、验证码 InputOTP、数值滑块 Slider、动态键值 KeyValueEditor 与图标选择器 IconPicker。'
            : 'Composite admin inputs: searchable Combobox, TagInput, InputOTP, Slider, KeyValueEditor, and IconPicker.'
        }
        badge={<StatusBadge tone="accent" label="7 Controls" />}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconSearch aria-hidden="true" className="size-4 text-primary" />
              <span>Combobox</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '可搜索下拉选择器（Popover + Command），支持副标题描述、关键字检索与一键清空。'
                : 'Searchable autocomplete select with descriptions, keyword matching, and clear.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 pt-0">
            <Combobox
              options={FRAMEWORK_OPTIONS}
              value={selectedStack}
              onChange={setSelectedStack}
              placeholder={isZh ? '搜索并选择技术栈...' : 'Search stack...'}
              searchPlaceholder={isZh ? '输入关键字筛选...' : 'Filter options...'}
            />
            <p className="m-0 font-mono text-xs text-muted-foreground">
              value: {selectedStack || '(empty)'}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconTag aria-hidden="true" className="size-4 text-primary" />
              <span>TagInput</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '回车或逗号新增标签，退格或点击 × 删除，内置去重与最大数量限制。'
                : 'Press Enter or comma to add chips, Backspace to remove, with deduplication.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2 pt-0">
            <TagInput
              value={tags}
              onChange={setTags}
              placeholder={isZh ? '输入标签后按回车...' : 'Type tag and press Enter...'}
            />
            <p className="m-0 text-xs text-muted-foreground tabular-nums">
              {isZh ? `已添加 ${tags.length} / 12 个标签` : `${tags.length} / 12 tags`}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconShieldLock aria-hidden="true" className="size-4 text-primary" />
              <span>InputOTP</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '6 位一次性验证码 / 2FA / 锁屏口令输入框，支持粘贴自动填充与方向键跳转。'
                : 'Six-digit verification / 2FA code slots with paste auto-fill and keyboard navigation.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 pt-0">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <InputOTP
                value={otpCode}
                onChange={setOtpCode}
                mask={maskOtp}
                aria-label="Verification code"
              />
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                <Switch checked={maskOtp} onCheckedChange={setMaskOtp} />
                <span>{isZh ? '掩码隐藏' : 'Mask digits'}</span>
              </label>
            </div>
            <p className="m-0 font-mono text-xs text-muted-foreground tabular-nums">
              code: {otpCode || '------'}
            </p>
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconAdjustments aria-hidden="true" className="size-4 text-primary" />
              <span>Slider</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '单值与区间滑块，适用于限流阈值、配额比例与价格区间设置。'
                : 'Single-value and dual-thumb range sliders for thresholds and quotas.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 pt-0">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {isZh ? 'API 限流阈值' : 'Rate Limit Threshold'}
                </span>
                <span className="font-mono font-medium text-foreground tabular-nums">
                  {rateLimit[0]}%
                </span>
              </div>
              <Slider
                value={rateLimit}
                onValueChange={setRateLimit}
                max={100}
                step={5}
              />
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {isZh ? '弹性扩容区间' : 'Autoscale Window'}
                </span>
                <span className="font-mono font-medium text-foreground tabular-nums">
                  {budgetRange[0]}% – {budgetRange[1]}%
                </span>
              </div>
              <Slider
                value={budgetRange}
                onValueChange={setBudgetRange}
                max={100}
                step={5}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconKey aria-hidden="true" className="size-4 text-primary" />
              <span>KeyValueEditor</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '动态键值对编辑器，适用于请求头、环境变量与扩展元数据。'
                : 'Dynamic key-value pairs for headers, environment variables, and metadata.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <KeyValueEditor
              value={kvPairs}
              onChange={setKvPairs}
              keyPlaceholder="Header-Name"
              valuePlaceholder="Header Value"
              addLabel={isZh ? '新增键值对' : 'Add Pair'}
            />
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconIcons aria-hidden="true" className="size-4 text-primary" />
              <span>IconPicker & DynamicIcon</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '内置 90+ 后台常用 Tabler 图标按分类检索，适用于菜单配置与业务图标字段。'
                : 'Searchable Tabler icon picker across 7 admin categories for menu & entity forms.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 pt-0">
            <IconPicker
              value={selectedIcon}
              onChange={setSelectedIcon}
              placeholder={isZh ? '选择图标...' : 'Pick an icon...'}
              searchPlaceholder={isZh ? '搜索中文或英文关键词...' : 'Search icons...'}
            />
            <div className="flex items-center gap-3 rounded-xl border border-border/80 bg-card px-3.5 py-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-[var(--selected-bg)] text-[var(--selected-foreground)]">
                <DynamicIcon name={selectedIcon} className="size-5" />
              </span>
              <div className="flex min-w-0 flex-col">
                <span className="text-xs font-medium text-foreground">
                  {isZh ? '当前选中图标' : 'Selected Icon'}
                </span>
                <span className="font-mono text-xs text-muted-foreground">
                  {selectedIcon || '(none)'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0 lg:col-span-2">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconCalendar aria-hidden="true" className="size-4 text-primary" />
              <span>DateTimeRangePicker</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '双月日历 + 时分输入 + 快捷范围侧栏，适用于用户、订单与日志列表的时间区间筛选。'
                : 'Dual-month calendar with HH:mm time fields and quick-range presets for admin list filters.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 pt-0">
            <div>
              <DateTimeRangePicker value={dateRange} onChange={setDateRange} />
            </div>
            <p className="m-0 font-mono text-xs text-muted-foreground tabular-nums">
              {dateRange
                ? `${new Date(dateRange.from).toISOString()} ~ ${new Date(dateRange.to).toISOString()}`
                : 'value: null'}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
