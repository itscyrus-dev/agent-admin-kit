import { createContext } from 'react';
import type { AuthUserProfile } from '@shared/auth';

export interface LoginCredentials {
  username: string;
  password: string;
  remember?: boolean;
}

export interface AuthContextValue {
  user: AuthUserProfile | null;
  casbinRoles: string[];
  isAuthenticated: boolean;
  isBootstrapping: boolean;
  signedOut: boolean;
  lockPasscode: string | null;
  rememberedAccount: string;
  isBlocked: boolean;
  authError: string | null;
  login: (credentials: LoginCredentials) => Promise<AuthUserProfile>;
  switchAccount: (username: string, password?: string) => Promise<AuthUserProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<AuthUserProfile | null>;
  setUserProfile: (profile: AuthUserProfile) => void;
  lock: (passcode: string) => void;
  unlock: () => void;
}

export const AuthContext = createContext<AuthContextValue | null>(null);
