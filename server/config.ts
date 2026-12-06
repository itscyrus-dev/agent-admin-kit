import { randomBytes } from 'node:crypto';

const developmentSecret = randomBytes(32).toString('hex');

export function isProduction(): boolean {
  return !['development', 'test'].includes(process.env.NODE_ENV ?? '');
}

export function isDemoMode(): boolean {
  return !isProduction() && process.env.DEMO_MODE === '1';
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (isProduction()) {
    if (
      !secret ||
      secret.length < 32 ||
      /change[-_ ]?(in[-_ ]?production|me)|react-admin|example/i.test(secret)
    ) {
      throw new Error(
        'Set JWT_SECRET to a unique random secret of at least 32 characters.',
      );
    }
    return secret;
  }
  // A configured key keeps local sessions valid across restarts and instances.
  return secret || developmentSecret;
}

export function validateServerConfig(): void {
  getJwtSecret();
  if (!isProduction()) return;
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    throw new Error('DATABASE_URL is required in production.');
  }
  const database = URL.parse(connectionString);
  if (!database || !['postgresql:', 'postgres:'].includes(database.protocol)) {
    throw new Error('DATABASE_URL must be a PostgreSQL connection URL.');
  }
  const password =
    database.searchParams.get('password') ?? decodeURIComponent(database.password);
  if (password.toLowerCase() === 'postgres') {
    throw new Error('Replace the default PostgreSQL password for production.');
  }
  if (process.env.DEMO_MODE === '1') {
    throw new Error('DEMO_MODE must be disabled in production.');
  }
}
