import os from 'node:os';
import path from 'node:path';
import { defineConfig, devices } from '@playwright/test';

const dbFile = path.join(os.tmpdir(), 'splitzeo-e2e.db');
const dbUrl = `file:${dbFile}`;

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.ts',
  fullyParallel: true,
  retries: 0,
  outputDir: 'test-results',
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: { baseURL: 'http://localhost:5173', trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      // Fresh temporary SQLite database, migrated on every run; never touches dev.db.
      command: `rm -f "${dbFile}" "${dbFile}-wal" "${dbFile}-shm" && npx prisma migrate deploy --schema server/prisma/schema.prisma && npx tsx e2e/server.ts`,
      cwd: '..',
      env: { DATABASE_URL: dbUrl, PORT: '4000' },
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
