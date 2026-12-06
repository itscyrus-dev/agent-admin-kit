import {
  IconAlertCircle,
  IconBellRinging,
  IconCopy,
  IconInfoCircle,
  IconLayoutSidebarRight,
  IconMouse,
  IconPencil,
  IconTag,
  IconTrash,
  IconUser,
} from '@tabler/icons-react';
import { useState, type FormEvent } from 'react';
import { useToast } from '@/components/common/toastContext';
import {
  ConfirmDialog,
  CrudModal,
  PageHeader,
  Popconfirm,
  SchemaForm,
  StatusBadge,
  type CrudModalPresentation,
  type SchemaFormField,
  type StatusBadgeTone,
} from '@/components/kit';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { Empty, EmptyDescription, EmptyTitle } from '@/components/ui/empty';
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '@/components/ui/hover-card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { useI18n } from '@/i18n';

interface QuickModalForm extends Record<string, unknown> {
  title: string;
  owner: string;
  remark: string;
}

const BADGE_TONES: readonly StatusBadgeTone[] = [
  'default',
  'success',
  'warning',
  'danger',
  'accent',
];

export function KitOverlaysPage() {
  const { t, locale } = useI18n();
  const isZh = locale === 'zh-CN';
  const { showToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [modalPresentation, setModalPresentation] =
    useState<CrudModalPresentation>('drawer');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [progress, setProgress] = useState(68);
  const [formValues, setFormValues] = useState<QuickModalForm>({
    title: 'Release v1.1.0',
    owner: 'Platform Team',
    remark: 'Automated release workflow & component kit verification.',
  });

  const modalFields: readonly SchemaFormField<QuickModalForm>[] = [
    { name: 'title', label: isZh ? '标题' : 'Title', type: 'text', required: true },
    { name: 'owner', label: isZh ? '负责人' : 'Owner', type: 'text' },
    { name: 'remark', label: isZh ? '说明' : 'Notes', type: 'textarea', rows: 3 },
  ];

  const handleModalSubmit = (_event: FormEvent<HTMLFormElement>) => {
    setModalOpen(false);
    showToast({
      variant: 'success',
      title: isZh ? '表单已保存' : 'Saved changes',
      description: formValues.title,
    });
  };

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <PageHeader
        title={isZh ? '弹窗、抽屉与反馈组件' : 'Overlays, Menus & Feedback'}
        description={
          isZh
            ? '覆盖抽屉/弹窗表单、纯白确认框、气泡确认、右键菜单、悬停预览卡、顶层 Toast、告警条、进度条、骨架屏与空状态。'
            : 'Drawers, modal dialogs, confirmations, context menus, hover cards, top-layer toasts, alerts, progress, skeleton, and empty states.'
        }
        badge={<StatusBadge tone="accent" label="Radix Overlays" />}
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconLayoutSidebarRight
                aria-hidden="true"
                className="size-4 text-primary"
              />
              <span>CrudModal, ConfirmDialog & Popconfirm</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? 'CrudModal 支持 drawer（默认侧滑抽屉）与 dialog（居中弹窗）双形态；ConfirmDialog 与 Popconfirm 用于高危确认。'
                : 'CrudModal supports both drawer and dialog modes; ConfirmDialog and Popconfirm guard destructive actions.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2 pt-0">
            <Button
              type="button"
              size="sm"
              className="rounded-lg"
              onClick={() => {
                setModalPresentation('drawer');
                setModalOpen(true);
              }}
            >
              <IconPencil aria-hidden="true" data-icon="inline-start" />
              <span>{isZh ? '打开右侧抽屉' : 'Open Drawer'}</span>
            </Button>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-lg"
              onClick={() => {
                setModalPresentation('dialog');
                setModalOpen(true);
              }}
            >
              <span>{isZh ? '打开居中弹窗' : 'Open Dialog'}</span>
            </Button>

            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="rounded-lg"
              onClick={() => setConfirmOpen(true)}
            >
              <IconTrash aria-hidden="true" data-icon="inline-start" />
              <span>{t('kitDemo.openConfirm')}</span>
            </Button>

            <Popconfirm
              title={isZh ? '确认重置演示状态？' : 'Reset demo state?'}
              description={
                isZh
                  ? '此操作仅用于气泡二次确认演示。'
                  : 'Popconfirm inline verification demo.'
              }
              onConfirm={() => {
                showToast({
                  variant: 'success',
                  title: isZh ? 'Popconfirm 已确认' : 'Popconfirm confirmed',
                });
              }}
            >
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="rounded-lg"
              >
                <span>Popconfirm</span>
              </Button>
            </Popconfirm>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="rounded-lg"
              onClick={() => {
                showToast({
                  variant: 'success',
                  title: t('kitDemo.toastDemoTitle'),
                  description: t('kitDemo.toastDemoDesc'),
                });
              }}
            >
              <IconBellRinging aria-hidden="true" data-icon="inline-start" />
              <span>{t('kitDemo.triggerToast')}</span>
            </Button>
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconMouse aria-hidden="true" className="size-4 text-primary" />
              <span>ContextMenu, HoverCard & Popover</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '支持右键上下文菜单、悬停资料卡与点击浮层，全部统一采用 4px 选项间距与清晰阴影。'
                : 'Right-click context menus, hover preview cards, and contextual popovers.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 pt-0">
            <ContextMenu>
              <ContextMenuTrigger asChild>
                <div className="flex h-20 cursor-context-menu items-center justify-center rounded-xl border border-dashed border-border bg-muted/40 px-4 text-xs text-muted-foreground transition-colors hover:bg-muted/70">
                  {isZh
                    ? '在此区域点击鼠标右键打开 ContextMenu'
                    : 'Right-click anywhere in this box to open ContextMenu'}
                </div>
              </ContextMenuTrigger>
              <ContextMenuContent>
                <ContextMenuGroup>
                  <ContextMenuItem
                    onSelect={() => {
                      showToast({ variant: 'info', title: 'Edit selected' });
                    }}
                  >
                    <IconPencil aria-hidden="true" />
                    <span>{t('crud.edit')}</span>
                    <ContextMenuShortcut>⌘E</ContextMenuShortcut>
                  </ContextMenuItem>
                  <ContextMenuItem
                    onSelect={() => {
                      showToast({ variant: 'success', title: 'Copied row' });
                    }}
                  >
                    <IconCopy aria-hidden="true" />
                    <span>{isZh ? '复制配置' : 'Duplicate'}</span>
                    <ContextMenuShortcut>⌘D</ContextMenuShortcut>
                  </ContextMenuItem>
                </ContextMenuGroup>
                <ContextMenuSeparator />
                <ContextMenuGroup>
                  <ContextMenuItem
                    variant="destructive"
                    onSelect={() => {
                      showToast({ variant: 'error', title: 'Delete triggered' });
                    }}
                  >
                    <IconTrash aria-hidden="true" />
                    <span>{t('crud.delete')}</span>
                    <ContextMenuShortcut>⌫</ContextMenuShortcut>
                  </ContextMenuItem>
                </ContextMenuGroup>
              </ContextMenuContent>
            </ContextMenu>

            <div className="flex flex-wrap items-center gap-2">
              <HoverCard openDelay={150}>
                <HoverCardTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-lg"
                  >
                    <IconUser aria-hidden="true" data-icon="inline-start" />
                    <span>{isZh ? '悬停查看 HoverCard' : 'Hover for HoverCard'}</span>
                  </Button>
                </HoverCardTrigger>
                <HoverCardContent align="start">
                  <div className="flex items-start gap-3">
                    <Avatar className="size-9">
                      <AvatarFallback>SA</AvatarFallback>
                    </Avatar>
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="text-sm font-semibold text-foreground">
                        Super Admin
                      </span>
                      <span className="text-xs text-muted-foreground">
                        role:super · 29 Casbin permissions
                      </span>
                      <StatusBadge status="active" label={t('crud.statusActive')} />
                    </div>
                  </div>
                </HoverCardContent>
              </HoverCard>

              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="rounded-lg"
                  >
                    <IconInfoCircle aria-hidden="true" data-icon="inline-start" />
                    <span>{isZh ? '点击打开 Popover' : 'Open Popover'}</span>
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="start">
                  <p className="m-0 text-sm font-semibold text-foreground">
                    {isZh ? '轻量上下文浮层' : 'Contextual Popover'}
                  </p>
                  <p className="mt-1 mb-0 text-xs leading-relaxed text-muted-foreground">
                    {isZh
                      ? '适用于筛选条件、快捷表单或字段解释，不打断当前页面上下文。'
                      : 'Ideal for quick filters, helper notes, or inline controls.'}
                  </p>
                </PopoverContent>
              </Popover>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconTag aria-hidden="true" className="size-4 text-primary" />
              <span>StatusBadge, Alert & Progress</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '语义状态徽章、系统提示条与任务进度条，全部使用设计系统语义变量。'
                : 'Semantic status pills, inline callout alerts, and progress indicators.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3.5 pt-0">
            <div className="flex flex-wrap items-center gap-2">
              {BADGE_TONES.map((tone) => (
                <StatusBadge key={tone} tone={tone} label={tone} />
              ))}
              <StatusBadge status="active" label={t('crud.statusActive')} />
              <StatusBadge status="disabled" label={t('crud.statusDisabled')} />
            </div>

            <Alert className="rounded-xl">
              <IconAlertCircle aria-hidden="true" />
              <AlertTitle className="text-xs font-semibold">
                {isZh ? '统一设计约束提示' : 'Design System Notice'}
              </AlertTitle>
              <AlertDescription className="text-xs">
                {isZh
                  ? '所有状态提示、进度与徽章均严格复用语义变量，严禁硬编码色值。'
                  : 'All alerts, badges, and progress bars inherit semantic CSS variables automatically.'}
              </AlertDescription>
            </Alert>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  {isZh ? '批量导入进度' : 'Batch Import Progress'}
                </span>
                <span className="font-mono font-medium tabular-nums">{progress}%</span>
              </div>
              <Progress value={progress} />
              <div className="flex items-center justify-end gap-1.5">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setProgress((prev) => Math.max(0, prev - 20))}
                >
                  -20%
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setProgress((prev) => Math.min(100, prev + 20))}
                >
                  +20%
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
              <IconInfoCircle aria-hidden="true" className="size-4 text-primary" />
              <span>Skeleton & Empty</span>
            </CardTitle>
            <CardDescription className="text-xs">
              {isZh
                ? '标准加载占位骨架屏与无数据空态组件。'
                : 'Standard loading skeleton placeholders and empty states.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 pt-0 sm:grid-cols-2">
            <div className="flex flex-col gap-2.5 rounded-xl border border-border/80 bg-card p-3.5">
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex flex-1 flex-col gap-1.5">
                  <Skeleton className="h-3.5 w-2/3 rounded-md" />
                  <Skeleton className="h-3 w-1/2 rounded-md" />
                </div>
              </div>
              <Skeleton className="h-14 w-full rounded-xl" />
            </div>

            <Empty className="rounded-xl border border-dashed border-border bg-muted/35 py-5">
              <EmptyTitle className="text-sm">{t('crud.noData')}</EmptyTitle>
              <EmptyDescription className="text-xs">
                {t('crud.noDataDesc')}
              </EmptyDescription>
            </Empty>
          </CardContent>
        </Card>
      </div>

      <CrudModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        presentation={modalPresentation}
        title={
          modalPresentation === 'drawer'
            ? t('kitDemo.drawerTitle')
            : isZh
              ? '居中弹窗表单'
              : 'Centered Modal Form'
        }
        description={t('kitDemo.drawerDesc')}
        submitLabel={t('crud.save')}
        cancelLabel={t('common.cancel')}
        onSubmit={handleModalSubmit}
      >
        <SchemaForm
          fields={modalFields}
          values={formValues}
          onChange={(name, next) =>
            setFormValues((prev) => ({ ...prev, [name]: next }))
          }
        />
      </CrudModal>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={t('kitDemo.confirmTitle')}
        description={t('kitDemo.confirmDesc')}
        confirmLabel={t('crud.delete')}
        cancelLabel={t('common.cancel')}
        variant="destructive"
        onConfirm={() => {
          setConfirmOpen(false);
          showToast({
            variant: 'success',
            title: isZh ? '确认操作已执行' : 'Confirmed action',
          });
        }}
      />
    </div>
  );
}
