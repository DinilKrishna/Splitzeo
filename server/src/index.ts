import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app';
import { createPrisma } from './db';

const port = Number(process.env.PORT ?? 4000);
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set (see server/.env.example)');

// In production the API also serves the built client (client/dist) on the same origin.
const clientDist = fileURLToPath(new URL('../../client/dist', import.meta.url));
const staticDir = existsSync(clientDist) ? clientDist : undefined;

const prisma = createPrisma();
const app = createApp({
  prisma,
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  accessLog: true,
  staticDir,
});

const server = app.listen(port, () => {
  console.log(`Splitzeo listening on http://localhost:${port}${staticDir ? ' (serving client)' : ''}`);
});

const shutdown = () => {
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
