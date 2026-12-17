import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, seedGroup, type TestCtx } from './helpers';

let ctx: TestCtx;
beforeAll(async () => {
  ctx = await createTestApp();
});
afterAll(() => ctx.cleanup());

describe('POST /api/groups', () => {
  it('creates a group with ordered members and a 21 char id', async () => {
    const res = await request(ctx.app)
      .post('/api/groups')
      .send({ name: ' Goa ', members: ['Asha', 'Ben'] });
    expect(res.status).toBe(201);
    expect(res.body.group.id).toMatch(/^[A-Za-z0-9_-]{21}$/);
    expect(res.body.group.name).toBe('Goa');
    expect(
      res.body.group.members.map((m: { name: string; position: number }) => [m.name, m.position]),
    ).toEqual([
      ['Asha', 0],
      ['Ben', 1],
    ]);
    expect(res.body.group.expenses).toEqual([]);
  });

  it('sets the Referrer-Policy header', async () => {
    const res = await request(ctx.app)
      .post('/api/groups')
      .send({ name: 'X', members: ['a'] });
    expect(res.headers['referrer-policy']).toBe('no-referrer');
  });

  it.each([
    [{ name: '', members: ['a'] }],
    [{ name: 'X', members: [] }],
    [{ name: 'X', members: ['a', 'A'] }],
    [{ members: ['a'] }],
  ])('rejects invalid body %j', async (body) => {
    const res = await request(ctx.app).post('/api/groups').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields).toBeDefined();
  });

  it('rejects malformed JSON with 400', async () => {
    const res = await request(ctx.app)
      .post('/api/groups')
      .set('Content-Type', 'application/json')
      .send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects bodies over 100kb', async () => {
    const res = await request(ctx.app)
      .post('/api/groups')
      .send({ name: 'X', members: ['a'], pad: 'x'.repeat(110_000) });
    expect(res.status).toBe(413);
  });
});

describe('GET/PATCH /api/groups/:id', () => {
  it('returns the group', async () => {
    const { groupId } = await seedGroup(ctx.app, ['a', 'b']);
    const res = await request(ctx.app).get(`/api/groups/${groupId}`);
    expect(res.status).toBe(200);
    expect(res.body.group.id).toBe(groupId);
  });

  it('treats unknown and malformed ids the same', async () => {
    for (const id of ['nope', 'x'.repeat(21), '%20', 'a'.repeat(500)]) {
      const res = await request(ctx.app).get(`/api/groups/${id}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('GROUP_NOT_FOUND');
    }
  });

  it('renames a group and validates the name', async () => {
    const { groupId } = await seedGroup(ctx.app, ['a']);
    const ok = await request(ctx.app).patch(`/api/groups/${groupId}`).send({ name: 'New' });
    expect(ok.status).toBe(200);
    expect(ok.body.group.name).toBe('New');
    const bad = await request(ctx.app).patch(`/api/groups/${groupId}`).send({ name: '' });
    expect(bad.status).toBe(400);
    const missing = await request(ctx.app).patch('/api/groups/nope').send({ name: 'x' });
    expect(missing.status).toBe(404);
  });

  it('returns a JSON 404 for unknown API routes', async () => {
    const res = await request(ctx.app).get('/api/nothing');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('rate limiting', () => {
  it('limits group creation per IP', async () => {
    const limited = await createTestApp({ rateLimit: { general: 100, groupCreates: 2 } });
    try {
      const body = { name: 'X', members: ['a'] };
      expect((await request(limited.app).post('/api/groups').send(body)).status).toBe(201);
      expect((await request(limited.app).post('/api/groups').send(body)).status).toBe(201);
      const res = await request(limited.app).post('/api/groups').send(body);
      expect(res.status).toBe(429);
      expect(res.body.error.code).toBe('RATE_LIMITED');
    } finally {
      await limited.cleanup();
    }
  });

  it('applies the general limit', async () => {
    const limited = await createTestApp({ rateLimit: { general: 2, groupCreates: 20 } });
    try {
      await request(limited.app).get('/api/groups/a');
      await request(limited.app).get('/api/groups/a');
      expect((await request(limited.app).get('/api/groups/a')).status).toBe(429);
    } finally {
      await limited.cleanup();
    }
  });
});
