import { randomUUID } from 'node:crypto';
import type {
  AuthMeResponseData,
  AuthUserProfile,
  ChangePasswordInput,
  ChangePasswordResponseData,
  LoginRequest,
  LoginResponseData,
  RefreshResponseData,
  UpdateProfileInput,
  UpdateProfileResponseData,
} from '@shared/auth';
import { isProduction } from '@server/config';
import { getCasbinRolesForUser, resolveUserPermissions } from '@server/lib/casbin';
import {
  ACCESS_TOKEN_TTL_SEC,
  isJwtExpiredError,
  REFRESH_TOKEN_TTL_SEC,
  REMEMBER_ME_REFRESH_TOKEN_TTL_SEC,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '@server/lib/jwt';
import { verifyPassword } from '@server/lib/password';
import { repository } from '@server/store/repository';
import { ServiceError } from './error';

export const authService = {
  async login({
    username,
    password,
    rememberMe,
  }: LoginRequest): Promise<LoginResponseData> {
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
    const refreshTtlSec = rememberMe
      ? REMEMBER_ME_REFRESH_TOKEN_TTL_SEC
      : REFRESH_TOKEN_TTL_SEC;
    await repository.createSession({
      id: sessionId,
      userId: user.id,
      expiresAt: Date.now() + refreshTtlSec * 1000,
    });
    const [accessToken, refreshToken] = await Promise.all([
      signAccessToken(user.id, sessionId, user.username, profile.roles),
      signRefreshToken(user.id, sessionId, refreshTtlSec),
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

  async updateProfile(
    userId: string,
    input: UpdateProfileInput,
  ): Promise<UpdateProfileResponseData> {
    const existing = repository.getUserRecordById(userId);
    if (!existing) {
      throw new ServiceError('NOT_FOUND', 'User not found');
    }
    if (repository.hasEmail(input.email, userId)) {
      throw new ServiceError('CONFLICT', `Email "${input.email}" is already in use`);
    }

    const updated = repository.updateUserProfile(userId, input);
    if (!updated) {
      throw new ServiceError('NOT_FOUND', 'User not found');
    }

    const permissions = await resolveUserPermissions(`user:${updated.id}`);
    return { user: repository.toAuthUserProfile(updated, permissions) };
  },

  async changePassword(
    userId: string,
    input: ChangePasswordInput,
    currentSessionId?: string,
  ): Promise<ChangePasswordResponseData> {
    const user = repository.getUserRecordById(userId);
    if (!user) {
      throw new ServiceError('NOT_FOUND', 'User not found');
    }

    const currentMatches = await verifyPassword(
      input.currentPassword,
      user.passwordHash,
    );
    if (!currentMatches) {
      throw new ServiceError('BAD_REQUEST', 'Current password is incorrect');
    }

    const updated = await repository.updateUserPassword(userId, input.newPassword);
    if (!updated) {
      throw new ServiceError('NOT_FOUND', 'User not found');
    }

    await repository.revokeOtherUserSessions(userId, currentSessionId);
    return { updated: true };
  },
};
