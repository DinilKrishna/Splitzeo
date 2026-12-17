import { createApp } from './app';
import { createPrisma } from './db';

process.env.DATABASE_URL ??= 'file:./dev.db';
const port = Number(process.env.PORT ?? 4000);

const prisma = await createPrisma();
const app = createApp({
  prisma,
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  accessLog: true,
});

const server = app.listen(port, () => {
  console.log(`Splitzeo server listening on http://localhost:${port}`);
});

const shutdown = () => {
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
