import { IconUser } from '@tabler/icons-react';
import { useState, type FormEvent } from 'react';
import { PasswordInput } from '@/components/common/PasswordInput';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { useI18n } from '@/i18n';

interface LockScreenDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userName: string;
  onLock: (passcode: string) => void;
}

export function LockScreenDialog({
  open,
  onOpenChange,
  userName,
  onLock,
}: LockScreenDialogProps) {
  const { t } = useI18n();
  const [passcode, setPasscode] = useState('');
  const [hasError, setHasError] = useState(false);

  const handleOpenChange = (next: boolean) => {
    onOpenChange(next);
    if (!next) {
      setPasscode('');
      setHasError(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = passcode.trim();
    if (!trimmed) {
      setHasError(true);
      return;
    }
    setPasscode('');
    setHasError(false);
    onLock(trimmed);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="rounded-2xl p-6 sm:max-w-[420px]">
        <DialogHeader className="border-b border-border pb-3">
          <DialogTitle className="text-base font-semibold">
            {t('lock.dialogTitle')}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {t('lock.dialogDescription')}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col items-center gap-5 pt-2"
        >
          <div className="flex flex-col items-center gap-2.5">
            <Avatar className="size-16 ring-1 ring-border">
              <AvatarFallback className="bg-secondary text-foreground">
                <IconUser aria-hidden="true" className="size-7" />
              </AvatarFallback>
            </Avatar>
            <span className="text-base font-semibold tracking-tight text-foreground">
              {userName}
            </span>
          </div>

          <FieldGroup className="w-full gap-4">
            <Field data-invalid={hasError}>
              <FieldLabel htmlFor="lock-passcode" className="sr-only">
                {t('lock.passcodeLabel')}
              </FieldLabel>
              <PasswordInput
                id="lock-passcode"
                name="passcode"
                value={passcode}
                onChange={(e) => {
                  setPasscode(e.target.value);
                  if (hasError) setHasError(false);
                }}
                placeholder={t('lock.passcodePlaceholder')}
                aria-invalid={hasError}
                aria-describedby={hasError ? 'lock-passcode-error' : undefined}
                autoFocus
                autoComplete="new-password"
                enterKeyHint="done"
                required
              />
              {hasError ? (
                <FieldError id="lock-passcode-error">
                  {t('lock.passcodeRequired')}
                </FieldError>
              ) : null}
            </Field>

            <Button
              type="submit"
              variant="default"
              className="touch-target h-10 w-full rounded-xl text-sm font-medium"
            >
              {t('lock.submitButton')}
            </Button>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
}
