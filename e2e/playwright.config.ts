import { defineConfig, devices } from '@playwright/test';
import { loadTestEnv, newSchemaName, unpooledTestUrl, withSchema } from '../server/test/testDb';

// One fresh Postgres schema per run on the Neon "test" branch (see .env.test).
// Never uses DATABASE_URL (production). The schema is dropped in global-teardown.
const schema = newSchemaName();
const dbUrl = withSchema(loadTestEnv(), schema);
const directUrl = withSchema(unpooledTestUrl(), schema);
process.env.E2E_SCHEMA = schema;

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  fullyParallel: true,
  retries: 0,
  outputDir: 'test-results',
  globalTeardown: './global-teardown.ts',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: { baseURL: 'http://localhost:5173', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command:
        'npx prisma migrate deploy --schema server/prisma/schema.prisma && npx tsx e2e/server.ts',
      cwd: '..',
      env: { DATABASE_URL: dbUrl, DATABASE_URL_UNPOOLED: directUrl, PORT: '4000' },
      port: 4000,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: 'npm run dev -w client',
      cwd: '..',
      port: 5173,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
