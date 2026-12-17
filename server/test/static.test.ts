import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestCtx } from './helpers';

describe('serving the built client', () => {
  let ctx: TestCtx;
  let dir: string;

  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'splitzeo-dist-'));
    writeFileSync(join(dir, 'index.html'), '<!doctype html><title>Splitzeo</title>');
    writeFileSync(join(dir, 'app.js'), 'console.log(1);');
    ctx = await createTestApp({ staticDir: dir });
  });
  afterAll(async () => {
    await ctx.cleanup();
    rmSync(dir, { recursive: true, force: true });
  });

  it('serves static files', async () => {
    const res = await request(ctx.app).get('/app.js');
    expect(res.status).toBe(200);
    expect(res.text).toContain('console.log');
  });

  it('falls back to index.html for app routes', async () => {
    const res = await request(ctx.app).get('/g/abc123/expenses/new');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/html/);
    expect(res.text).toContain('Splitzeo');
  });

  it('keeps unknown API routes as JSON 404', async () => {
    const res = await request(ctx.app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('still serves the API', async () => {
    const res = await request(ctx.app).post('/api/groups').send({ name: 'Trip', members: ['a'] });
    expect(res.status).toBe(201);
  });
});
