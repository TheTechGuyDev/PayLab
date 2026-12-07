import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/** Load a local .env file (development only). Real deployments use platform secrets. */
function loadDotEnv() {
  const file = join(process.cwd(), '.env');
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}
loadDotEnv();

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required environment variable ${name}`);
  return v;
}

export const config = {
  get port() {
    return Number(process.env.PORT ?? 8080);
  },
  get databaseUrl() {
    // sslmode=require means "verify the certificate" in today's pg driver; say so explicitly
    // so the driver stops warning about its upcoming change. Neon's certificates verify fine.
    return required('DATABASE_URL').replace(/([?&]sslmode=)(require|prefer|verify-ca)\b/, '$1verify-full');
  },
  get jwtSecret() {
    const s = required('JWT_SECRET');
    if (s.length < 32) throw new Error('JWT_SECRET must be at least 32 characters');
    return s;
  },
  get encryptionKey(): Buffer {
    const key = Buffer.from(required('ENCRYPTION_KEY'), 'base64');
    if (key.length !== 32) throw new Error('ENCRYPTION_KEY must be 32 bytes, base64 encoded');
    return key;
  },
  get corsOrigins(): string[] {
    return (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  },
  /** PayLab is simulation-only until CBN authorisation. Live mode stays off. */
  liveModeEnabled: false,
};
