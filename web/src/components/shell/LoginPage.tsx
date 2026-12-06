import { IconChartBar, IconSettings } from '@tabler/icons-react';
import { useState, type FormEvent } from 'react';
import { DEMO_MODE } from '@/auth/demoMode';
import { EnterReveal } from '@/components/common/MotionPrimitives';
import { PasswordInput } from '@/components/common/PasswordInput';
import { useToast } from '@/components/common/toastContext';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { ThemePreference } from '@/hooks/useThemeMode';
import { useI18n } from '@/i18n';
import { HttpApiError } from '@/lib/http';
import { cn } from '@/lib/utils';
import { LanguageSwitcher } from './LanguageSwitcher';
import { LoginShowcase } from './LoginShowcase';
import { ThemeSwitcher } from './ThemeSwitcher';

interface LoginPageProps {
  defaultAccount: string;
  themePreference: ThemePreference;
  onCycleTheme?: () => void;
  onOpenPreferences?: () => void;
  onLogin: (payload: {
    username: string;
    password: string;
    remember: boolean;
  }) => Promise<void>;
}

interface DemoAccountPreset {
  id: 'super' | 'admin' | 'viewer';
  labelKey: 'login.preset.super' | 'login.preset.admin' | 'login.preset.viewer';
  username: string;
  password: string;
}

const DEMO_ACCOUNT_PRESETS: readonly DemoAccountPreset[] = [
  {
    id: 'super',
    labelKey: 'login.preset.super',
    username: 'super',
    password: '123456',
  },
  {
    id: 'admin',
    labelKey: 'login.preset.admin',
    username: 'admin',
    password: '123456',
  },
  {
    id: 'viewer',
    labelKey: 'login.preset.viewer',
    username: 'viewer',
    password: '123456',
  },
] as const;

export function LoginPage({
  defaultAccount,
  themePreference,
  onCycleTheme,
  onOpenPreferences,
  onLogin,
}: LoginPageProps) {
  const { t } = useI18n();
  const { showToast } = useToast();
  const [username, setUsername] = useState(
    defaultAccount || (DEMO_MODE ? 'super' : ''),
  );
  const [password, setPassword] = useState(DEMO_MODE ? '123456' : '');
  const [remember, setRemember] = useState(true);
  const [hasUsernameError, setHasUsernameError] = useState(false);
  const [hasPasswordError, setHasPasswordError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const applyPreset = (preset: DemoAccountPreset) => {
    setUsername(preset.username);
    setPassword(preset.password);
    setHasUsernameError(false);
    setHasPasswordError(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting) return;

    const trimmedUsername = username.trim();
    const trimmedPassword = password.trim();

    const missingUsername = !trimmedUsername;
    const missingPassword = !trimmedPassword;
    setHasUsernameError(missingUsername);
    setHasPasswordError(missingPassword);

    if (missingUsername || missingPassword) return;

    setIsSubmitting(true);
    try {
      await onLogin({
        username: trimmedUsername,
        password: trimmedPassword,
        remember,
      });
    } catch (err: unknown) {
      let message = t('login.invalidCredentials');
      if (err instanceof HttpApiError) {
        if (err.status === 401) {
          message = t('login.invalidCredentials');
        } else if (err.status === 403) {
          message = t('login.accountDisabled');
        } else if (err.message.trim()) {
          message = err.message;
        }
      } else if (err instanceof Error && err.message.trim()) {
        message = err.message;
      }
      showToast({
        variant: 'error',
        placement: 'top-center',
        title: message,
        duration: 4000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('login.dialogLabel')}
      className="fixed inset-0 z-50 flex min-h-dvh w-full overflow-y-auto bg-background text-foreground"
    >
      <div className="fixed top-4 right-4 z-10 flex items-center gap-2">
        {onOpenPreferences ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                data-slot="login-preferences-trigger"
                aria-label={t('topbar.preferences')}
                onClick={onOpenPreferences}
                className="touch-target size-9 rounded-full border-0 bg-[var(--control-bg)] text-foreground/85 shadow-none hover:bg-[var(--control-bg-hover)] hover:text-foreground"
              >
                <IconSettings aria-hidden="true" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {t('topbar.preferences')}
            </TooltipContent>
          </Tooltip>
        ) : null}

        {onCycleTheme ? (
          <ThemeSwitcher
            variant="floating"
            themePreference={themePreference}
            onCycleTheme={onCycleTheme}
          />
        ) : null}

        <LanguageSwitcher variant="floating" />
      </div>

      <LoginShowcase />

      <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 sm:px-8">
        <EnterReveal y={12} className="flex w-full max-w-[400px] flex-col gap-6">
          <div className="flex items-center justify-center gap-2.5 lg:hidden">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"
            >
              <IconChartBar className="size-4" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-foreground">
              {t('brand.name')}
            </span>
          </div>

          <Card className="glass-panel rounded-2xl ring-0">
            <CardHeader className="gap-1.5 pb-0">
              <CardTitle className="text-2xl font-bold tracking-tight">
                {t('login.welcomeTitle')}
              </CardTitle>
              <CardDescription className="text-xs leading-relaxed">
                {t('login.welcomeDesc')}
              </CardDescription>
            </CardHeader>

            <CardContent className="pt-2">
              <form
                onSubmit={(event) => {
                  void handleSubmit(event);
                }}
                noValidate
                className="flex flex-col gap-5"
              >
                {DEMO_MODE ? (
                  <div className="flex flex-col gap-2">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {t('login.quickAccounts')}
                    </span>
                    <div
                      role="group"
                      aria-label={t('login.quickAccounts')}
                      className="grid grid-cols-3 gap-1.5"
                    >
                      {DEMO_ACCOUNT_PRESETS.map((preset) => {
                        const isSelected =
                          username.trim() === preset.username &&
                          password === preset.password;

                        return (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={isSubmitting}
                            aria-pressed={isSelected}
                            onClick={() => applyPreset(preset)}
                            className={cn(
                              'touch-target flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl border border-transparent px-2 py-2 text-center transition-colors duration-150 focus-visible:border-foreground focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50',
                              isSelected
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-[var(--control-bg)] text-foreground/85 hover:bg-[var(--control-bg-hover)] hover:text-foreground',
                            )}
                          >
                            <span className="w-full truncate text-xs font-medium">
                              {t(preset.labelKey)}
                            </span>
                            <span
                              className={cn(
                                'font-mono text-[10px]',
                                isSelected
                                  ? 'text-primary-foreground/75'
                                  : 'text-muted-foreground',
                              )}
                            >
                              {preset.username}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}

                <FieldGroup className="gap-4">
                  <Field data-invalid={hasUsernameError}>
                    <FieldLabel htmlFor="login-account">
                      {t('login.accountLabel')}
                    </FieldLabel>
                    <Input
                      id="login-account"
                      name="username"
                      type="text"
                      value={username}
                      disabled={isSubmitting}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        if (hasUsernameError) setHasUsernameError(false);
                      }}
                      placeholder={t('login.accountLabel')}
                      aria-invalid={hasUsernameError}
                      aria-describedby={
                        hasUsernameError ? 'login-account-error' : undefined
                      }
                      autoComplete="username"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="next"
                      required
                      autoFocus
                      className="h-10 rounded-xl px-3 text-sm"
                    />
                    {hasUsernameError ? (
                      <FieldError id="login-account-error">
                        {t('login.accountRequired')}
                      </FieldError>
                    ) : null}
                  </Field>

                  <Field data-invalid={hasPasswordError}>
                    <FieldLabel htmlFor="login-password">
                      {t('login.passwordLabel')}
                    </FieldLabel>
                    <PasswordInput
                      id="login-password"
                      name="password"
                      value={password}
                      disabled={isSubmitting}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (hasPasswordError) setHasPasswordError(false);
                      }}
                      placeholder={t('login.passwordPlaceholder')}
                      aria-invalid={hasPasswordError}
                      aria-describedby={
                        hasPasswordError ? 'login-password-error' : undefined
                      }
                      autoComplete="current-password"
                      enterKeyHint="done"
                      required
                    />
                    {hasPasswordError ? (
                      <FieldError id="login-password-error">
                        {t('login.passwordRequired')}
                      </FieldError>
                    ) : null}
                  </Field>
                </FieldGroup>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Switch
                      id="login-remember"
                      size="sm"
                      checked={remember}
                      disabled={isSubmitting}
                      onCheckedChange={setRemember}
                    />
                    <Label
                      htmlFor="login-remember"
                      className="cursor-pointer text-xs font-medium text-muted-foreground"
                    >
                      {t('login.remember')}
                    </Label>
                  </div>
                  {DEMO_MODE ? (
                    <span className="text-xs text-muted-foreground">
                      {t('login.demoHint')}
                    </span>
                  ) : null}
                </div>

                <Button
                  type="submit"
                  variant="default"
                  disabled={isSubmitting}
                  aria-busy={isSubmitting}
                  className="touch-target h-10 w-full rounded-xl text-sm font-medium"
                >
                  {isSubmitting ? (
                    <>
                      <Spinner aria-hidden="true" className="size-4" />
                      <span>{t('login.signingIn')}</span>
                    </>
                  ) : (
                    t('login.submitButton')
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          <p className="m-0 text-center text-xs leading-relaxed text-muted-foreground">
            {t('login.footerNote')}
          </p>
        </EnterReveal>
      </div>
    </div>
  );
}
