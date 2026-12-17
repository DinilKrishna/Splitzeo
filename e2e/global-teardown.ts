import { PrismaClient } from '@prisma/client';
import { loadTestEnv, unpooledTestUrl, withSchema } from '../server/test/testDb';

/** Drops this run's Postgres schema on the Neon test branch. */
export default async function globalTeardown(): Promise<void> {
  const schema = process.env.E2E_SCHEMA;
  if (!schema) return;
  void loadTestEnv();
  const prisma = new PrismaClient({ datasourceUrl: withSchema(unpooledTestUrl(), schema) });
  try {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  } finally {
    await prisma.$disconnect();
  }
}
