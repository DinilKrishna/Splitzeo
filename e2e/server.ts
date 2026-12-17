import { createApp } from '../server/src/app';
import { createPrisma } from '../server/src/db';

// E2E-only entry point: same app as the dev server, but without rate limiting so that
// many independent groups can be created in one run.
const port = Number(process.env.PORT ?? 4000);
const prisma = await createPrisma();
const app = createApp({ prisma, clientOrigin: 'http://localhost:5173', rateLimit: false });
const server = app.listen(port, () => console.log(`e2e server on http://localhost:${port}`));

const shutdown = () => {
  server.close(() => {
    void prisma.$disconnect().finally(() => process.exit(0));
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
