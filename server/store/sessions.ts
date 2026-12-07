import type { AuthSession, StoreRequestAccess } from './types';

export function createSessionsStore(store: StoreRequestAccess) {
  return {
    async createSession(session: AuthSession): Promise<void> {
      const { client } = store;
      const now = Date.now();
      if (client) {
        await client.query('DELETE FROM auth_sessions WHERE expires_at <= $1', [now]);
        await client.query(
          'INSERT INTO auth_sessions (id, user_id, expires_at) VALUES ($1, $2, $3)',
          [session.id, session.userId, session.expiresAt],
        );
        return;
      }
      store.data.sessions = (store.data.sessions ?? []).filter(
        (existing) => existing.expiresAt > now,
      );
      store.data.sessions.push(session);
      store.markChanged();
    },

    async hasSession(id: string, userId: string): Promise<boolean> {
      const { client } = store;
      const now = Date.now();
      if (client) {
        const result = await client.query(
          'SELECT 1 FROM auth_sessions WHERE id = $1 AND user_id = $2 AND expires_at > $3',
          [id, userId, now],
        );
        return result.rowCount === 1;
      }
      return (
        store.data.sessions?.some(
          (session) =>
            session.id === id && session.userId === userId && session.expiresAt > now,
        ) ?? false
      );
    },

    async revokeSession(id: string, userId: string): Promise<void> {
      const { client } = store;
      if (client) {
        await client.query('DELETE FROM auth_sessions WHERE id = $1 AND user_id = $2', [
          id,
          userId,
        ]);
        return;
      }
      if (
        !store.data.sessions?.some(
          (session) => session.id === id && session.userId === userId,
        )
      )
        return;
      store.data.sessions = store.data.sessions.filter(
        (session) => session.id !== id || session.userId !== userId,
      );
      store.markChanged();
    },

    async revokeUserSessions(userId: string): Promise<void> {
      const { client } = store;
      if (client) {
        await client.query('DELETE FROM auth_sessions WHERE user_id = $1', [userId]);
        return;
      }
      if (!store.data.sessions?.some((session) => session.userId === userId)) return;
      store.data.sessions = store.data.sessions.filter(
        (session) => session.userId !== userId,
      );
      store.markChanged();
    },

    async revokeOtherUserSessions(
      userId: string,
      keepSessionId?: string,
    ): Promise<void> {
      if (!keepSessionId) {
        await this.revokeUserSessions(userId);
        return;
      }
      const { client } = store;
      if (client) {
        await client.query(
          'DELETE FROM auth_sessions WHERE user_id = $1 AND id <> $2',
          [userId, keepSessionId],
        );
        return;
      }
      if (
        !store.data.sessions?.some(
          (session) => session.userId === userId && session.id !== keepSessionId,
        )
      )
        return;
      store.data.sessions = store.data.sessions.filter(
        (session) => session.userId !== userId || session.id === keepSessionId,
      );
      store.markChanged();
    },
  };
}
