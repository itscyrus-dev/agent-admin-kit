import type { ReactNode } from 'react';
import type { PermissionCode } from '@shared/auth';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useAccess } from './useAccess';

export interface AccessControlProps {
  code?: PermissionCode | string;
  codes?: readonly (PermissionCode | string)[];
  roles?: readonly string[];
  match?: 'any' | 'all';
  mode?: 'hide' | 'disable';
  disabledReason?: string;
  fallback?: ReactNode;
  children: ReactNode;
}

function buildDefaultDisabledReason(
  code: PermissionCode | string | undefined,
  codes: readonly (PermissionCode | string)[] | undefined,
  roles: readonly string[] | undefined,
): string {
  const requiredCodes = [
    ...(code ? [code] : []),
    ...(codes ? codes.filter(Boolean) : []),
  ];
  if (requiredCodes.length > 0) {
    return `Missing permission: ${requiredCodes.join(', ')}`;
  }
  if (roles && roles.length > 0) {
    return `Required role: ${roles.join(', ')}`;
  }
  return 'Insufficient permissions';
}

export function AccessControl({
  code,
  codes,
  roles,
  match = 'any',
  mode = 'hide',
  disabledReason,
  fallback = null,
  children,
}: AccessControlProps) {
  const { canAccess } = useAccess();
  const allowed = canAccess({ code, codes, roles, match });

  if (allowed) {
    return <>{children}</>;
  }

  if (mode === 'hide') {
    return <>{fallback}</>;
  }

  const reason = disabledReason ?? buildDefaultDisabledReason(code, codes, roles);

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          aria-disabled="true"
          className="inline-flex cursor-not-allowed items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span
            inert
            className="pointer-events-none inline-flex items-center opacity-45 select-none"
          >
            {children}
          </span>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={6}>
        {reason}
      </TooltipContent>
    </Tooltip>
  );
}
