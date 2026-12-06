import { IconChartBar, IconSettings } from '@tabler/icons-react';
import { useRef, useState, type FormEvent } from 'react';
import { DEMO_MODE } from '@/auth/demoMode';
import { EnterReveal } from '@/components/common/MotionPrimitives';
import { PasswordInput } from '@/components/common/PasswordInput';
import { useToast } from '@/components/common/toastContext';
import { SliderVerify } from '@/components/kit';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldError, FieldGroup } from '@/components/ui/field';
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
import { Spinner } from '@/components/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { ThemePreference } from '@/hooks/useThemeMode';
import { useI18n } from '@/i18n';
import { HttpApiError } from '@/lib/http';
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
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const sliderThumbRef = useRef<HTMLButtonElement>(null);

  const [username, setUsername] = useState(
    defaultAccount || (DEMO_MODE ? 'super' : ''),
  );
  const [password, setPassword] = useState(DEMO_MODE ? '123456' : '');
  const [remember, setRemember] = useState(true);
  const [isSliderVerified, setIsSliderVerified] = useState(false);
  const [hasUsernameError, setHasUsernameError] = useState(false);
  const [hasPasswordError, setHasPasswordError] = useState(false);
  const [hasSliderError, setHasSliderError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const matchedPresetId =
    DEMO_ACCOUNT_PRESETS.find(
      (preset) => preset.username === username.trim() && preset.password === password,
    )?.id ?? '';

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
    const missingSlider = !isSliderVerified;

    setHasUsernameError(missingUsername);
    setHasPasswordError(missingPassword);
    setHasSliderError(missingSlider);

    if (missingUsername) {
      usernameRef.current?.focus();
      return;
    }
    if (missingPassword) {
      passwordRef.current?.focus();
      return;
    }
    if (missingSlider) {
      sliderThumbRef.current?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      await onLogin({
        username: trimmedUsername,
        password: trimmedPassword,
        remember,
      });
    } catch (err: unknown) {
      setIsSliderVerified(false);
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
      className="fixed inset-0 z-50 flex min-h-dvh w-full overflow-y-auto bg-card text-foreground"
    >
      <div className="fixed top-4 right-4 z-20 flex items-center gap-0.5 rounded-full border border-border/70 bg-muted/75 px-1.5 py-1 backdrop-blur-xs">
        {onOpenPreferences ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                data-slot="login-preferences-trigger"
                aria-label={t('topbar.preferences')}
                onClick={onOpenPreferences}
                className="touch-target size-8 rounded-full border-0 text-foreground/85 hover:bg-foreground/6 hover:text-foreground"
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
            variant="topbar"
            themePreference={themePreference}
            onCycleTheme={onCycleTheme}
          />
        ) : null}

        <LanguageSwitcher variant="topbar" />
      </div>

      <LoginShowcase />

      <div className="flex flex-1 flex-col items-center justify-center bg-card px-6 py-12 sm:px-10 lg:border-l lg:border-border/60">
        <EnterReveal y={10} className="flex w-full max-w-[380px] flex-col gap-7">
          <div className="flex items-center justify-center gap-2.5 lg:hidden">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs"
            >
              <IconChartBar className="size-4" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-foreground">
              {t('brand.name')}
            </span>
          </div>

          <div className="space-y-2">
            <h1 className="m-0 text-3xl font-bold tracking-tight text-foreground">
              {t('login.welcomeTitle')}
            </h1>
            <p className="m-0 text-sm text-muted-foreground">
              {t('login.welcomeDesc')}
            </p>
          </div>

          <form
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
            noValidate
            className="flex flex-col gap-4"
          >
            {DEMO_MODE ? (
              <Select
                value={matchedPresetId}
                disabled={isSubmitting}
                onValueChange={(value) => {
                  const preset = DEMO_ACCOUNT_PRESETS.find((item) => item.id === value);
                  if (preset) applyPreset(preset);
                }}
              >
                <SelectTrigger
                  data-slot="login-demo-select"
                  aria-label={t('login.quickAccounts')}
                  className="h-10 w-full rounded-lg border-border bg-card px-3 text-sm"
                >
                  <SelectValue placeholder={t('login.quickAccounts')} />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {DEMO_ACCOUNT_PRESETS.map((preset) => (
                      <SelectItem key={preset.id} value={preset.id}>
                        {t(preset.labelKey)}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            ) : null}

            <FieldGroup className="gap-4">
              <Field data-invalid={hasUsernameError}>
                <Label htmlFor="login-account" className="visually-hidden">
                  {t('login.accountLabel')}
                </Label>
                <Input
                  ref={usernameRef}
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
                  className="h-10 rounded-lg border-border bg-card px-3 text-sm"
                />
                {hasUsernameError ? (
                  <FieldError id="login-account-error">
                    {t('login.accountRequired')}
                  </FieldError>
                ) : null}
              </Field>

              <Field data-invalid={hasPasswordError}>
                <Label htmlFor="login-password" className="visually-hidden">
                  {t('login.passwordLabel')}
                </Label>
                <PasswordInput
                  ref={passwordRef}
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
                  groupClassName="h-10 rounded-lg border-border bg-card"
                />
                {hasPasswordError ? (
                  <FieldError id="login-password-error">
                    {t('login.passwordRequired')}
                  </FieldError>
                ) : null}
              </Field>

              <Field data-invalid={hasSliderError}>
                <SliderVerify
                  thumbRef={sliderThumbRef}
                  id="login-slider-verify"
                  verified={isSliderVerified}
                  invalid={hasSliderError}
                  disabled={isSubmitting}
                  promptText={t('login.sliderPrompt')}
                  successText={t('login.sliderSuccess')}
                  ariaLabel={t('login.sliderAriaLabel')}
                  ariaDescribedBy={hasSliderError ? 'login-slider-error' : undefined}
                  onVerifiedChange={(next) => {
                    setIsSliderVerified(next);
                    if (next && hasSliderError) setHasSliderError(false);
                  }}
                />
                {hasSliderError ? (
                  <FieldError id="login-slider-error">
                    {t('login.sliderRequired')}
                  </FieldError>
                ) : null}
              </Field>
            </FieldGroup>

            <div className="flex items-center gap-2 pt-0.5">
              <Checkbox
                id="login-remember"
                checked={remember}
                disabled={isSubmitting}
                onCheckedChange={(checked) => setRemember(checked === true)}
              />
              <Label
                htmlFor="login-remember"
                className="cursor-pointer text-sm font-normal text-muted-foreground"
              >
                {t('login.remember')}
              </Label>
            </div>

            <Button
              type="submit"
              variant="default"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="touch-target mt-1 h-10 w-full rounded-lg text-sm font-medium"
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
        </EnterReveal>
      </div>
    </div>
  );
}
