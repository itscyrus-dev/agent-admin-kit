import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AuthUserProfile } from '@shared/auth';
import { authApi } from '@/lib/adminApi';
import {
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  registerAuthFailureHandler,
  setAuthTokens,
} from '@/lib/http';
import { DEMO_MODE } from './demoMode';
import { AuthContext, type AuthContextValue, type LoginCredentials } from './context';

const LOCK_STORAGE_KEY = 'react-admin-lock-passcode';
const SIGNED_OUT_KEY = 'react-admin-signed-out';
const ACCOUNT_STORAGE_KEY = 'react-admin-account';

const DEFAULT_DEMO_USERNAME = 'super';
const DEFAULT_DEMO_PASSWORD = '123456';

function readSession(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSession(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

function removeSession(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function readLocal(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocal(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage errors
  }
}

function removeLocal(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function hasLoginUrlFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return params.get('auth') === 'login';
  } catch {
    return false;
  }
}

function clearLoginUrlFlag(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('auth')) {
      url.searchParams.delete('auth');
      window.history.replaceState(null, '', url.toString());
    }
  } catch {
    // Ignore history errors
  }
}

function readInitialSignedOut(): boolean {
  if (hasLoginUrlFlag()) return true;
  return readSession(SIGNED_OUT_KEY) === '1';
}

function toCasbinRoleList(roles: readonly string[]): string[] {
  return roles.map((role) => (role.startsWith('role:') ? role : `role:${role}`));
}

export interface AuthProviderProps {
  children: ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const initialSignedOutRef = useRef<boolean | null>(null);
  const [signedOut, setSignedOut] = useState<boolean>(() => {
    const value = readInitialSignedOut();
    return value;
  });
  const [user, setUser] = useState<AuthUserProfile | null>(null);
  const [casbinRoles, setCasbinRoles] = useState<string[]>([]);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(
    () => !readInitialSignedOut(),
  );
  const [lockPasscode, setLockPasscode] = useState<string | null>(() =>
    readSession(LOCK_STORAGE_KEY),
  );
  const [rememberedAccount, setRememberedAccount] = useState<string>(
    () => readLocal(ACCOUNT_STORAGE_KEY) || (DEMO_MODE ? DEFAULT_DEMO_USERNAME : ''),
  );
  const [authError, setAuthError] = useState<string | null>(null);

  const isBootstrappingRef = useRef<boolean>(false);

  useEffect(() => {
    return registerAuthFailureHandler(() => {
      if (isBootstrappingRef.current) return;
      clearAuthTokens();
      setUser(null);
      setCasbinRoles([]);
      setLockPasscode(null);
      setSignedOut(true);
      removeSession(LOCK_STORAGE_KEY);
      writeSession(SIGNED_OUT_KEY, '1');
    });
  }, []);

  useEffect(() => {
    if (initialSignedOutRef.current === null) {
      initialSignedOutRef.current = readInitialSignedOut();
    }
    if (initialSignedOutRef.current) {
      return;
    }

    let cancelled = false;
    isBootstrappingRef.current = true;

    async function bootstrapSession() {
      const existingToken = getAccessToken();
      if (existingToken) {
        try {
          const me = await authApi.me();
          if (cancelled) return;
          setUser(me.user);
          setCasbinRoles(me.casbinRoles);
          setSignedOut(false);
          setAuthError(null);
          return;
        } catch {
          clearAuthTokens();
        }
      }

      if (!DEMO_MODE || hasLoginUrlFlag() || readSession(SIGNED_OUT_KEY) === '1') {
        if (cancelled) return;
        setSignedOut(true);
        return;
      }

      try {
        const loginData = await authApi.login({
          username: DEFAULT_DEMO_USERNAME,
          password: DEFAULT_DEMO_PASSWORD,
        });
        if (cancelled) return;
        setAuthTokens({
          accessToken: loginData.accessToken,
          refreshToken: loginData.refreshToken,
        });
        const me = await authApi.me().catch(() => null);
        if (cancelled) return;
        setUser(me?.user ?? loginData.user);
        setCasbinRoles(me?.casbinRoles ?? toCasbinRoleList(loginData.user.roles));
        setSignedOut(false);
        setAuthError(null);
      } catch (error) {
        if (cancelled) return;
        clearAuthTokens();
        setUser(null);
        setCasbinRoles([]);
        setSignedOut(true);
        setAuthError(
          error instanceof Error
            ? error.message
            : 'Unable to authenticate with the backend API.',
        );
      }
    }

    void bootstrapSession().finally(() => {
      isBootstrappingRef.current = false;
      if (!cancelled) {
        setIsBootstrapping(false);
      }
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(
    async ({
      username,
      password,
      remember = true,
    }: LoginCredentials): Promise<AuthUserProfile> => {
      const trimmedUsername = username.trim();
      const loginData = await authApi.login({
        username: trimmedUsername,
        password,
      });

      setAuthTokens({
        accessToken: loginData.accessToken,
        refreshToken: loginData.refreshToken,
      });

      removeSession(SIGNED_OUT_KEY);
      removeSession(LOCK_STORAGE_KEY);
      clearLoginUrlFlag();

      if (remember) {
        writeLocal(ACCOUNT_STORAGE_KEY, trimmedUsername);
        setRememberedAccount(trimmedUsername);
      } else {
        removeLocal(ACCOUNT_STORAGE_KEY);
      }

      const me = await authApi.me().catch(() => null);
      const nextUser = me?.user ?? loginData.user;
      const nextCasbinRoles = me?.casbinRoles ?? toCasbinRoleList(nextUser.roles);

      setUser(nextUser);
      setCasbinRoles(nextCasbinRoles);
      setLockPasscode(null);
      setSignedOut(false);
      setAuthError(null);
      setIsBootstrapping(false);

      return nextUser;
    },
    [],
  );

  const switchAccount = useCallback(
    (username: string, password = DEFAULT_DEMO_PASSWORD) => {
      return login({ username, password, remember: true });
    },
    [login],
  );

  const logout = useCallback(async () => {
    const refreshToken = getRefreshToken();
    try {
      await authApi.logout(refreshToken);
    } catch {
      // Logout proceeds locally even if the network request fails
    } finally {
      clearAuthTokens();
      removeSession(LOCK_STORAGE_KEY);
      writeSession(SIGNED_OUT_KEY, '1');
      setLockPasscode(null);
      setUser(null);
      setCasbinRoles([]);
      setSignedOut(true);
      setAuthError(null);
    }
  }, []);

  const refreshProfile = useCallback(async (): Promise<AuthUserProfile | null> => {
    if (!getAccessToken()) {
      return null;
    }
    const me = await authApi.me();
    setUser(me.user);
    setCasbinRoles(me.casbinRoles);
    return me.user;
  }, []);

  const lock = useCallback((passcode: string) => {
    setLockPasscode(passcode);
    writeSession(LOCK_STORAGE_KEY, passcode);
  }, []);

  const unlock = useCallback(() => {
    setLockPasscode(null);
    removeSession(LOCK_STORAGE_KEY);
  }, []);

  const isAuthenticated = user !== null && !signedOut;
  const isBlocked = lockPasscode !== null || signedOut;

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      casbinRoles,
      isAuthenticated,
      isBootstrapping,
      signedOut,
      lockPasscode,
      rememberedAccount,
      isBlocked,
      authError,
      login,
      switchAccount,
      logout,
      refreshProfile,
      lock,
      unlock,
    }),
    [
      user,
      casbinRoles,
      isAuthenticated,
      isBootstrapping,
      signedOut,
      lockPasscode,
      rememberedAccount,
      isBlocked,
      authError,
      login,
      switchAccount,
      logout,
      refreshProfile,
      lock,
      unlock,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
