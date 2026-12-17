import { execSync } from 'node:child_process';
import { join } from 'node:path';
import type { PrismaClient } from '@prisma/client';
import request from 'supertest';
import type { Express } from 'express';
import { createApp, type AppOptions } from '../src/app';
import { createPrisma } from '../src/db';
import { loadTestEnv, newSchemaName, unpooledTestUrl, withSchema } from './testDb';

export interface TestCtx {
  app: Express;
  prisma: PrismaClient;
  cleanup: () => Promise<void>;
}

/** Spins up an app on its own Postgres schema (Neon test branch) with migrations applied. */
export async function createTestApp(options: Partial<AppOptions> = {}): Promise<TestCtx> {
  const schema = newSchemaName();
  const url = withSchema(loadTestEnv(), schema);
  const direct = withSchema(unpooledTestUrl(), schema);
  execSync('npx prisma migrate deploy', {
    cwd: join(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: direct },
    stdio: 'pipe',
  });
  const prisma = createPrisma(url);
  const app = createApp({ prisma, rateLimit: false, ...options });
  return {
    app,
    prisma,
    cleanup: async () => {
      await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      await prisma.$disconnect();
    },
  };
}

export interface Seeded {
  groupId: string;
  members: Record<string, string>;
}

export async function seedGroup(app: Express, names = ['a', 'b', 'c', 'd', 'e']): Promise<Seeded> {
  const res = await request(app).post('/api/groups').send({ name: 'Trip', members: names });
  const members: Record<string, string> = {};
  for (const m of res.body.group.members as { id: string; name: string }[]) members[m.name] = m.id;
  return { groupId: res.body.group.id as string, members };
}
