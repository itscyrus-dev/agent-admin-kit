import { randomUUID } from 'node:crypto';
import type {
  AuthMeResponseData,
  AuthUserProfile,
  LoginRequest,
  LoginResponseData,
  RefreshResponseData,
} from '@shared/auth';
import { isProduction } from '@server/config';
import { getCasbinRolesForUser, resolveUserPermissions } from '@server/lib/casbin';
import {
  ACCESS_TOKEN_TTL_SEC,
  isJwtExpiredError,
  REFRESH_TOKEN_TTL_SEC,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '@server/lib/jwt';
import { verifyPassword } from '@server/lib/password';
import { repository } from '@server/store/repository';
import { ServiceError } from './error';

export const authService = {
  async login({ username, password }: LoginRequest): Promise<LoginResponseData> {
    const user = repository.findUserByLogin(username);
    const passwordMatches = await verifyPassword(password, user?.passwordHash);
    if (!user || !passwordMatches || (isProduction() && password === '123456')) {
      throw new ServiceError('UNAUTHORIZED', 'Invalid username or password');
    }
    if (user.status !== 'active') {
      throw new ServiceError('FORBIDDEN', 'This account has been disabled');
    }

    repository.touchUserLogin(user.id);
    const permissions = await resolveUserPermissions(`user:${user.id}`);
    const profile = repository.toAuthUserProfile(user, permissions);
    const sessionId = randomUUID();
    await repository.createSession({
      id: sessionId,
      userId: user.id,
      expiresAt: Date.now() + REFRESH_TOKEN_TTL_SEC * 1000,
    });
    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken(user.id, sessionId, user.username, profile.roles),
      signRefreshToken(user.id, sessionId),
    ]);

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: ACCESS_TOKEN_TTL_SEC,
      user: profile,
    };
  },

  async refresh(refreshToken: string): Promise<RefreshResponseData> {
    let payload;
    try {
      payload = await verifyRefreshToken(refreshToken);
    } catch (error) {
      if (isJwtExpiredError(error)) {
        throw new ServiceError('TOKEN_EXPIRED', 'Refresh token has expired');
      }
      throw new ServiceError('UNAUTHORIZED', 'Invalid refresh token');
    }

    if (!(await repository.hasSession(payload.sid, payload.sub))) {
      throw new ServiceError('UNAUTHORIZED', 'Refresh token has been revoked');
    }

    const user = repository.getUserRecordById(payload.sub);
    if (!user || user.status !== 'active') {
      throw new ServiceError('UNAUTHORIZED', 'User account is unavailable');
    }

    const permissions = await resolveUserPermissions(`user:${user.id}`);
    const profile = repository.toAuthUserProfile(user, permissions);
    const accessToken = await signAccessToken(
      user.id,
      payload.sid,
      user.username,
      profile.roles,
    );
    return { accessToken, tokenType: 'Bearer', expiresIn: ACCESS_TOKEN_TTL_SEC };
  },

  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    const payload = await verifyRefreshToken(refreshToken).catch(() => undefined);
    if (payload) await repository.revokeSession(payload.sid, payload.sub);
  },

  async me(user: AuthUserProfile, userSub: string): Promise<AuthMeResponseData> {
    return { user, casbinRoles: await getCasbinRolesForUser(userSub) };
  },
};
