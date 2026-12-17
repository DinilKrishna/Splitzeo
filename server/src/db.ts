import { PrismaClient } from '@prisma/client';

/** Creates a client and switches SQLite to WAL with a busy timeout. */
export async function createPrisma(url?: string): Promise<PrismaClient> {
  const prisma = url ? new PrismaClient({ datasourceUrl: url }) : new PrismaClient();
  await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL');
  await prisma.$queryRawUnsafe('PRAGMA busy_timeout = 5000');
  return prisma;
}
