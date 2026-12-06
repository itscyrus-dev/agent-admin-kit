import {
  IconActivity,
  IconAdjustments,
  IconBolt,
  IconCopy,
  IconEye,
  IconForms,
  IconInfoCircle,
  IconKey,
  IconListDetails,
  IconPencil,
  IconRefresh,
  IconShieldCheck,
  IconTextWrap,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react';
import { useMemo, useState, type FormEvent } from 'react';
import { useToast } from '@/components/common/toastContext';
import {
  ActionGroup,
  CopyableText,
  DescriptionList,
  EllipsisText,
  KeyValueEditor,
  PageHeader,
  SchemaForm,
  StatCard,
  StatusBadge,
  type KeyValuePair,
  type SchemaFormField,
} from '@/components/kit';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useI18n } from '@/i18n';

interface WebhookFormValues extends Record<string, unknown> {
  name: string;
  endpoint: string;
  method: string;
  retryLimit: number | '';
  deliveryMode: string;
  enabled: boolean;
  verifyTls: boolean;
  remark: string;
}

const INITIAL_WEBHOOK_FORM: WebhookFormValues = {
  name: 'Audit Event Dispatcher',
  endpoint: 'https://hooks.agent-admin.dev/v1/audit',
  method: 'POST',
  retryLimit: 3,
  deliveryMode: 'async',
  enabled: true,
  verifyTls: true,
  remark: 'Forwards Casbin role & user audit events to downstream SIEM.',
};

const INITIAL_HEADERS: KeyValuePair[] = [
  { id: 'kv-init-1', key: 'X-Agent-Source', value: 'agent-admin-kit' },
  { id: 'kv-init-2', key: 'X-Environment', value: 'production' },
];

export function KitFormsShowcase() {
  const { t, locale } = useI18n();
  const { showToast } = useToast();
  const [values, setValues] = useState<WebhookFormValues>(INITIAL_WEBHOOK_FORM);
  const [errors, setErrors] = useState<
    Partial<Record<Extract<keyof WebhookFormValues, string>, string>>
  >({});
  const [headers, setHeaders] = useState<KeyValuePair[]>(INITIAL_HEADERS);
  const [densityMode, setDensityMode] = useState<string>('comfortable');

  const fields = useMemo<readonly SchemaFormField<WebhookFormValues>[]>(
    () => [
      {
        name: 'name',
        label: locale === 'zh-CN' ? '任务名称' : 'Webhook Name',
        type: 'text',
        required: true,
        placeholder: locale === 'zh-CN' ? '请输入名称' : 'Enter name',
      },
      {
        name: 'method',
        label: locale === 'zh-CN' ? '请求方法' : 'HTTP Method',
        type: 'select',
        required: true,
        options: [
          { value: 'POST', label: 'POST' },
          { value: 'PUT', label: 'PUT' },
          { value: 'PATCH', label: 'PATCH' },
        ],
      },
      {
        name: 'endpoint',
        label: locale === 'zh-CN' ? '回调地址' : 'Endpoint URL',
        type: 'url',
        required: true,
        colSpan: 2,
        placeholder: 'https://...',
      },
      {
        name: 'retryLimit',
        label: locale === 'zh-CN' ? '最大重试次数' : 'Max Retries',
        type: 'number',
        min: 0,
        max: 10,
      },
      {
        name: 'deliveryMode',
        label: locale === 'zh-CN' ? '投递策略' : 'Delivery Mode',
        type: 'radio',
        options: [
          { value: 'async', label: locale === 'zh-CN' ? '异步队列' : 'Async Queue' },
          { value: 'sync', label: locale === 'zh-CN' ? '实时同步' : 'Synchronous' },
        ],
      },
      {
        name: 'enabled',
        label: locale === 'zh-CN' ? '启用投递' : 'Enable Dispatch',
        description:
          locale === 'zh-CN'
            ? '关闭后暂停该通道的事件推送'
            : 'Pause event delivery when toggled off',
        type: 'switch',
      },
      {
        name: 'verifyTls',
        label: locale === 'zh-CN' ? '校验 TLS 证书' : 'Verify TLS Certificate',
        description:
          locale === 'zh-CN'
            ? '生产环境推荐始终开启'
            : 'Recommended for production endpoints',
        type: 'checkbox',
      },
      {
        name: 'remark',
        label: locale === 'zh-CN' ? '备注说明' : 'Description',
        type: 'textarea',
        colSpan: 2,
        rows: 2,
      },
    ],
    [locale],
  );

  const handleFieldChange = <K extends Extract<keyof WebhookFormValues, string>>(
    name: K,
    nextVal: WebhookFormValues[K],
  ) => {
    setValues((prev) => ({ ...prev, [name]: nextVal }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const nextErrors: Partial<
      Record<Extract<keyof WebhookFormValues, string>, string>
    > = {};
    if (!values.name.trim()) {
      nextErrors.name = locale === 'zh-CN' ? '请输入任务名称' : 'Name is required';
    }
    if (!values.endpoint.trim().startsWith('http')) {
      nextErrors.endpoint =
        locale === 'zh-CN'
          ? '请输入合法的 http(s) 地址'
          : 'Must be a valid http(s) URL';
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    showToast({
      variant: 'success',
      title: t('kitDemo.schemaFormSuccess', { name: values.name }),
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
            <IconForms aria-hidden="true" className="size-4 text-primary" />
            <span>{t('kitDemo.schemaFormTitle')}</span>
          </CardTitle>
          <CardDescription className="text-xs leading-relaxed">
            {t('kitDemo.schemaFormDesc')}
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-0">
          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
            <SchemaForm
              columns={2}
              fields={fields}
              values={values}
              errors={errors}
              onChange={handleFieldChange}
            />
            <div className="flex flex-wrap items-center justify-end gap-2 border-t border-border/70 pt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-lg"
                onClick={() => {
                  setValues(INITIAL_WEBHOOK_FORM);
                  setErrors({});
                }}
              >
                {t('kitDemo.schemaFormReset')}
              </Button>
              <Button type="submit" size="sm" className="rounded-lg">
                {t('kitDemo.schemaFormSubmit')}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
              <IconKey aria-hidden="true" className="size-4 text-primary" />
              <span>{t('kitDemo.kvTitle')}</span>
            </CardTitle>
            <CardDescription className="text-xs leading-relaxed">
              {t('kitDemo.kvDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <KeyValueEditor
              value={headers}
              onChange={setHeaders}
              keyPlaceholder="Header-Name"
              valuePlaceholder="Header Value"
              addLabel={t('kitDemo.kvAdd')}
              emptyLabel={t('kitDemo.kvEmpty')}
            />
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
              <IconAdjustments aria-hidden="true" className="size-4 text-primary" />
              <span>{t('kitDemo.primitivesTitle')}</span>
            </CardTitle>
            <CardDescription className="text-xs leading-relaxed">
              {t('kitDemo.primitivesDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 pt-0">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-3.5 py-3">
              <span className="text-xs font-medium text-muted-foreground">
                ToggleGroup ({densityMode})
              </span>
              <ToggleGroup
                type="single"
                value={densityMode}
                onValueChange={(next) => {
                  if (next) setDensityMode(next);
                }}
              >
                <ToggleGroupItem value="compact">
                  {locale === 'zh-CN' ? '紧凑' : 'Compact'}
                </ToggleGroupItem>
                <ToggleGroupItem value="comfortable">
                  {locale === 'zh-CN' ? '默认' : 'Default'}
                </ToggleGroupItem>
                <ToggleGroupItem value="relaxed">
                  {locale === 'zh-CN' ? '宽松' : 'Relaxed'}
                </ToggleGroupItem>
              </ToggleGroup>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/80 bg-card px-3.5 py-3">
              <span className="text-xs font-medium text-muted-foreground">Popover</span>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-lg"
                  >
                    <IconInfoCircle aria-hidden="true" data-icon="inline-start" />
                    <span>{t('kitDemo.openPopover')}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="w-72">
                  <div className="flex flex-col gap-1.5">
                    <p className="m-0 text-sm font-semibold text-foreground">
                      {locale === 'zh-CN' ? '上下文浮层示例' : 'Contextual Popover'}
                    </p>
                    <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                      {locale === 'zh-CN'
                        ? '用于放置轻量筛选、说明提示或局部快捷表单，自动继承语义背景与阴影。'
                        : 'Use Popover for lightweight filters, inline explanations, or quick contextual controls.'}
                    </p>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function KitDisplayShowcase() {
  const { t, locale } = useI18n();
  const { showToast } = useToast();
  const [replayKey, setReplayKey] = useState(0);
  const [skeletonLoading, setSkeletonLoading] = useState(false);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title={t('kitDemo.statCardsTitle')}
        description={t('kitDemo.statCardsDesc')}
        badge={<StatusBadge tone="success" label="Kit v2" />}
        actions={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-lg"
              onClick={() => setSkeletonLoading((prev) => !prev)}
            >
              {t('kitDemo.toggleSkeleton')}
            </Button>
            <Button
              type="button"
              size="sm"
              className="rounded-lg"
              onClick={() => setReplayKey((prev) => prev + 1)}
            >
              <IconRefresh aria-hidden="true" data-icon="inline-start" />
              <span>{t('kitDemo.replayCount')}</span>
            </Button>
          </>
        }
      />

      <div
        key={replayKey}
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <StatCard
          title={locale === 'zh-CN' ? '活跃成员' : 'Active Members'}
          value={4875}
          delta="+12.4%"
          trend="up"
          icon={IconUsers}
          description={locale === 'zh-CN' ? '较上月新增 538 位' : '+538 vs last month'}
          loading={skeletonLoading}
        />
        <StatCard
          title={locale === 'zh-CN' ? '月度营收' : 'Monthly MRR'}
          value={91499}
          prefix="$"
          delta="+8.9%"
          trend="up"
          icon={IconBolt}
          description={locale === 'zh-CN' ? '净留存率 114.2%' : 'Net retention 114.2%'}
          loading={skeletonLoading}
        />
        <StatCard
          title={locale === 'zh-CN' ? 'P95 接口延迟' : 'P95 Latency'}
          value={142.6}
          suffix=" ms"
          decimals={1}
          delta="-6.2%"
          trend="up"
          icon={IconActivity}
          description={locale === 'zh-CN' ? '全链路健康达标' : 'Within 200ms SLO'}
          loading={skeletonLoading}
        />
        <StatCard
          title={locale === 'zh-CN' ? 'Casbin 策略数' : 'Casbin Policies'}
          value={29}
          delta="RBAC"
          trend="neutral"
          icon={IconShieldCheck}
          description={locale === 'zh-CN' ? '实时内存强制鉴权' : 'Live enforcer active'}
          loading={skeletonLoading}
        />
      </div>

      <DescriptionList
        title={t('kitDemo.descListTitle')}
        extra={<Badge variant="secondary">Read-Only Detail</Badge>}
        columns={3}
        items={[
          {
            key: 'tenantId',
            label: locale === 'zh-CN' ? '工作区 ID' : 'Workspace ID',
            value: 'ws_prod_01J9X7Q8K2M4',
            mono: true,
            copyable: true,
          },
          {
            key: 'status',
            label: t('crud.status'),
            value: <StatusBadge status="active" label={t('crud.statusActive')} />,
          },
          {
            key: 'region',
            label: locale === 'zh-CN' ? '部署区域' : 'Region',
            value: 'ap-southeast-1 (Singapore)',
          },
          {
            key: 'endpoint',
            label: locale === 'zh-CN' ? 'API 入口' : 'API Endpoint',
            value: 'https://api.agent-admin.dev/api/v1/system/users',
            mono: true,
            copyable: true,
            span: 2,
          },
          {
            key: 'updated',
            label: locale === 'zh-CN' ? '最近更新' : 'Last Updated',
            value: '2026-12-06 10:30:00',
            mono: true,
          },
        ]}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
              <IconTextWrap aria-hidden="true" className="size-4 text-primary" />
              <span>{t('kitDemo.ellipsisTitle')}</span>
            </CardTitle>
            <CardDescription className="text-xs leading-relaxed">
              {t('kitDemo.ellipsisDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 pt-0">
            <div className="flex flex-col gap-1 rounded-xl border border-border/80 bg-card p-3">
              <span className="text-[11px] font-medium text-muted-foreground">
                EllipsisText (lineClamp=1, copyable)
              </span>
              <EllipsisText
                lineClamp={1}
                copyable
                text="https://api.agent-admin.dev/api/v1/webhooks/deliveries/dlv_01J9X99K8Q7M2N4P6R8T0V?include=payload,headers,signature"
                className="font-mono text-xs text-foreground"
              />
            </div>

            <div className="flex flex-col gap-1 rounded-xl border border-border/80 bg-card p-3">
              <span className="text-[11px] font-medium text-muted-foreground">
                EllipsisText (lineClamp=2)
              </span>
              <EllipsisText
                lineClamp={2}
                text="Agent Admin Kit standardizes form schemas, data tables, RBAC action groups, description lists, and semantic design tokens so multiple AI coding models produce visually consistent enterprise interfaces without manual CSS overrides."
                className="text-xs leading-relaxed text-foreground"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-card px-3 py-2.5">
              <CopyableText text="sk_live_agent_admin_9821f4c0" mono notify />
              <ActionGroup
                maxVisible={2}
                items={[
                  {
                    key: 'view',
                    label: locale === 'zh-CN' ? '查看详情' : 'View',
                    icon: IconEye,
                    onClick: () => {
                      showToast({
                        variant: 'info',
                        title: locale === 'zh-CN' ? '触发查看操作' : 'View triggered',
                      });
                    },
                  },
                  {
                    key: 'edit',
                    label: t('crud.edit'),
                    icon: IconPencil,
                    onClick: () => {
                      showToast({
                        variant: 'info',
                        title: locale === 'zh-CN' ? '触发编辑操作' : 'Edit triggered',
                      });
                    },
                  },
                  {
                    key: 'duplicate',
                    label: locale === 'zh-CN' ? '复制配置' : 'Duplicate',
                    icon: IconCopy,
                    onClick: () => {
                      showToast({
                        variant: 'success',
                        title: locale === 'zh-CN' ? '已复制条目' : 'Duplicated',
                      });
                    },
                  },
                  {
                    key: 'delete',
                    label: t('crud.delete'),
                    icon: IconTrash,
                    danger: true,
                    confirm: {
                      title: t('crud.confirmDelete'),
                      description:
                        locale === 'zh-CN'
                          ? '确认删除该演示条目？'
                          : 'Delete this demo item?',
                    },
                    onClick: () => {
                      showToast({
                        variant: 'success',
                        title: locale === 'zh-CN' ? '已模拟删除' : 'Deleted (demo)',
                      });
                    },
                  },
                ]}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
              <IconListDetails aria-hidden="true" className="size-4 text-primary" />
              <span>{t('kitDemo.accordionTitle')}</span>
            </CardTitle>
            <CardDescription className="text-xs leading-relaxed">
              {t('kitDemo.accordionDesc')}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0">
            <Accordion type="single" collapsible defaultValue="item-1">
              <AccordionItem value="item-1">
                <AccordionTrigger>
                  {locale === 'zh-CN'
                    ? '什么时候用 SchemaForm 而不是手写表单？'
                    : 'When should agents use SchemaForm instead of raw fields?'}
                </AccordionTrigger>
                <AccordionContent>
                  {locale === 'zh-CN'
                    ? '所有标准新建/编辑表单（包含文本、下拉、开关、单选、文本域等）均优先使用 SchemaForm，保证标签间距、错误态与两列响应式网格完全一致。'
                    : 'Use SchemaForm for standard create/edit forms inside CrudModal to guarantee uniform FieldGroup spacing, validation states, and 2-column responsiveness.'}
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-2">
                <AccordionTrigger>
                  {locale === 'zh-CN'
                    ? '表格操作列超过 3 个按钮怎么办？'
                    : 'How should table rows handle more than 3 actions?'}
                </AccordionTrigger>
                <AccordionContent>
                  {locale === 'zh-CN'
                    ? '使用 ActionGroup 并设置 maxVisible={2} 或 {3}，超出操作自动折叠到 DropdownMenu，并自带 Casbin 权限过滤与删除二次确认。'
                    : 'Use ActionGroup with maxVisible={2} or {3} so overflow actions collapse cleanly into a DropdownMenu with built-in Casbin permission checks and Popconfirm.'}
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="item-3">
                <AccordionTrigger>
                  {locale === 'zh-CN'
                    ? '详情页与长文本字段如何防错位？'
                    : 'How to prevent table overflow on long text & detail views?'}
                </AccordionTrigger>
                <AccordionContent>
                  {locale === 'zh-CN'
                    ? '表格长文本与 URL 统一包一层 EllipsisText（支持 Tooltip 与一键复制），详情抽屉统一使用 DescriptionList。'
                    : 'Wrap long table values in EllipsisText (with built-in Tooltip & copy button) and render detail drawers with DescriptionList.'}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
