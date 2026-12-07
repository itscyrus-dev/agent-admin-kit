import type { AuthUserProfile } from '@shared/auth';
import type { AuditedOperation } from '@server/middleware/audit';

export interface AppEnv {
  Variables: {
    requestId: string;
    authUser: AuthUserProfile;
    userSub: string;
    sessionId?: string;
    auditOperation?: AuditedOperation;
  };
}
