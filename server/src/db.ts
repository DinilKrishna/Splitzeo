import { PrismaClient } from '@prisma/client';

/** Creates a Prisma client. The URL comes from DATABASE_URL unless one is passed (tests). */
export function createPrisma(url?: string): PrismaClient {
  return url ? new PrismaClient({ datasourceUrl: url }) : new PrismaClient();
}
