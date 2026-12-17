import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Test database helpers. Tests never use DATABASE_URL (production). They use the
 * Neon "test" branch from .env.test and give every run its own Postgres schema,
 * which is dropped afterwards.
 */
export function loadTestEnv(): string {
  const file = fileURLToPath(new URL('../../.env.test', import.meta.url));
  if (!process.env.TEST_DATABASE_URL && existsSync(file)) process.loadEnvFile(file);
  const base = process.env.TEST_DATABASE_URL;
  const unpooled = process.env.TEST_DATABASE_URL_UNPOOLED;
  if (!base || !unpooled) throw new Error('TEST_DATABASE_URL / TEST_DATABASE_URL_UNPOOLED are not set (see .env.test)');
  return base;
}

export function unpooledTestUrl(): string {
  loadTestEnv();
  return process.env.TEST_DATABASE_URL_UNPOOLED as string;
}

/** Adds a unique ?schema= to a connection string. */
export function withSchema(url: string, schema: string): string {
  const u = new URL(url);
  u.searchParams.set('schema', schema);
  return u.toString();
}

export function newSchemaName(): string {
  return `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}
