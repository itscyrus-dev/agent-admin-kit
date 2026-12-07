import { IconBuildingCommunity, IconLock, IconUserEdit } from '@tabler/icons-react';
import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { AuthUserProfile } from '@shared/auth';
import { useAuth } from '@/auth';
import { PasswordInput } from '@/components/common/PasswordInput';
import { useToast } from '@/components/common/toastContext';
import { Avatar, AvatarBadge, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, FieldDescription, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { useI18n } from '@/i18n';
import { authApi } from '@/lib/adminApi';
import { getInitials } from '@/lib/format';
import { HttpApiError } from '@/lib/http';
import { cn } from '@/lib/utils';

type ProfileSection = 'basic' | 'password';

interface ProfileErrors {
  name?: string;
  email?: string;
  phone?: string;
  bio?: string;
}

interface PasswordErrors {
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ProfileContentProps {
  user: AuthUserProfile;
  onProfileUpdated: (profile: AuthUserProfile) => void;
}

function ProfileContent({ user, onProfileUpdated }: ProfileContentProps) {
  const { t } = useI18n();
  const { showToast } = useToast();
  const idPrefix = useId();

  const [activeSection, setActiveSection] = useState<ProfileSection>('basic');

  // Basic info state
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [phone, setPhone] = useState(user.phone);
  const [bio, setBio] = useState(user.bio);
  const [profileErrors, setProfileErrors] = useState<ProfileErrors>({});
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<PasswordErrors>({});
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  const basicTabRef = useRef<HTMLButtonElement>(null);
  const passwordTabRef = useRef<HTMLButtonElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);
  const bioRef = useRef<HTMLTextAreaElement>(null);
  const currentPasswordRef = useRef<HTMLInputElement>(null);
  const newPasswordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);

  const isProfileDirty =
    name.trim() !== user.name ||
    email.trim().toLowerCase() !== user.email.toLowerCase() ||
    phone.trim() !== user.phone ||
    bio.trim() !== user.bio;

  const validateProfileField = (
    field: keyof ProfileErrors,
    values: { name: string; email: string; phone: string; bio: string },
  ): string | undefined => {
    switch (field) {
      case 'name': {
        const trimmed = values.name.trim();
        if (!trimmed) return t('profile.error.nameRequired');
        return undefined;
      }
      case 'email': {
        const trimmed = values.email.trim();
        if (!trimmed) return t('profile.error.emailRequired');
        if (!EMAIL_PATTERN.test(trimmed)) return t('profile.error.emailInvalid');
        return undefined;
      }
      case 'phone': {
        if (values.phone.trim().length > 30) return t('profile.error.phoneInvalid');
        return undefined;
      }
      case 'bio': {
        if (values.bio.trim().length > 300) return t('profile.error.bioTooLong');
        return undefined;
      }
    }
  };

  const validatePasswordField = (
    field: keyof PasswordErrors,
    values: { currentPassword: string; newPassword: string; confirmPassword: string },
  ): string | undefined => {
    const current = values.currentPassword.trim();
    const next = values.newPassword.trim();
    const confirm = values.confirmPassword.trim();

    switch (field) {
      case 'currentPassword':
        if (!current) return t('profile.error.currentPasswordRequired');
        return undefined;
      case 'newPassword':
        if (!next) return t('profile.error.newPasswordRequired');
        if (next.length < 8) return t('profile.error.newPasswordMin');
        if (current && next === current) return t('profile.error.newPasswordSame');
        return undefined;
      case 'confirmPassword':
        if (!confirm) return t('profile.error.confirmPasswordRequired');
        if (next !== confirm) return t('profile.error.confirmPasswordMismatch');
        return undefined;
    }
  };

  const handleProfileBlur = (field: keyof ProfileErrors) => {
    const error = validateProfileField(field, { name, email, phone, bio });
    setProfileErrors((prev) => ({ ...prev, [field]: error }));
  };

  const handlePasswordBlur = (field: keyof PasswordErrors) => {
    const values = { currentPassword, newPassword, confirmPassword };
    if (!values[field]) return;
    const error = validatePasswordField(field, values);
    setPasswordErrors((prev) => ({ ...prev, [field]: error }));
  };

  const handleResetProfile = () => {
    setName(user.name);
    setEmail(user.email);
    setPhone(user.phone);
    setBio(user.bio);
    setProfileErrors({});
  };

  const handleProfileSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingProfile) return;

    const values = { name, email, phone, bio };
    const nextErrors: ProfileErrors = {
      name: validateProfileField('name', values),
      email: validateProfileField('email', values),
      phone: validateProfileField('phone', values),
      bio: validateProfileField('bio', values),
    };
    setProfileErrors(nextErrors);

    if (nextErrors.name) {
      nameRef.current?.focus();
      return;
    }
    if (nextErrors.email) {
      emailRef.current?.focus();
      return;
    }
    if (nextErrors.phone) {
      phoneRef.current?.focus();
      return;
    }
    if (nextErrors.bio) {
      bioRef.current?.focus();
      return;
    }

    setIsSavingProfile(true);
    try {
      const result = await authApi.updateProfile({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
      });
      onProfileUpdated(result.user);
      setName(result.user.name);
      setEmail(result.user.email);
      setPhone(result.user.phone);
      setBio(result.user.bio);
      setProfileErrors({});
      showToast({
        variant: 'success',
        title: t('profile.basic.savedTitle'),
        description: t('profile.basic.savedDesc'),
        duration: 3500,
      });
    } catch (err: unknown) {
      if (err instanceof HttpApiError && err.status === 409) {
        const message = t('profile.error.emailConflict');
        setProfileErrors((prev) => ({ ...prev, email: message }));
        emailRef.current?.focus();
        showToast({
          variant: 'error',
          title: t('profile.basic.errorTitle'),
          description: message,
          duration: 4500,
        });
      } else {
        showToast({
          variant: 'error',
          title: t('profile.basic.errorTitle'),
          description: err instanceof Error ? err.message : undefined,
          duration: 4500,
        });
      }
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSavingPassword) return;

    const values = { currentPassword, newPassword, confirmPassword };
    const nextErrors: PasswordErrors = {
      currentPassword: validatePasswordField('currentPassword', values),
      newPassword: validatePasswordField('newPassword', values),
      confirmPassword: validatePasswordField('confirmPassword', values),
    };
    setPasswordErrors(nextErrors);

    if (nextErrors.currentPassword) {
      currentPasswordRef.current?.focus();
      return;
    }
    if (nextErrors.newPassword) {
      newPasswordRef.current?.focus();
      return;
    }
    if (nextErrors.confirmPassword) {
      confirmPasswordRef.current?.focus();
      return;
    }

    setIsSavingPassword(true);
    try {
      await authApi.changePassword({
        currentPassword: currentPassword.trim(),
        newPassword: newPassword.trim(),
        confirmPassword: confirmPassword.trim(),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordErrors({});
      showToast({
        variant: 'success',
        title: t('profile.password.savedTitle'),
        description: t('profile.password.savedDesc'),
        duration: 4000,
      });
    } catch (err: unknown) {
      if (err instanceof HttpApiError && err.status === 400) {
        const isWrongCurrent = err.message.toLowerCase().includes('current password');
        const message = isWrongCurrent
          ? t('profile.error.currentPasswordInvalid')
          : err.message;
        if (isWrongCurrent) {
          setPasswordErrors((prev) => ({ ...prev, currentPassword: message }));
          currentPasswordRef.current?.focus();
        }
        showToast({
          variant: 'error',
          title: t('profile.password.errorTitle'),
          description: message,
          duration: 4500,
        });
      } else {
        showToast({
          variant: 'error',
          title: t('profile.password.errorTitle'),
          description: err instanceof Error ? err.message : undefined,
          duration: 4500,
        });
      }
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (
      event.key === 'ArrowDown' ||
      event.key === 'ArrowUp' ||
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowRight' ||
      event.key === 'Home' ||
      event.key === 'End'
    ) {
      event.preventDefault();
      const next: ProfileSection =
        event.key === 'Home'
          ? 'basic'
          : event.key === 'End'
            ? 'password'
            : activeSection === 'basic'
              ? 'password'
              : 'basic';
      setActiveSection(next);
      if (next === 'basic') {
        basicTabRef.current?.focus();
      } else {
        passwordTabRef.current?.focus();
      }
    }
  };

  const initials = getInitials(user.name);
  const basicTabId = `${idPrefix}-tab-basic`;
  const passwordTabId = `${idPrefix}-tab-password`;
  const basicPanelId = `${idPrefix}-panel-basic`;
  const passwordPanelId = `${idPrefix}-panel-password`;
  const basicHeadingId = `${idPrefix}-heading-basic`;
  const passwordHeadingId = `${idPrefix}-heading-password`;

  const navItems: ReadonlyArray<{
    id: ProfileSection;
    tabId: string;
    panelId: string;
    label: string;
    icon: typeof IconUserEdit;
    ref: typeof basicTabRef;
  }> = [
    {
      id: 'basic',
      tabId: basicTabId,
      panelId: basicPanelId,
      label: t('profile.tab.basic'),
      icon: IconUserEdit,
      ref: basicTabRef,
    },
    {
      id: 'password',
      tabId: passwordTabId,
      panelId: passwordPanelId,
      label: t('profile.tab.password'),
      icon: IconLock,
      ref: passwordTabRef,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
      <aside className="overflow-hidden rounded-2xl border border-border bg-card shadow-[var(--surface-shadow)]">
        <div className="flex flex-col items-center px-5 pt-8 pb-6 text-center">
          <Avatar className="size-20 ring-1 ring-border">
            <AvatarFallback className="bg-[var(--selected-bg)] text-xl font-semibold text-[var(--selected-foreground)]">
              {initials}
            </AvatarFallback>
            <AvatarBadge className="size-3.5 bg-[var(--success)]" />
          </Avatar>

          <h2 className="mt-4 mb-0 max-w-full truncate text-base font-semibold tracking-tight text-foreground">
            {user.name}
          </h2>
          <p className="mt-0.5 mb-0 max-w-full truncate text-xs text-muted-foreground">
            {user.username}
          </p>

          {user.departmentName ? (
            <div className="mt-3 inline-flex max-w-full items-center gap-1.5 text-xs text-muted-foreground">
              <IconBuildingCommunity
                aria-hidden="true"
                className="size-3.5 shrink-0 text-muted-foreground/80"
              />
              <span className="truncate">{user.departmentName}</span>
            </div>
          ) : null}

          {user.roleNames.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
              {user.roleNames.map((roleName) => (
                <Badge
                  key={roleName}
                  variant="secondary"
                  className="text-[11px] font-medium"
                >
                  {roleName}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>

        <Separator />

        <div
          role="tablist"
          aria-label={t('profile.tabsLabel')}
          className="flex flex-row gap-1.5 p-3 lg:flex-col"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const selected = activeSection === item.id;
            return (
              <button
                key={item.id}
                ref={item.ref}
                id={item.tabId}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls={item.panelId}
                tabIndex={selected ? 0 : -1}
                onClick={() => setActiveSection(item.id)}
                onKeyDown={handleTabKeyDown}
                className={cn(
                  'touch-target flex h-10 flex-1 cursor-pointer items-center justify-center gap-2.5 rounded-lg px-3.5 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none lg:flex-none lg:justify-start',
                  selected
                    ? 'bg-primary font-medium text-primary-foreground shadow-xs'
                    : 'font-normal text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <Icon aria-hidden="true" className="size-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>
      </aside>

      <section className="rounded-2xl border border-border bg-card p-6 shadow-[var(--surface-shadow)] sm:p-8">
        {activeSection === 'basic' ? (
          <div id={basicPanelId} role="tabpanel" aria-labelledby={basicTabId}>
            <div className="border-b border-border/70 pb-5">
              <h2
                id={basicHeadingId}
                className="m-0 text-lg font-semibold tracking-tight text-foreground"
              >
                {t('profile.basic.title')}
              </h2>
              <p className="mt-1 mb-0 text-sm text-muted-foreground">
                {t('profile.basic.desc')}
              </p>
            </div>

            <form
              onSubmit={(event) => {
                void handleProfileSubmit(event);
              }}
              aria-labelledby={basicHeadingId}
              noValidate
              className="mt-6 max-w-2xl space-y-5"
            >
              <Field
                data-invalid={Boolean(profileErrors.name)}
                className="grid grid-cols-1 gap-1.5 sm:grid-cols-[100px_minmax(0,1fr)] sm:items-start sm:gap-x-5"
              >
                <Label
                  htmlFor={`${idPrefix}-name`}
                  className="text-sm font-medium text-foreground sm:justify-end sm:pt-2.5 sm:text-right"
                >
                  <span>{t('profile.field.name')}</span>
                  <span aria-hidden="true" className="text-destructive">
                    *
                  </span>
                </Label>
                <div className="space-y-1.5">
                  <Input
                    ref={nameRef}
                    id={`${idPrefix}-name`}
                    name="name"
                    type="text"
                    value={name}
                    disabled={isSavingProfile}
                    onChange={(event) => {
                      const next = event.target.value;
                      setName(next);
                      if (profileErrors.name) {
                        setProfileErrors((prev) => ({
                          ...prev,
                          name: validateProfileField('name', {
                            name: next,
                            email,
                            phone,
                            bio,
                          }),
                        }));
                      }
                    }}
                    onBlur={() => handleProfileBlur('name')}
                    placeholder={t('profile.field.namePlaceholder')}
                    autoComplete="name"
                    enterKeyHint="next"
                    maxLength={60}
                    required
                    aria-invalid={Boolean(profileErrors.name)}
                    aria-describedby={
                      profileErrors.name ? `${idPrefix}-name-error` : undefined
                    }
                    className="h-10 rounded-lg border-border bg-card px-3 text-sm"
                  />
                  {profileErrors.name ? (
                    <FieldError id={`${idPrefix}-name-error`}>
                      {profileErrors.name}
                    </FieldError>
                  ) : null}
                </div>
              </Field>

              <Field className="grid grid-cols-1 gap-1.5 sm:grid-cols-[100px_minmax(0,1fr)] sm:items-start sm:gap-x-5">
                <Label
                  htmlFor={`${idPrefix}-username`}
                  className="text-sm font-medium text-foreground sm:justify-end sm:pt-2.5 sm:text-right"
                >
                  {t('profile.field.username')}
                </Label>
                <div className="space-y-1">
                  <Input
                    id={`${idPrefix}-username`}
                    name="username"
                    type="text"
                    value={user.username}
                    disabled
                    aria-describedby={`${idPrefix}-username-hint`}
                    className="h-10 rounded-lg border-border bg-muted/50 px-3 text-sm text-muted-foreground"
                  />
                  <FieldDescription
                    id={`${idPrefix}-username-hint`}
                    className="text-xs"
                  >
                    {t('profile.field.usernameHint')}
                  </FieldDescription>
                </div>
              </Field>

              <Field className="grid grid-cols-1 gap-1.5 sm:grid-cols-[100px_minmax(0,1fr)] sm:items-start sm:gap-x-5">
                <span className="text-sm font-medium text-foreground sm:pt-2 sm:text-right">
                  {t('profile.field.roles')}
                </span>
                <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-lg border border-border bg-muted/40 px-3 py-1.5">
                  {user.roleNames.map((roleName) => (
                    <Badge
                      key={roleName}
                      variant="secondary"
                      className="text-xs font-medium"
                    >
                      {roleName}
                    </Badge>
                  ))}
                  {user.departmentName ? (
                    <span className="ml-auto text-xs text-muted-foreground">
                      {t('profile.field.department')}: {user.departmentName}
                    </span>
                  ) : null}
                </div>
              </Field>

              <Field
                data-invalid={Boolean(profileErrors.email)}
                className="grid grid-cols-1 gap-1.5 sm:grid-cols-[100px_minmax(0,1fr)] sm:items-start sm:gap-x-5"
              >
                <Label
                  htmlFor={`${idPrefix}-email`}
                  className="text-sm font-medium text-foreground sm:justify-end sm:pt-2.5 sm:text-right"
                >
                  <span>{t('profile.field.email')}</span>
                  <span aria-hidden="true" className="text-destructive">
                    *
                  </span>
                </Label>
                <div className="space-y-1.5">
                  <Input
                    ref={emailRef}
                    id={`${idPrefix}-email`}
                    name="email"
                    type="email"
                    value={email}
                    disabled={isSavingProfile}
                    onChange={(event) => {
                      const next = event.target.value;
                      setEmail(next);
                      if (profileErrors.email) {
                        setProfileErrors((prev) => ({
                          ...prev,
                          email: validateProfileField('email', {
                            name,
                            email: next,
                            phone,
                            bio,
                          }),
                        }));
                      }
                    }}
                    onBlur={() => handleProfileBlur('email')}
                    placeholder={t('profile.field.emailPlaceholder')}
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="next"
                    maxLength={120}
                    required
                    aria-invalid={Boolean(profileErrors.email)}
                    aria-describedby={
                      profileErrors.email ? `${idPrefix}-email-error` : undefined
                    }
                    className="h-10 rounded-lg border-border bg-card px-3 text-sm"
                  />
                  {profileErrors.email ? (
                    <FieldError id={`${idPrefix}-email-error`}>
                      {profileErrors.email}
                    </FieldError>
                  ) : null}
                </div>
              </Field>

              <Field
                data-invalid={Boolean(profileErrors.phone)}
                className="grid grid-cols-1 gap-1.5 sm:grid-cols-[100px_minmax(0,1fr)] sm:items-start sm:gap-x-5"
              >
                <Label
                  htmlFor={`${idPrefix}-phone`}
                  className="text-sm font-medium text-foreground sm:justify-end sm:pt-2.5 sm:text-right"
                >
                  {t('profile.field.phone')}
                </Label>
                <div className="space-y-1.5">
                  <Input
                    ref={phoneRef}
                    id={`${idPrefix}-phone`}
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    disabled={isSavingProfile}
                    onChange={(event) => {
                      const next = event.target.value;
                      setPhone(next);
                      if (profileErrors.phone) {
                        setProfileErrors((prev) => ({
                          ...prev,
                          phone: validateProfileField('phone', {
                            name,
                            email,
                            phone: next,
                            bio,
                          }),
                        }));
                      }
                    }}
                    onBlur={() => handleProfileBlur('phone')}
                    placeholder={t('profile.field.phonePlaceholder')}
                    autoComplete="tel"
                    enterKeyHint="next"
                    maxLength={30}
                    aria-invalid={Boolean(profileErrors.phone)}
                    aria-describedby={
                      profileErrors.phone ? `${idPrefix}-phone-error` : undefined
                    }
                    className="h-10 rounded-lg border-border bg-card px-3 text-sm tabular-nums"
                  />
                  {profileErrors.phone ? (
                    <FieldError id={`${idPrefix}-phone-error`}>
                      {profileErrors.phone}
                    </FieldError>
                  ) : null}
                </div>
              </Field>

              <Field
                data-invalid={Boolean(profileErrors.bio)}
                className="grid grid-cols-1 gap-1.5 sm:grid-cols-[100px_minmax(0,1fr)] sm:items-start sm:gap-x-5"
              >
                <Label
                  htmlFor={`${idPrefix}-bio`}
                  className="text-sm font-medium text-foreground sm:justify-end sm:pt-2.5 sm:text-right"
                >
                  {t('profile.field.bio')}
                </Label>
                <div className="space-y-1.5">
                  <Textarea
                    ref={bioRef}
                    id={`${idPrefix}-bio`}
                    name="bio"
                    rows={4}
                    value={bio}
                    disabled={isSavingProfile}
                    onChange={(event) => {
                      const next = event.target.value;
                      setBio(next);
                      if (profileErrors.bio) {
                        setProfileErrors((prev) => ({
                          ...prev,
                          bio: validateProfileField('bio', {
                            name,
                            email,
                            phone,
                            bio: next,
                          }),
                        }));
                      }
                    }}
                    onBlur={() => handleProfileBlur('bio')}
                    placeholder={t('profile.field.bioPlaceholder')}
                    maxLength={300}
                    aria-invalid={Boolean(profileErrors.bio)}
                    aria-describedby={
                      profileErrors.bio ? `${idPrefix}-bio-error` : undefined
                    }
                    className="min-h-24 resize-y rounded-lg border-border bg-card px-3 py-2 text-sm"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      {profileErrors.bio ? (
                        <FieldError id={`${idPrefix}-bio-error`}>
                          {profileErrors.bio}
                        </FieldError>
                      ) : null}
                    </div>
                    <span className="text-xs text-muted-foreground tabular-nums">
                      {bio.length} / 300
                    </span>
                  </div>
                </div>
              </Field>

              <div className="flex flex-wrap items-center gap-3 pt-2 sm:pl-[120px]">
                <Button
                  type="submit"
                  variant="default"
                  disabled={isSavingProfile}
                  aria-busy={isSavingProfile}
                  className="touch-target h-10 rounded-lg px-5 text-sm font-medium"
                >
                  {isSavingProfile ? (
                    <>
                      <Spinner aria-hidden="true" className="size-4" />
                      <span>{t('profile.basic.saving')}</span>
                    </>
                  ) : (
                    t('profile.basic.submit')
                  )}
                </Button>

                {isProfileDirty ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSavingProfile}
                    onClick={handleResetProfile}
                    className="touch-target h-10 rounded-lg px-4 text-sm"
                  >
                    {t('common.reset')}
                  </Button>
                ) : null}
              </div>
            </form>
          </div>
        ) : (
          <div id={passwordPanelId} role="tabpanel" aria-labelledby={passwordTabId}>
            <div className="border-b border-border/70 pb-5">
              <h2
                id={passwordHeadingId}
                className="m-0 text-lg font-semibold tracking-tight text-foreground"
              >
                {t('profile.password.title')}
              </h2>
              <p className="mt-1 mb-0 text-sm text-muted-foreground">
                {t('profile.password.desc')}
              </p>
            </div>

            <form
              onSubmit={(event) => {
                void handlePasswordSubmit(event);
              }}
              aria-labelledby={passwordHeadingId}
              noValidate
              className="mt-6 max-w-2xl space-y-5"
            >
              <input
                type="text"
                name="username"
                value={user.username}
                autoComplete="username"
                readOnly
                tabIndex={-1}
                aria-hidden="true"
                className="visually-hidden"
              />

              <Field
                data-invalid={Boolean(passwordErrors.currentPassword)}
                className="grid grid-cols-1 gap-1.5 sm:grid-cols-[120px_minmax(0,1fr)] sm:items-start sm:gap-x-5"
              >
                <Label
                  htmlFor={`${idPrefix}-current-password`}
                  className="text-sm font-medium text-foreground sm:justify-end sm:pt-2.5 sm:text-right"
                >
                  <span>{t('profile.field.currentPassword')}</span>
                  <span aria-hidden="true" className="text-destructive">
                    *
                  </span>
                </Label>
                <div className="space-y-1.5">
                  <PasswordInput
                    ref={currentPasswordRef}
                    id={`${idPrefix}-current-password`}
                    name="currentPassword"
                    value={currentPassword}
                    disabled={isSavingPassword}
                    onChange={(event) => {
                      const next = event.target.value;
                      setCurrentPassword(next);
                      if (passwordErrors.currentPassword) {
                        setPasswordErrors((prev) => ({
                          ...prev,
                          currentPassword: validatePasswordField('currentPassword', {
                            currentPassword: next,
                            newPassword,
                            confirmPassword,
                          }),
                        }));
                      }
                    }}
                    onBlur={() => handlePasswordBlur('currentPassword')}
                    placeholder={t('profile.field.currentPasswordPlaceholder')}
                    autoComplete="current-password"
                    enterKeyHint="next"
                    required
                    aria-invalid={Boolean(passwordErrors.currentPassword)}
                    aria-describedby={
                      passwordErrors.currentPassword
                        ? `${idPrefix}-current-password-error`
                        : undefined
                    }
                    groupClassName="h-10 rounded-lg border-border bg-card"
                  />
                  {passwordErrors.currentPassword ? (
                    <FieldError id={`${idPrefix}-current-password-error`}>
                      {passwordErrors.currentPassword}
                    </FieldError>
                  ) : null}
                </div>
              </Field>

              <Field
                data-invalid={Boolean(passwordErrors.newPassword)}
                className="grid grid-cols-1 gap-1.5 sm:grid-cols-[120px_minmax(0,1fr)] sm:items-start sm:gap-x-5"
              >
                <Label
                  htmlFor={`${idPrefix}-new-password`}
                  className="text-sm font-medium text-foreground sm:justify-end sm:pt-2.5 sm:text-right"
                >
                  <span>{t('profile.field.newPassword')}</span>
                  <span aria-hidden="true" className="text-destructive">
                    *
                  </span>
                </Label>
                <div className="space-y-1.5">
                  <PasswordInput
                    ref={newPasswordRef}
                    id={`${idPrefix}-new-password`}
                    name="newPassword"
                    value={newPassword}
                    disabled={isSavingPassword}
                    onChange={(event) => {
                      const next = event.target.value;
                      setNewPassword(next);
                      if (
                        passwordErrors.newPassword ||
                        passwordErrors.confirmPassword
                      ) {
                        setPasswordErrors((prev) => ({
                          ...prev,
                          newPassword: prev.newPassword
                            ? validatePasswordField('newPassword', {
                                currentPassword,
                                newPassword: next,
                                confirmPassword,
                              })
                            : undefined,
                          confirmPassword: prev.confirmPassword
                            ? validatePasswordField('confirmPassword', {
                                currentPassword,
                                newPassword: next,
                                confirmPassword,
                              })
                            : undefined,
                        }));
                      }
                    }}
                    onBlur={() => handlePasswordBlur('newPassword')}
                    placeholder={t('profile.field.newPasswordPlaceholder')}
                    autoComplete="new-password"
                    enterKeyHint="next"
                    minLength={8}
                    maxLength={128}
                    required
                    aria-invalid={Boolean(passwordErrors.newPassword)}
                    aria-describedby={
                      passwordErrors.newPassword
                        ? `${idPrefix}-new-password-hint ${idPrefix}-new-password-error`
                        : `${idPrefix}-new-password-hint`
                    }
                    groupClassName="h-10 rounded-lg border-border bg-card"
                  />
                  <FieldDescription
                    id={`${idPrefix}-new-password-hint`}
                    className="text-xs"
                  >
                    {t('profile.field.newPasswordHint')}
                  </FieldDescription>
                  {passwordErrors.newPassword ? (
                    <FieldError id={`${idPrefix}-new-password-error`}>
                      {passwordErrors.newPassword}
                    </FieldError>
                  ) : null}
                </div>
              </Field>

              <Field
                data-invalid={Boolean(passwordErrors.confirmPassword)}
                className="grid grid-cols-1 gap-1.5 sm:grid-cols-[120px_minmax(0,1fr)] sm:items-start sm:gap-x-5"
              >
                <Label
                  htmlFor={`${idPrefix}-confirm-password`}
                  className="text-sm font-medium text-foreground sm:justify-end sm:pt-2.5 sm:text-right"
                >
                  <span>{t('profile.field.confirmPassword')}</span>
                  <span aria-hidden="true" className="text-destructive">
                    *
                  </span>
                </Label>
                <div className="space-y-1.5">
                  <PasswordInput
                    ref={confirmPasswordRef}
                    id={`${idPrefix}-confirm-password`}
                    name="confirmPassword"
                    value={confirmPassword}
                    disabled={isSavingPassword}
                    onChange={(event) => {
                      const next = event.target.value;
                      setConfirmPassword(next);
                      if (passwordErrors.confirmPassword) {
                        setPasswordErrors((prev) => ({
                          ...prev,
                          confirmPassword: validatePasswordField('confirmPassword', {
                            currentPassword,
                            newPassword,
                            confirmPassword: next,
                          }),
                        }));
                      }
                    }}
                    onBlur={() => handlePasswordBlur('confirmPassword')}
                    placeholder={t('profile.field.confirmPasswordPlaceholder')}
                    autoComplete="new-password"
                    enterKeyHint="done"
                    minLength={8}
                    maxLength={128}
                    required
                    aria-invalid={Boolean(passwordErrors.confirmPassword)}
                    aria-describedby={
                      passwordErrors.confirmPassword
                        ? `${idPrefix}-confirm-password-error`
                        : undefined
                    }
                    groupClassName="h-10 rounded-lg border-border bg-card"
                  />
                  {passwordErrors.confirmPassword ? (
                    <FieldError id={`${idPrefix}-confirm-password-error`}>
                      {passwordErrors.confirmPassword}
                    </FieldError>
                  ) : null}
                </div>
              </Field>

              <div className="flex flex-wrap items-center gap-3 pt-2 sm:pl-[140px]">
                <Button
                  type="submit"
                  variant="default"
                  disabled={isSavingPassword}
                  aria-busy={isSavingPassword}
                  className="touch-target h-10 rounded-lg px-5 text-sm font-medium"
                >
                  {isSavingPassword ? (
                    <>
                      <Spinner aria-hidden="true" className="size-4" />
                      <span>{t('profile.password.saving')}</span>
                    </>
                  ) : (
                    t('profile.password.submit')
                  )}
                </Button>
              </div>
            </form>
          </div>
        )}
      </section>
    </div>
  );
}

export function ProfilePage() {
  const { user, setUserProfile } = useAuth();
  if (!user) return null;

  return <ProfileContent key={user.id} user={user} onProfileUpdated={setUserProfile} />;
}
