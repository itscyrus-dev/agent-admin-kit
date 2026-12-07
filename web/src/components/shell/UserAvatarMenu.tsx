import { IconBook, IconLogout, IconUser } from '@tabler/icons-react';
import { Suspense, lazy, useState } from 'react';
import { Avatar, AvatarBadge, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { usePointerDismissGuard } from '@/hooks/usePointerDismissGuard';
import { useI18n } from '@/i18n';
import { getInitials } from '@/lib/format';

const LazyDocsDialog = lazy(() =>
  import('./DocsDialog').then((m) => ({ default: m.DocsDialog })),
);

interface UserAvatarMenuProps {
  userName: string;
  userEmail: string;
  roleBadge: string;
  onOpenProfile: () => void;
  onSignOut: () => void;
}

export function UserAvatarMenu({
  userName,
  userEmail,
  roleBadge,
  onOpenProfile,
  onSignOut,
}: UserAvatarMenuProps) {
  const { t } = useI18n();
  const dismissGuard = usePointerDismissGuard();
  const [docsOpen, setDocsOpen] = useState(false);
  const [docsMounted, setDocsMounted] = useState(false);
  const [confirmSignOutOpen, setConfirmSignOutOpen] = useState(false);
  const initials = getInitials(userName);

  const openDocs = () => {
    setDocsMounted(true);
    setDocsOpen(true);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t('topbar.openAccountMenu')}
            {...dismissGuard.triggerProps}
            className="touch-target ml-2 size-8 rounded-full p-0 hover:bg-foreground/6"
          >
            <Avatar className="size-8 ring-1 ring-border">
              <AvatarFallback className="bg-[var(--selected-bg)] text-xs font-semibold text-[var(--selected-foreground)]">
                {initials}
              </AvatarFallback>
              <AvatarBadge className="bg-[var(--success)]" />
            </Avatar>
          </Button>
        </DropdownMenuTrigger>

        <DropdownMenuContent
          align="end"
          sideOffset={8}
          collisionPadding={8}
          {...dismissGuard.contentProps}
          className="w-60"
        >
          <div className="flex items-center gap-3 px-2.5 py-2.5">
            <Avatar className="size-10 shrink-0 ring-1 ring-border">
              <AvatarFallback className="bg-[var(--selected-bg)] text-sm font-semibold text-[var(--selected-foreground)]">
                {initials}
              </AvatarFallback>
              <AvatarBadge className="bg-[var(--success)]" />
            </Avatar>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-semibold text-foreground">
                  {userName}
                </span>
                <Badge variant="secondary" className="shrink-0 text-[11px] font-medium">
                  {roleBadge}
                </Badge>
              </div>
              <span className="truncate text-xs text-muted-foreground">
                {userEmail}
              </span>
            </div>
          </div>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuItem onSelect={onOpenProfile}>
              <IconUser aria-hidden="true" />
              <span>{t('account.profile')}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={openDocs}>
              <IconBook aria-hidden="true" />
              <span>{t('account.documentation')}</span>
            </DropdownMenuItem>
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setConfirmSignOutOpen(true)}
            >
              <IconLogout aria-hidden="true" />
              <span>{t('account.signOut')}</span>
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>

      {docsMounted ? (
        <Suspense fallback={null}>
          <LazyDocsDialog open={docsOpen} onOpenChange={setDocsOpen} />
        </Suspense>
      ) : null}

      <Dialog open={confirmSignOutOpen} onOpenChange={setConfirmSignOutOpen}>
        <DialogContent className="rounded-2xl sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('account.signOutTitle')}</DialogTitle>
            <DialogDescription>{t('account.signOutConfirm')}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setConfirmSignOutOpen(false)}
            >
              {t('common.cancel')}
            </Button>
            <Button
              type="button"
              variant="default"
              onClick={() => {
                setConfirmSignOutOpen(false);
                onSignOut();
              }}
            >
              {t('account.signOut')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
