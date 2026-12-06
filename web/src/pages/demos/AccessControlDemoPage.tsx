import { DEMO_MODE } from '@/auth/demoMode';
import { PERMISSION_CODES } from '@shared/auth';
import {
  IconAlertCircle,
  IconCheck,
  IconCrown,
  IconDownload,
  IconEye,
  IconFileOff,
  IconKey,
  IconLock,
  IconPlayerPlay,
  IconReload,
  IconServer,
  IconShieldCheck,
  IconShieldLock,
  IconSwitchHorizontal,
  IconTerminal2,
  IconTrash,
  IconUserCheck,
  IconUserPlus,
  IconUsers,
} from '@tabler/icons-react';
import { useCallback, useId, useMemo, useState, type FormEvent } from 'react';
import { splitPermissionCode, type PermissionCode } from '@shared/auth';
import type { CasbinEnforceResult } from '@shared/rbac';
import { AccessControl, useAccess, useAuth } from '@/auth';
import { useToast } from '@/components/common/toastContext';
import { StatusBadge } from '@/components/kit';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Avatar, AvatarBadge, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useI18n } from '@/i18n';
import { menusApi, rbacApi, rolesApi, uploadsApi } from '@/lib/adminApi';
import { getInitials } from '@/lib/format';
import { HttpApiError } from '@/lib/http';
import { cn } from '@/lib/utils';

type GuardMode = 'hide' | 'disable';
type ProbeKey = 'roles' | 'menus' | 'uploads';

interface DemoAccountPreset {
  username: 'super' | 'admin' | 'viewer';
  userId: string;
  labelKey: 'login.preset.super' | 'login.preset.admin' | 'login.preset.viewer';
  displayName: string;
  permissionCount: number;
  summary: string;
  casbinRole: string;
}

interface GuardedActionItem {
  code: PermissionCode;
  labelKey:
    | 'accessDemo.action.createUser'
    | 'accessDemo.action.deleteUser'
    | 'accessDemo.action.assignRole'
    | 'accessDemo.action.exportUsers'
    | 'accessDemo.action.deleteUpload';
  variant: 'default' | 'secondary' | 'destructive';
  icon: 'createUser' | 'deleteUser' | 'assignRole' | 'exportUsers' | 'deleteUpload';
}

interface ProbeDefinition {
  key: ProbeKey;
  method: 'GET';
  endpoint: string;
  permission: PermissionCode;
  run: () => Promise<number>;
}

interface ProbeOutcome {
  status: number | null;
  ok: boolean;
  codeLabel: string;
  detail: string;
  durationMs: number;
}

const DEMO_ACCOUNTS: readonly DemoAccountPreset[] = [
  {
    username: 'super',
    userId: 'usr-001',
    labelKey: 'login.preset.super',
    displayName: 'Alex Rivera',
    permissionCount: PERMISSION_CODES.length,
    summary: 'All 29 permissions · unrestricted Casbin policy owner',
    casbinRole: 'role:super',
  },
  {
    username: 'admin',
    userId: 'usr-002',
    labelKey: 'login.preset.admin',
    displayName: 'Maya Lin',
    permissionCount: 18,
    summary: '18 permissions · no delete on users, roles, or uploads',
    casbinRole: 'role:admin',
  },
  {
    username: 'viewer',
    userId: 'usr-003',
    labelKey: 'login.preset.viewer',
    displayName: 'Grace Kim',
    permissionCount: 8,
    summary: '8 read-only permissions · blocked from roles & menus APIs',
    casbinRole: 'role:viewer',
  },
];

const GUARDED_ACTIONS: readonly GuardedActionItem[] = [
  {
    code: 'system:user:create',
    labelKey: 'accessDemo.action.createUser',
    variant: 'default',
    icon: 'createUser',
  },
  {
    code: 'system:user:delete',
    labelKey: 'accessDemo.action.deleteUser',
    variant: 'destructive',
    icon: 'deleteUser',
  },
  {
    code: 'system:role:assign',
    labelKey: 'accessDemo.action.assignRole',
    variant: 'secondary',
    icon: 'assignRole',
  },
  {
    code: 'system:user:export',
    labelKey: 'accessDemo.action.exportUsers',
    variant: 'secondary',
    icon: 'exportUsers',
  },
  {
    code: 'file:upload:delete',
    labelKey: 'accessDemo.action.deleteUpload',
    variant: 'destructive',
    icon: 'deleteUpload',
  },
];

const HOOK_MATRIX_PERMISSIONS: readonly PermissionCode[] = [
  'dashboard:overview:view',
  'system:user:read',
  'system:user:create',
  'system:user:delete',
  'system:role:read',
  'system:role:assign',
  'system:menu:read',
  'file:upload:create',
  'file:upload:delete',
];

const SIM_SUBJECT_PRESETS: readonly { label: string; value: string }[] = [
  { label: 'super (usr-001)', value: 'user:usr-001' },
  { label: 'admin (usr-002)', value: 'user:usr-002' },
  { label: 'viewer (usr-003)', value: 'user:usr-003' },
  { label: 'role:super', value: 'role:super' },
  { label: 'role:admin', value: 'role:admin' },
  { label: 'role:viewer', value: 'role:viewer' },
];

const SIM_RESOURCES: readonly string[] = [
  'system:user',
  'system:role',
  'system:menu',
  'system:dept',
  'system:dict',
  'file:upload',
  'dashboard:overview',
];

const SIM_ACTIONS: readonly string[] = [
  'read',
  'create',
  'update',
  'delete',
  'assign',
  'export',
  'view',
];

const BACKEND_PROBES: readonly ProbeDefinition[] = [
  {
    key: 'roles',
    method: 'GET',
    endpoint: '/system/roles',
    permission: 'system:role:read',
    run: async () => (await rolesApi.list()).length,
  },
  {
    key: 'menus',
    method: 'GET',
    endpoint: '/system/menus?tree=1',
    permission: 'system:menu:read',
    run: async () => (await menusApi.listTree()).length,
  },
  {
    key: 'uploads',
    method: 'GET',
    endpoint: '/uploads',
    permission: 'file:upload:read',
    run: async () => (await uploadsApi.list()).length,
  },
];

function renderActionIcon(icon: GuardedActionItem['icon']) {
  switch (icon) {
    case 'createUser':
      return <IconUserPlus aria-hidden="true" data-icon="inline-start" />;
    case 'deleteUser':
      return <IconTrash aria-hidden="true" data-icon="inline-start" />;
    case 'assignRole':
      return <IconShieldLock aria-hidden="true" data-icon="inline-start" />;
    case 'exportUsers':
      return <IconDownload aria-hidden="true" data-icon="inline-start" />;
    case 'deleteUpload':
      return <IconFileOff aria-hidden="true" data-icon="inline-start" />;
  }
}

export function AccessControlDemoPage() {
  const { t } = useI18n();
  const { showToast } = useToast();
  const { user, casbinRoles, switchAccount } = useAuth();
  const { roles, permissions, isSuper, hasPermission, hasRole } = useAccess();

  // Section 1: Role Switcher
  const [switchingUsername, setSwitchingUsername] = useState<string | null>(null);

  // Section 2: Declarative Guard Mode
  const [guardMode, setGuardMode] = useState<GuardMode>('disable');

  // Section 4A: Casbin Simulator
  const [customSimSub, setCustomSimSub] = useState<string | null>(null);
  const simSub = customSimSub ?? (user?.id ? `user:${user.id}` : 'role:viewer');
  const [simObj, setSimObj] = useState<string>('system:user');
  const [simAct, setSimAct] = useState<string>('delete');
  const [simRunning, setSimRunning] = useState(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [simResult, setSimResult] = useState<CasbinEnforceResult | null>(null);

  // Section 4B: Backend Guard Probe
  const [probeLoading, setProbeLoading] = useState<Record<ProbeKey, boolean>>({
    roles: false,
    menus: false,
    uploads: false,
  });
  const [probeResults, setProbeResults] = useState<
    Partial<Record<ProbeKey, ProbeOutcome>>
  >({});

  const simSubId = useId();
  const simObjId = useId();
  const simActId = useId();

  const displayedCasbinRoles = useMemo(() => {
    if (casbinRoles.length > 0) return casbinRoles;
    return roles.map((role) => (role.startsWith('role:') ? role : `role:${role}`));
  }, [casbinRoles, roles]);

  const visibleActionCount = useMemo(
    () => GUARDED_ACTIONS.filter((item) => hasPermission(item.code)).length,
    [hasPermission],
  );

  const visibleRoleBannerCount = useMemo(() => {
    let count = 0;
    if (hasRole('super')) count += 1;
    if (hasRole('super') || hasRole('admin')) count += 1;
    if (hasRole('super') || hasRole('admin') || hasRole('viewer')) count += 1;
    return count;
  }, [hasRole]);

  const matrixAllowedCount = useMemo(
    () => HOOK_MATRIX_PERMISSIONS.filter((code) => hasPermission(code)).length,
    [hasPermission],
  );

  const handleSwitchAccount = useCallback(
    async (username: string) => {
      if (switchingUsername) return;
      setSwitchingUsername(username);
      try {
        const nextUser = await switchAccount(username);
        setCustomSimSub(null);
        setSimResult(null);
        setSimError(null);
        setProbeResults({});
        showToast({
          variant: 'success',
          title: t('accessDemo.switchedSuccess', {
            name: nextUser.name,
            role: nextUser.roles.join(', ') || username,
          }),
        });
      } catch (error) {
        const message =
          error instanceof HttpApiError || error instanceof Error
            ? error.message
            : 'Failed to switch account';
        showToast({
          variant: 'error',
          title: t('crud.actionFailed', { message }),
        });
      } finally {
        setSwitchingUsername(null);
      }
    },
    [showToast, switchAccount, switchingUsername, t],
  );

  const handleGuardedActionClick = useCallback(
    (action: GuardedActionItem) => {
      showToast({
        variant: 'success',
        title: t(action.labelKey),
        description: `Casbin allowed "${action.code}"`,
      });
    },
    [showToast, t],
  );

  const handleRunSimulate = useCallback(
    async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const sub = simSub.trim();
      const obj = simObj.trim();
      const act = simAct.trim();
      if (!sub || !obj || !act) return;

      setSimRunning(true);
      setSimError(null);
      try {
        const result = await rbacApi.enforce({ sub, obj, act });
        setSimResult(result);
      } catch (error) {
        const message =
          error instanceof HttpApiError || error instanceof Error
            ? error.message
            : 'Enforce request failed';
        setSimError(message);
        showToast({
          variant: 'error',
          title: t('crud.actionFailed', { message }),
        });
      } finally {
        setSimRunning(false);
      }
    },
    [showToast, simAct, simObj, simSub, t],
  );

  const runProbe = useCallback(async (probe: ProbeDefinition) => {
    setProbeLoading((prev) => ({ ...prev, [probe.key]: true }));
    const startedAt = performance.now();
    try {
      const count = await probe.run();
      const durationMs = Math.max(1, Math.round(performance.now() - startedAt));
      setProbeResults((prev) => ({
        ...prev,
        [probe.key]: {
          status: 200,
          ok: true,
          codeLabel: '200 OK',
          detail: `${count} records returned`,
          durationMs,
        },
      }));
    } catch (error) {
      const durationMs = Math.max(1, Math.round(performance.now() - startedAt));
      if (error instanceof HttpApiError) {
        const statusCode = error.status ?? 403;
        const label =
          statusCode === 403
            ? '403 FORBIDDEN'
            : `${statusCode} ${error.errorCode ?? 'ERROR'}`;
        setProbeResults((prev) => ({
          ...prev,
          [probe.key]: {
            status: statusCode,
            ok: false,
            codeLabel: label,
            detail: error.message,
            durationMs,
          },
        }));
      } else {
        setProbeResults((prev) => ({
          ...prev,
          [probe.key]: {
            status: null,
            ok: false,
            codeLabel: 'ERROR',
            detail: error instanceof Error ? error.message : 'Request failed',
            durationMs,
          },
        }));
      }
    } finally {
      setProbeLoading((prev) => ({ ...prev, [probe.key]: false }));
    }
  }, []);

  const handleRunAllProbes = useCallback(() => {
    void Promise.all(BACKEND_PROBES.map((probe) => runProbe(probe)));
  }, [runProbe]);

  const anyProbeRunning =
    probeLoading.roles || probeLoading.menus || probeLoading.uploads;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      {/* Page Header */}
      <Card className="glass-panel min-w-0 rounded-2xl ring-0">
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground"
            >
              <IconShieldLock className="size-5" />
            </span>
            <div className="flex min-w-0 flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="m-0 text-base font-semibold tracking-tight text-foreground sm:text-lg">
                  {t('accessDemo.title')}
                </h1>
                {user ? (
                  <Badge
                    variant="secondary"
                    className="border-0 bg-secondary font-mono text-[11px] font-medium text-secondary-foreground"
                  >
                    @{user.username}
                  </Badge>
                ) : null}
              </div>
              <p className="m-0 text-xs leading-relaxed text-muted-foreground">
                {t('accessDemo.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuper ? (
              <StatusBadge tone="accent" label="role:super" />
            ) : (
              <StatusBadge
                tone="default"
                label={displayedCasbinRoles.join(', ') || 'guest'}
              />
            )}
            <StatusBadge
              tone="success"
              label={t('accessDemo.grantedPermissions', {
                count: permissions.length,
              })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Section 1: Current Authenticated Identity + One-Click Role Switcher */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* Left Card: Current Session */}
        <Card className="glass-panel min-w-0 gap-3.5 rounded-2xl ring-0">
          <CardHeader className="pb-0">
            <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
              <IconUserCheck aria-hidden="true" className="size-4 text-primary" />
              <span>{t('accessDemo.currentSession')}</span>
            </CardTitle>
            {user ? (
              <CardAction>
                <Badge
                  variant="secondary"
                  className="border-0 bg-muted font-mono text-[11px] font-normal text-muted-foreground"
                >
                  user:{user.id}
                </Badge>
              </CardAction>
            ) : null}
          </CardHeader>

          <CardContent className="flex flex-col gap-4 pt-0">
            <div className="flex items-center gap-3.5 rounded-xl border border-border/70 bg-muted/35 p-3">
              <Avatar size="lg" className="shrink-0">
                <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                  {getInitials(user?.name ?? 'User')}
                </AvatarFallback>
                <AvatarBadge className="bg-[var(--success)]" />
              </Avatar>

              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate text-sm font-semibold text-foreground">
                    {user?.name ?? 'Unauthenticated'}
                  </span>
                  {user ? (
                    <span className="font-mono text-xs text-muted-foreground">
                      @{user.username}
                    </span>
                  ) : null}
                </div>
                <span className="truncate text-xs text-muted-foreground">
                  {user?.email ?? '—'}
                </span>
                {user?.departmentName ? (
                  <span className="text-[11px] text-muted-foreground">
                    {user.departmentName}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {t('accessDemo.currentRoles')}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {displayedCasbinRoles.map((role) => (
                  <Badge
                    key={role}
                    variant="secondary"
                    className="border-0 bg-secondary font-mono text-[11px] font-medium text-secondary-foreground"
                  >
                    {role}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground tabular-nums">
                  {t('accessDemo.grantedPermissions', {
                    count: permissions.length,
                  })}
                </span>
                <StatusBadge
                  tone="success"
                  label={`${permissions.length} / ${PERMISSION_CODES.length}`}
                  className="tabular-nums"
                />
              </div>

              <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto rounded-xl border border-border/70 bg-muted/25 p-2.5">
                {permissions.map((code) => (
                  <span
                    key={code}
                    className="inline-flex items-center rounded-md bg-background px-2 py-0.5 font-mono text-[11px] text-foreground ring-1 ring-border/70"
                  >
                    {code}
                  </span>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {DEMO_MODE ? (
          <Card className="glass-panel min-w-0 gap-3.5 rounded-2xl ring-0">
            <CardHeader className="pb-0">
              <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
                <IconSwitchHorizontal
                  aria-hidden="true"
                  className="size-4 text-primary"
                />
                <span>{t('accessDemo.switchRoleTitle')}</span>
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                {t('accessDemo.switchRoleDesc')}
              </CardDescription>
            </CardHeader>

            <CardContent className="flex flex-col gap-2.5 pt-0">
              {DEMO_ACCOUNTS.map((account) => {
                const isCurrent = user?.username === account.username;
                const isSwitchingThis = switchingUsername === account.username;
                const isAnySwitching = switchingUsername !== null;

                return (
                  <button
                    key={account.username}
                    type="button"
                    disabled={isAnySwitching}
                    onClick={() => {
                      void handleSwitchAccount(account.username);
                    }}
                    className={cn(
                      'touch-target group flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors outline-none focus-visible:border-foreground focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-60',
                      isCurrent
                        ? 'border-primary/45 bg-[var(--selected-bg)] ring-1 ring-primary/20'
                        : 'border-border/80 bg-card hover:border-foreground/25 hover:bg-muted/45',
                    )}
                  >
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-foreground">
                          {t(account.labelKey)}
                        </span>
                        <Badge
                          variant="secondary"
                          className="border-0 bg-muted font-mono text-[10px] font-normal text-muted-foreground"
                        >
                          {account.username} / 123456
                        </Badge>
                        <Badge
                          variant="secondary"
                          className="border-0 bg-muted font-mono text-[10px] font-normal text-muted-foreground tabular-nums"
                        >
                          {account.permissionCount} perms
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {account.displayName} · {account.summary}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {isSwitchingThis ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                          <Spinner className="size-3.5" aria-hidden="true" />
                          <span>{t('accessDemo.switching')}</span>
                        </span>
                      ) : isCurrent ? (
                        <StatusBadge tone="success" label={t('common.active')} />
                      ) : (
                        <span className="inline-flex h-7 items-center rounded-full bg-[var(--control-bg)] px-2.5 text-xs font-medium text-foreground transition-colors group-hover:bg-[var(--control-bg-hover)]">
                          {account.casbinRole}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </CardContent>
          </Card>
        ) : null}
      </div>

      {/* Section 2: Declarative <AccessControl> Button Guard Lab */}
      <Card className="glass-panel min-w-0 gap-4 rounded-2xl ring-0">
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
            <IconLock aria-hidden="true" className="size-4 text-primary" />
            <span>{t('accessDemo.componentGuardTitle')}</span>
          </CardTitle>
          <CardDescription className="text-xs leading-relaxed">
            {t('accessDemo.componentGuardDesc')}
          </CardDescription>
          <CardAction>
            <Tabs
              value={guardMode}
              onValueChange={(value) => {
                if (value === 'hide' || value === 'disable') {
                  setGuardMode(value);
                }
              }}
            >
              <TabsList
                aria-label={t('accessDemo.componentGuardTitle')}
                className="min-h-8 rounded-full bg-[var(--control-bg)] p-0.5"
              >
                <TabsTrigger value="hide" className="rounded-full px-3 text-xs">
                  {t('accessDemo.modeHide')}
                </TabsTrigger>
                <TabsTrigger value="disable" className="rounded-full px-3 text-xs">
                  {t('accessDemo.modeDisable')}
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </CardAction>
        </CardHeader>

        <CardContent className="flex flex-col gap-5 pt-0">
          {/* 5 Guarded Action Buttons */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="font-mono text-[11px]">
                &lt;AccessControl mode=&quot;{guardMode}&quot; code=&quot;...&quot;&gt;
              </span>
              <span className="tabular-nums">
                {visibleActionCount} / {GUARDED_ACTIONS.length}{' '}
                {t('accessDemo.allowed')}
              </span>
            </div>

            <div className="flex min-h-14 flex-wrap items-center gap-2.5 rounded-xl border border-border/70 bg-muted/30 p-3.5">
              {GUARDED_ACTIONS.map((action) => (
                <AccessControl
                  key={action.code}
                  mode={guardMode}
                  code={action.code}
                  disabledReason={t('forbidden.requiredPermission', {
                    permission: action.code,
                  })}
                >
                  <Button
                    type="button"
                    variant={action.variant}
                    onClick={() => handleGuardedActionClick(action)}
                    className="touch-target h-9 gap-2 rounded-lg px-3 text-xs"
                  >
                    {renderActionIcon(action.icon)}
                    <span>{t(action.labelKey)}</span>
                    <span className="rounded bg-black/10 px-1.5 py-0.5 font-mono text-[10px] opacity-85 dark:bg-white/15">
                      {action.code}
                    </span>
                  </Button>
                </AccessControl>
              ))}

              {guardMode === 'hide' && visibleActionCount === 0 ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <IconEye aria-hidden="true" className="size-4 shrink-0" />
                  <span>
                    All 5 guarded actions are hidden for{' '}
                    <code className="font-mono text-foreground">
                      @{user?.username ?? 'guest'}
                    </code>
                    . Toggle to &quot;{t('accessDemo.modeDisable')}&quot; or switch
                    roles above.
                  </span>
                </div>
              ) : null}
            </div>
          </div>

          <Separator />

          {/* Role-Based Guard Sub-section */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <h3 className="m-0 text-sm font-semibold text-foreground">
                  {t('accessDemo.roleGuardTitle')}
                </h3>
                <p className="m-0 text-xs text-muted-foreground">
                  {t('accessDemo.roleGuardDesc')}
                </p>
              </div>
              <Badge
                variant="secondary"
                className="border-0 bg-muted text-[11px] font-medium text-muted-foreground tabular-nums"
              >
                {visibleRoleBannerCount} / 3 visible
              </Badge>
            </div>

            <div className="flex flex-col gap-2">
              <AccessControl roles={['super']}>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-accent/55 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5 text-xs font-medium text-foreground">
                    <IconCrown aria-hidden="true" className="size-4 shrink-0" />
                    <span>{t('accessDemo.superOnlyBanner')}</span>
                  </div>
                  <Badge
                    variant="secondary"
                    className="border-0 bg-background font-mono text-[10px] text-foreground ring-1 ring-border/70"
                  >
                    roles=[&apos;super&apos;]
                  </Badge>
                </div>
              </AccessControl>

              <AccessControl roles={['super', 'admin']}>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-muted/45 px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5 text-xs font-medium text-foreground">
                    <IconShieldCheck aria-hidden="true" className="size-4 shrink-0" />
                    <span>{t('accessDemo.adminBanner')}</span>
                  </div>
                  <Badge
                    variant="secondary"
                    className="border-0 bg-background font-mono text-[10px] text-foreground ring-1 ring-border/70"
                  >
                    roles=[&apos;super&apos;, &apos;admin&apos;]
                  </Badge>
                </div>
              </AccessControl>

              <AccessControl roles={['super', 'admin', 'viewer']}>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-card px-3.5 py-2.5">
                  <div className="flex items-center gap-2.5 text-xs font-medium text-foreground">
                    <IconUsers aria-hidden="true" className="size-4 shrink-0" />
                    <span>{t('accessDemo.allRolesBanner')}</span>
                  </div>
                  <Badge
                    variant="secondary"
                    className="border-0 bg-muted font-mono text-[10px] text-muted-foreground"
                  >
                    roles=[&apos;super&apos;, &apos;admin&apos;, &apos;viewer&apos;]
                  </Badge>
                </div>
              </AccessControl>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Section 3: Programmatic useAccess() Hook Matrix */}
      <Card className="glass-panel min-w-0 gap-3 rounded-2xl ring-0">
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
            <IconKey aria-hidden="true" className="size-4 text-primary" />
            <span>{t('accessDemo.hookGuardTitle')}</span>
          </CardTitle>
          <CardDescription className="text-xs leading-relaxed">
            {t('accessDemo.hookGuardDesc')}
          </CardDescription>
          <CardAction>
            <StatusBadge
              tone={
                matrixAllowedCount === HOOK_MATRIX_PERMISSIONS.length
                  ? 'success'
                  : 'default'
              }
              label={`${matrixAllowedCount} / ${HOOK_MATRIX_PERMISSIONS.length}`}
              className="tabular-nums"
            />
          </CardAction>
        </CardHeader>

        <CardContent className="pt-0">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {HOOK_MATRIX_PERMISSIONS.map((code) => {
              const allowed = hasPermission(code);
              const { obj, act } = splitPermissionCode(code);
              return (
                <div
                  key={code}
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/30 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <span className="truncate font-mono text-xs font-medium text-foreground">
                      {code}
                    </span>
                    <span className="font-mono text-[10px] text-muted-foreground">
                      obj={obj} · act={act}
                    </span>
                  </div>
                  <StatusBadge
                    tone={allowed ? 'success' : 'danger'}
                    label={allowed ? t('accessDemo.allowed') : t('accessDemo.denied')}
                  />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Section 4: Live Casbin enforce(sub, obj, act) Simulator & Backend Guard Probe */}
      <Card className="glass-panel min-w-0 gap-4 rounded-2xl ring-0">
        <CardHeader className="pb-0">
          <CardTitle className="flex items-center gap-2 text-[15px] font-semibold tracking-tight sm:text-base">
            <IconTerminal2 aria-hidden="true" className="size-4 text-primary" />
            <span>{t('accessDemo.simulatorTitle')}</span>
          </CardTitle>
          <CardDescription className="text-xs leading-relaxed">
            {t('accessDemo.simulatorDesc')}
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-5 pt-0">
          {/* Interactive enforce() form */}
          <form
            onSubmit={(event) => void handleRunSimulate(event)}
            className="flex flex-col gap-3.5"
          >
            <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
              <div className="flex flex-col gap-1.5 md:col-span-4">
                <Label htmlFor={simSubId} className="text-xs font-medium">
                  {t('accessDemo.sim.sub')}
                </Label>
                <Input
                  id={simSubId}
                  value={simSub}
                  onChange={(event) => setCustomSimSub(event.target.value)}
                  placeholder="user:usr-001 or role:admin"
                  className="font-mono text-xs"
                />
              </div>

              <div className="flex flex-col gap-1.5 md:col-span-4">
                <Label htmlFor={simObjId} className="text-xs font-medium">
                  {t('accessDemo.sim.obj')}
                </Label>
                <Select value={simObj} onValueChange={setSimObj}>
                  <SelectTrigger
                    id={simObjId}
                    className="h-8 w-full rounded-lg bg-[var(--control-bg)] px-2.5 font-mono text-xs hover:bg-[var(--control-bg-hover)]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectGroup>
                      {SIM_RESOURCES.map((resource) => (
                        <SelectItem
                          key={resource}
                          value={resource}
                          className="font-mono text-xs"
                        >
                          {resource}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-1.5 md:col-span-2">
                <Label htmlFor={simActId} className="text-xs font-medium">
                  {t('accessDemo.sim.act')}
                </Label>
                <Select value={simAct} onValueChange={setSimAct}>
                  <SelectTrigger
                    id={simActId}
                    className="h-8 w-full rounded-lg bg-[var(--control-bg)] px-2.5 font-mono text-xs hover:bg-[var(--control-bg-hover)]"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectGroup>
                      {SIM_ACTIONS.map((action) => (
                        <SelectItem
                          key={action}
                          value={action}
                          className="font-mono text-xs"
                        >
                          {action}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex items-end md:col-span-2">
                <Button
                  type="submit"
                  variant="default"
                  disabled={simRunning || !simSub.trim()}
                  className="touch-target h-8 w-full rounded-lg text-xs"
                >
                  {simRunning ? (
                    <Spinner data-icon="inline-start" aria-hidden="true" />
                  ) : (
                    <IconPlayerPlay aria-hidden="true" data-icon="inline-start" />
                  )}
                  <span>
                    {simRunning ? t('accessDemo.sim.running') : t('accessDemo.sim.run')}
                  </span>
                </Button>
              </div>
            </div>

            {/* Quick-pick subject chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-muted-foreground">Quick subject:</span>
              {SIM_SUBJECT_PRESETS.map((preset) => {
                const isSelected = simSub.trim() === preset.value;
                return (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setCustomSimSub(preset.value)}
                    className={cn(
                      'inline-flex h-6 items-center rounded-full px-2.5 font-mono text-[11px] transition-colors',
                      isSelected
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-[var(--control-bg)] text-foreground hover:bg-[var(--control-bg-hover)]',
                    )}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </form>

          {simError ? (
            <Alert
              variant="destructive"
              className="border-[var(--danger-border)] bg-[var(--danger-soft)] text-[var(--danger-soft-foreground)]"
            >
              <IconAlertCircle aria-hidden="true" />
              <AlertDescription className="text-xs text-[var(--danger-soft-foreground)]">
                {simError}
              </AlertDescription>
            </Alert>
          ) : null}

          {simResult ? (
            <div className="flex flex-col gap-3 rounded-xl border border-border/75 bg-muted/35 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StatusBadge
                  tone={simResult.allowed ? 'success' : 'danger'}
                  label={
                    simResult.allowed
                      ? t('accessDemo.sim.resultAllowed')
                      : t('accessDemo.sim.resultDenied')
                  }
                />
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <span>
                    {t('accessDemo.sim.matchedRoles', {
                      roles:
                        simResult.matchedRoles.length > 0
                          ? simResult.matchedRoles.join(', ')
                          : 'none',
                    })}
                  </span>
                </div>
              </div>

              {simResult.matchedRoles.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  {simResult.matchedRoles.map((role) => (
                    <Badge
                      key={role}
                      variant="secondary"
                      className="border-0 bg-background font-mono text-[11px] text-foreground ring-1 ring-border/70"
                    >
                      <IconCheck
                        aria-hidden="true"
                        className="size-3 text-[var(--success)]"
                      />
                      <span>{role}</span>
                    </Badge>
                  ))}
                </div>
              ) : null}

              <pre className="m-0 overflow-x-auto rounded-lg border border-border/70 bg-background p-3 font-mono text-[11px] leading-relaxed text-foreground">
                {JSON.stringify(simResult, null, 2)}
              </pre>
            </div>
          ) : null}

          <Separator />

          {/* Live Backend Casbin API Probe */}
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <h3 className="m-0 flex items-center gap-2 text-sm font-semibold text-foreground">
                  <IconServer aria-hidden="true" className="size-4 text-primary" />
                  <span>Live Backend Casbin API Probe</span>
                </h3>
                <p className="m-0 text-xs text-muted-foreground">
                  Invoke real Hono <code className="font-mono">casbinGuard</code>{' '}
                  endpoints with your active JWT to verify HTTP 200 vs 403 enforcement.
                </p>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={anyProbeRunning}
                onClick={handleRunAllProbes}
                className="h-8 rounded-full border-0 bg-[var(--control-bg)] px-3 text-xs font-medium text-foreground hover:bg-[var(--control-bg-hover)]"
              >
                <IconReload
                  aria-hidden="true"
                  data-icon="inline-start"
                  className={cn(anyProbeRunning && 'animate-spin')}
                />
                <span>Probe All</span>
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {BACKEND_PROBES.map((probe) => {
                const isRunning = probeLoading[probe.key];
                const outcome = probeResults[probe.key];

                return (
                  <div
                    key={probe.key}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-border/75 bg-muted/30 p-3.5"
                  >
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <Badge
                          variant="secondary"
                          className="border-0 bg-background font-mono text-[10px] font-semibold text-foreground ring-1 ring-border/70"
                        >
                          {probe.method} {probe.endpoint}
                        </Badge>
                        {outcome ? (
                          <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                            {outcome.durationMs}ms
                          </span>
                        ) : null}
                      </div>
                      <span className="font-mono text-[11px] text-muted-foreground">
                        guard: {probe.permission}
                      </span>
                    </div>

                    {outcome ? (
                      <div className="flex flex-col gap-1.5 rounded-lg border border-border/60 bg-background p-2.5">
                        <StatusBadge
                          tone={outcome.ok ? 'success' : 'danger'}
                          label={outcome.codeLabel}
                        />
                        <span className="line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                          {outcome.detail}
                        </span>
                      </div>
                    ) : (
                      <div className="rounded-lg border border-dashed border-border/70 bg-background/50 px-2.5 py-2 text-[11px] text-muted-foreground">
                        Click below to test real server response.
                      </div>
                    )}

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={isRunning}
                      onClick={() => {
                        void runProbe(probe);
                      }}
                      className="touch-target h-8 w-full rounded-lg border-0 bg-[var(--control-bg)] text-xs font-medium text-foreground hover:bg-[var(--control-bg-hover)]"
                    >
                      {isRunning ? (
                        <Spinner data-icon="inline-start" aria-hidden="true" />
                      ) : (
                        <IconPlayerPlay aria-hidden="true" data-icon="inline-start" />
                      )}
                      <span>Test {probe.endpoint}</span>
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
