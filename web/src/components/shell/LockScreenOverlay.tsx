import { IconLock, IconLockOpen, IconUser } from '@tabler/icons-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { PasswordInput } from '@/components/common/PasswordInput';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { useI18n } from '@/i18n';
import { MOTION_EASE_OUT } from '@/lib/motion';

interface LockScreenOverlayProps {
  userName: string;
  expectedPasscode: string;
  onUnlock: () => void;
}

export function LockScreenOverlay({
  userName,
  expectedPasscode,
  onUnlock,
}: LockScreenOverlayProps) {
  const { locale, t } = useI18n();
  const reduceMotion = useReducedMotion();
  const [now, setNow] = useState(() => new Date());
  const [showUnlockForm, setShowUnlockForm] = useState(false);
  const [inputPasscode, setInputPasscode] = useState('');
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 10_000);
    return () => window.clearInterval(id);
  }, []);

  const clock = useMemo(() => {
    const dateFormatter = new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    return {
      hours: String(now.getHours()).padStart(2, '0'),
      minutes: String(now.getMinutes()).padStart(2, '0'),
      period: now.getHours() >= 12 ? 'PM' : 'AM',
      dateLine: dateFormatter.format(now),
    };
  }, [locale, now]);

  const handleUnlockSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inputPasscode.trim() !== expectedPasscode) {
      setHasError(true);
      return;
    }
    setHasError(false);
    onUnlock();
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={t('lock.overlayLabel')}
      data-motion="lock-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduceMotion ? 0.08 : 0.2, ease: MOTION_EASE_OUT }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-background px-6 py-10 text-foreground"
    >
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setShowUnlockForm((prev) => !prev)}
        className="gap-1.5 rounded-full px-3 text-xs font-medium text-muted-foreground hover:text-foreground"
      >
        {showUnlockForm ? (
          <IconLockOpen aria-hidden="true" data-icon="inline-start" />
        ) : (
          <IconLock aria-hidden="true" data-icon="inline-start" />
        )}
        <span>{showUnlockForm ? t('lock.backToClock') : t('lock.clickToUnlock')}</span>
      </Button>

      <AnimatePresence mode="wait">
        {showUnlockForm ? (
          <motion.form
            key="unlock-form"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -6 }}
            transition={{
              duration: reduceMotion ? 0.08 : 0.18,
              ease: MOTION_EASE_OUT,
            }}
            onSubmit={handleUnlockSubmit}
            noValidate
            className="glass-panel flex w-full max-w-sm flex-col items-center gap-5 rounded-2xl p-6"
          >
            <div className="flex flex-col items-center gap-2">
              <Avatar className="size-16 ring-1 ring-border">
                <AvatarFallback className="bg-secondary text-foreground">
                  <IconUser aria-hidden="true" className="size-7" />
                </AvatarFallback>
              </Avatar>
              <div className="text-center">
                <p className="m-0 text-base font-semibold text-foreground">
                  {userName}
                </p>
                <p className="m-0 mt-0.5 text-xs text-muted-foreground">
                  {t('lock.unlockHint')}
                </p>
              </div>
            </div>

            <FieldGroup className="w-full gap-3.5">
              <Field data-invalid={hasError}>
                <FieldLabel htmlFor="unlock-passcode" className="sr-only">
                  {t('lock.unlockLabel')}
                </FieldLabel>
                <PasswordInput
                  id="unlock-passcode"
                  name="unlock-passcode"
                  value={inputPasscode}
                  onChange={(e) => {
                    setInputPasscode(e.target.value);
                    if (hasError) setHasError(false);
                  }}
                  placeholder={t('lock.unlockPlaceholder')}
                  aria-invalid={hasError}
                  aria-describedby={hasError ? 'unlock-passcode-error' : undefined}
                  autoFocus
                  autoComplete="current-password"
                  enterKeyHint="done"
                  required
                />
                {hasError ? (
                  <FieldError id="unlock-passcode-error">
                    {t('lock.unlockInvalid')}
                  </FieldError>
                ) : null}
              </Field>

              <Button
                type="submit"
                variant="default"
                className="touch-target h-10 w-full rounded-xl text-sm font-medium"
              >
                {t('lock.unlockButton')}
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={onUnlock}
                className="h-8 w-full rounded-xl text-xs text-muted-foreground hover:text-foreground"
              >
                {t('lock.resetLocalLock')}
              </Button>
            </FieldGroup>
          </motion.form>
        ) : (
          <motion.button
            key="lock-clock"
            type="button"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: -6 }}
            transition={{
              duration: reduceMotion ? 0.08 : 0.18,
              ease: MOTION_EASE_OUT,
            }}
            onClick={() => setShowUnlockForm(true)}
            aria-label={t('lock.unlockAria')}
            className="group flex flex-col items-center gap-6 rounded-3xl border-0 bg-transparent p-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <div className="flex items-center gap-4 sm:gap-6">
              <div className="glass-panel relative flex size-36 items-center justify-center rounded-3xl sm:size-52">
                <span className="absolute top-3.5 left-4 text-xs font-semibold tracking-wider text-muted-foreground">
                  {clock.period}
                </span>
                <span className="text-6xl font-bold tracking-tight text-foreground tabular-nums sm:text-8xl">
                  {clock.hours}
                </span>
              </div>
              <div className="glass-panel flex size-36 items-center justify-center rounded-3xl sm:size-52">
                <span className="text-6xl font-bold tracking-tight text-foreground tabular-nums sm:text-8xl">
                  {clock.minutes}
                </span>
              </div>
            </div>
            <p className="m-0 text-sm font-medium text-muted-foreground transition-colors group-hover:text-foreground">
              {clock.dateLine}
            </p>
          </motion.button>
        )}
      </AnimatePresence>

      <p className="m-0 text-xs text-muted-foreground">{t('lock.footer')}</p>
    </motion.div>
  );
}
