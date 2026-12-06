import type { AuthUserProfile } from '@shared/auth';

export interface AppEnv {
  Variables: {
    requestId: string;
    authUser: AuthUserProfile;
    userSub: string;
  };
}
