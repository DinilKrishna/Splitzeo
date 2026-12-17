import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, seedGroup, type TestCtx } from './helpers';

let ctx: TestCtx;
beforeAll(async () => {
  ctx = await createTestApp();
});
afterAll(() => ctx.cleanup());

const expenseBody = (payerId: string, ids: string[]) => ({
  title: 'Dinner',
  amountPaise: 1000,
  payerId,
  date: '2026-01-10',
  notes: '',
  splitMode: 'EQUAL',
  participantIds: ids,
});

describe('members', () => {
  it('adds a member at the next position', async () => {
    const { groupId } = await seedGroup(ctx.app, ['a', 'b']);
    const res = await request(ctx.app)
      .post(`/api/groups/${groupId}/members`)
      .send({ name: 'Cleo' });
    expect(res.status).toBe(201);
    expect(res.body.member).toMatchObject({ name: 'Cleo', position: 2 });
  });

  it('rejects duplicate names case-insensitively', async () => {
    const { groupId } = await seedGroup(ctx.app, ['Asha']);
    const res = await request(ctx.app)
      .post(`/api/groups/${groupId}/members`)
      .send({ name: 'asha' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('MEMBER_NAME_TAKEN');
  });

  it('validates the name and the group', async () => {
    const { groupId } = await seedGroup(ctx.app, ['a']);
    expect(
      (await request(ctx.app).post(`/api/groups/${groupId}/members`).send({ name: ' ' })).status,
    ).toBe(400);
    const res = await request(ctx.app).post('/api/groups/nope/members').send({ name: 'x' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('GROUP_NOT_FOUND');
  });

  it('renames a member, allows case-only change of own name, rejects clashes', async () => {
    const { groupId, members } = await seedGroup(ctx.app, ['a', 'b']);
    const url = `/api/groups/${groupId}/members/${members.a}`;
    const ok = await request(ctx.app).patch(url).send({ name: 'A' });
    expect(ok.status).toBe(200);
    expect(ok.body.member.name).toBe('A');
    const clash = await request(ctx.app).patch(url).send({ name: 'B' });
    expect(clash.status).toBe(409);
    expect(clash.body.error.code).toBe('MEMBER_NAME_TAKEN');
    expect((await request(ctx.app).patch(url).send({ name: '' })).status).toBe(400);
  });

  it('returns 404 for unknown members', async () => {
    const { groupId } = await seedGroup(ctx.app, ['a']);
    const res = await request(ctx.app)
      .patch(`/api/groups/${groupId}/members/zzz`)
      .send({ name: 'x' });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('MEMBER_NOT_FOUND');
    expect((await request(ctx.app).delete(`/api/groups/${groupId}/members/zzz`)).status).toBe(404);
  });

  it("does not expose another group's members", async () => {
    const one = await seedGroup(ctx.app, ['a']);
    const two = await seedGroup(ctx.app, ['b']);
    const url = `/api/groups/${one.groupId}/members/${two.members.b}`;
    expect((await request(ctx.app).patch(url).send({ name: 'x' })).status).toBe(404);
    expect((await request(ctx.app).delete(url)).status).toBe(404);
  });

  it('deletes an unused member', async () => {
    const { groupId, members } = await seedGroup(ctx.app, ['a', 'b']);
    const res = await request(ctx.app).delete(`/api/groups/${groupId}/members/${members.b}`);
    expect(res.status).toBe(204);
    const group = await request(ctx.app).get(`/api/groups/${groupId}`);
    expect(group.body.group.members).toHaveLength(1);
  });

  it('refuses to delete a payer or a share member', async () => {
    const { groupId, members } = await seedGroup(ctx.app, ['a', 'b', 'c']);
    await request(ctx.app)
      .post(`/api/groups/${groupId}/expenses`)
      .send(expenseBody(members.a!, [members.b!]));
    for (const who of ['a', 'b']) {
      const res = await request(ctx.app).delete(`/api/groups/${groupId}/members/${members[who]}`);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('MEMBER_IN_USE');
    }
    expect(
      (await request(ctx.app).delete(`/api/groups/${groupId}/members/${members.c}`)).status,
    ).toBe(204);
  });
});
