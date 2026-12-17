import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, seedGroup, type Seeded, type TestCtx } from './helpers';

let ctx: TestCtx;
beforeAll(async () => {
  ctx = await createTestApp();
});
afterAll(() => ctx.cleanup());

interface ShareDto {
  memberId: string;
  amountPaise: number;
  paid: boolean;
  paidAt: string | null;
}

const base = { title: 'Dinner', date: '2026-01-10', notes: '' };
const equal = (s: Seeded, payer: string, who: string[], amountPaise = 2500_00) => ({
  ...base,
  amountPaise,
  payerId: s.members[payer],
  splitMode: 'EQUAL',
  participantIds: who.map((n) => s.members[n]),
});
const create = (s: Seeded, body: unknown) =>
  request(ctx.app)
    .post(`/api/groups/${s.groupId}/expenses`)
    .send(body as object);
const share = (shares: ShareDto[], s: Seeded, name: string) =>
  shares.find((x) => x.memberId === s.members[name])!;

describe('POST expenses', () => {
  it('creates the five person example with the payer share paid', async () => {
    const s = await seedGroup(ctx.app);
    const res = await create(s, equal(s, 'a', ['a', 'b', 'c', 'd', 'e']));
    expect(res.status).toBe(201);
    const { shares } = res.body.expense as { shares: ShareDto[] };
    expect(shares).toHaveLength(5);
    expect(shares.every((x) => x.amountPaise === 500_00)).toBe(true);
    expect(share(shares, s, 'a')).toMatchObject({ paid: true });
    expect(share(shares, s, 'b')).toMatchObject({ paid: false, paidAt: null });
    expect(res.body.expense.date).toBe('2026-01-10');
  });

  it('splits remainders to the first members by position', async () => {
    const s = await seedGroup(ctx.app);
    const res = await create(s, equal(s, 'a', ['c', 'a', 'b'], 1000));
    expect(res.body.expense.shares.map((x: ShareDto) => x.amountPaise)).toEqual([334, 333, 333]);
  });

  it('supports an advanced split and a payer who is not a participant', async () => {
    const s = await seedGroup(ctx.app);
    const res = await create(s, {
      ...base,
      amountPaise: 1000,
      payerId: s.members.a,
      splitMode: 'ADVANCED',
      shares: { [s.members.b!]: 300, [s.members.c!]: 700 },
    });
    expect(res.status).toBe(201);
    expect(res.body.expense.shares).toHaveLength(2);
    expect(res.body.expense.shares.every((x: ShareDto) => !x.paid)).toBe(true);
  });

  it('rejects an advanced split that does not add up', async () => {
    const s = await seedGroup(ctx.app);
    const res = await create(s, {
      ...base,
      amountPaise: 1000,
      payerId: s.members.a,
      splitMode: 'ADVANCED',
      shares: { [s.members.b!]: 300 },
    });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.fields.shares).toMatch(/SUM_MISMATCH/);
  });

  it('rejects an equal split when the total is smaller than the participant count', async () => {
    const s = await seedGroup(ctx.app);
    const res = await create(s, equal(s, 'a', ['a', 'b', 'c'], 2));
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/EQUAL_TOTAL_TOO_SMALL/);
    expect(res.body.error.fields.amountPaise).toBe('EQUAL_TOTAL_TOO_SMALL');
  });

  it('rejects invalid input', async () => {
    const s = await seedGroup(ctx.app);
    const bad = [
      { ...equal(s, 'a', ['a']), title: '' },
      { ...equal(s, 'a', ['a']), amountPaise: 10.5 },
      { ...equal(s, 'a', ['a']), amountPaise: 2_000_000_000 },
      { ...equal(s, 'a', ['a']), date: '2026-02-30' },
      { ...equal(s, 'a', []) },
    ];
    for (const body of bad) expect((await create(s, body)).status).toBe(400);
  });

  it('rejects payers and participants from another group', async () => {
    const s = await seedGroup(ctx.app);
    const other = await seedGroup(ctx.app, ['x', 'y']);
    const payer = await create(s, { ...equal(s, 'a', ['a']), payerId: other.members.x });
    expect(payer.status).toBe(400);
    expect(payer.body.error.fields.payerId).toBeDefined();
    const part = await create(s, { ...equal(s, 'a', ['a']), participantIds: [other.members.y] });
    expect(part.status).toBe(400);
    expect(part.body.error.fields.participantIds).toBeDefined();
  });

  it('returns 404 for an unknown group', async () => {
    const s = await seedGroup(ctx.app);
    const res = await request(ctx.app)
      .post('/api/groups/nope/expenses')
      .send(equal(s, 'a', ['a']));
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('GROUP_NOT_FOUND');
  });
});

describe('GET group with expenses', () => {
  it('orders expenses by date descending with shares', async () => {
    const s = await seedGroup(ctx.app, ['a', 'b']);
    await create(s, { ...equal(s, 'a', ['a', 'b'], 1000), title: 'old', date: '2026-01-01' });
    await create(s, { ...equal(s, 'a', ['a', 'b'], 1000), title: 'new', date: '2026-03-01' });
    const res = await request(ctx.app).get(`/api/groups/${s.groupId}`);
    expect(res.body.group.expenses.map((e: { title: string }) => e.title)).toEqual(['new', 'old']);
    expect(res.body.group.expenses[0].shares).toHaveLength(2);
  });
});

describe('PUT expenses (reconcile)', () => {
  const putUrl = (s: Seeded, id: string) => `/api/groups/${s.groupId}/expenses/${id}`;
  const markPaid = (s: Seeded, id: string, who: string) =>
    request(ctx.app)
      .put(`${putUrl(s, id)}/shares/${s.members[who]}/paid`)
      .send({ paid: true });

  it('keeps paid flags when only the title changes', async () => {
    const s = await seedGroup(ctx.app);
    const id = (await create(s, equal(s, 'a', ['a', 'b', 'c', 'd', 'e']))).body.expense.id;
    await markPaid(s, id, 'c');
    const res = await request(ctx.app)
      .put(putUrl(s, id))
      .send({ ...equal(s, 'a', ['a', 'b', 'c', 'd', 'e']), title: 'Renamed' });
    expect(res.status).toBe(200);
    expect(res.body.expense.title).toBe('Renamed');
    expect(share(res.body.expense.shares, s, 'c')).toMatchObject({ paid: true });
    expect(share(res.body.expense.shares, s, 'c').paidAt).not.toBeNull();
    expect(share(res.body.expense.shares, s, 'b').paid).toBe(false);
  });

  it('resets only shares whose amount changed (1000 -> 1001 among 3)', async () => {
    const s = await seedGroup(ctx.app, ['a', 'b', 'c']);
    const id = (await create(s, equal(s, 'a', ['a', 'b', 'c'], 1000))).body.expense.id;
    await markPaid(s, id, 'b'); // 333
    await markPaid(s, id, 'c'); // 333
    const res = await request(ctx.app)
      .put(putUrl(s, id))
      .send(equal(s, 'a', ['a', 'b', 'c'], 1001));
    const shares = res.body.expense.shares as ShareDto[];
    expect(shares.map((x) => x.amountPaise)).toEqual([334, 334, 333]);
    expect(share(shares, s, 'b')).toMatchObject({ paid: false, paidAt: null });
    expect(share(shares, s, 'c').paid).toBe(true);
    expect(share(shares, s, 'a').paid).toBe(true);
  });

  it('resets everything when the payer changes', async () => {
    const s = await seedGroup(ctx.app, ['a', 'b', 'c']);
    const id = (await create(s, equal(s, 'a', ['a', 'b', 'c'], 900))).body.expense.id;
    await markPaid(s, id, 'b');
    const res = await request(ctx.app)
      .put(putUrl(s, id))
      .send(equal(s, 'b', ['a', 'b', 'c'], 900));
    const shares = res.body.expense.shares as ShareDto[];
    expect(share(shares, s, 'b').paid).toBe(true);
    expect(share(shares, s, 'a').paid).toBe(false);
    expect(share(shares, s, 'c').paid).toBe(false);
  });

  it('drops removed participants and adds new ones unpaid', async () => {
    const s = await seedGroup(ctx.app, ['a', 'b', 'c', 'd']);
    const id = (await create(s, equal(s, 'a', ['a', 'b', 'c'], 900))).body.expense.id;
    const res = await request(ctx.app)
      .put(putUrl(s, id))
      .send(equal(s, 'a', ['a', 'c', 'd'], 900));
    const shares = res.body.expense.shares as ShareDto[];
    expect(shares.map((x) => x.memberId)).toEqual([s.members.a, s.members.c, s.members.d]);
    expect(share(shares, s, 'd').paid).toBe(false);
  });

  it('validates input and scopes by group', async () => {
    const s = await seedGroup(ctx.app, ['a', 'b']);
    const other = await seedGroup(ctx.app, ['a', 'b']);
    const id = (await create(s, equal(s, 'a', ['a', 'b'], 1000))).body.expense.id;
    expect(
      (
        await request(ctx.app)
          .put(putUrl(s, id))
          .send({ ...equal(s, 'a', ['a']), title: '' })
      ).status,
    ).toBe(400);
    const cross = await request(ctx.app)
      .put(putUrl(other, id))
      .send(equal(other, 'a', ['a', 'b'], 1000));
    expect(cross.status).toBe(404);
    expect(cross.body.error.code).toBe('EXPENSE_NOT_FOUND');
    expect(
      (
        await request(ctx.app)
          .put(putUrl(s, 'nope'))
          .send(equal(s, 'a', ['a']))
      ).status,
    ).toBe(404);
  });
});

describe('DELETE expenses', () => {
  it('deletes an expense and its shares', async () => {
    const s = await seedGroup(ctx.app, ['a', 'b']);
    const id = (await create(s, equal(s, 'a', ['a', 'b'], 1000))).body.expense.id;
    const url = `/api/groups/${s.groupId}/expenses/${id}`;
    expect((await request(ctx.app).delete(url)).status).toBe(204);
    expect((await request(ctx.app).delete(url)).status).toBe(404);
    expect(await ctx.prisma.share.count({ where: { expenseId: id } })).toBe(0);
  });

  it('is scoped by group', async () => {
    const s = await seedGroup(ctx.app, ['a', 'b']);
    const other = await seedGroup(ctx.app, ['a']);
    const id = (await create(s, equal(s, 'a', ['a', 'b'], 1000))).body.expense.id;
    const res = await request(ctx.app).delete(`/api/groups/${other.groupId}/expenses/${id}`);
    expect(res.status).toBe(404);
  });
});

describe('PUT paid', () => {
  it('marks a share paid, is idempotent, and can be undone', async () => {
    const s = await seedGroup(ctx.app);
    const id = (await create(s, equal(s, 'a', ['a', 'b', 'c', 'd', 'e']))).body.expense.id;
    const url = `/api/groups/${s.groupId}/expenses/${id}/shares/${s.members.c}/paid`;
    const first = await request(ctx.app).put(url).send({ paid: true });
    expect(first.status).toBe(200);
    const c1 = share(first.body.expense.shares, s, 'c');
    expect(c1.paid).toBe(true);
    expect(c1.paidAt).not.toBeNull();
    const second = await request(ctx.app).put(url).send({ paid: true });
    expect(share(second.body.expense.shares, s, 'c').paidAt).toBe(c1.paidAt);
    const undone = await request(ctx.app).put(url).send({ paid: false });
    expect(share(undone.body.expense.shares, s, 'c')).toMatchObject({ paid: false, paidAt: null });
    const again = await request(ctx.app).put(url).send({ paid: false });
    expect(again.status).toBe(200);
  });

  it('rejects the payer share', async () => {
    const s = await seedGroup(ctx.app);
    const id = (await create(s, equal(s, 'a', ['a', 'b']))).body.expense.id;
    const res = await request(ctx.app)
      .put(`/api/groups/${s.groupId}/expenses/${id}/shares/${s.members.a}/paid`)
      .send({ paid: false });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects a non boolean body, unknown members and non participants', async () => {
    const s = await seedGroup(ctx.app);
    const id = (await create(s, equal(s, 'a', ['a', 'b']))).body.expense.id;
    const base = `/api/groups/${s.groupId}/expenses/${id}/shares`;
    expect(
      (await request(ctx.app).put(`${base}/${s.members.b}/paid`).send({ paid: 'yes' })).status,
    ).toBe(400);
    const nope = await request(ctx.app).put(`${base}/zzz/paid`).send({ paid: true });
    expect(nope.status).toBe(404);
    expect(nope.body.error.code).toBe('MEMBER_NOT_FOUND');
    expect(
      (await request(ctx.app).put(`${base}/${s.members.c}/paid`).send({ paid: true })).status,
    ).toBe(404);
  });

  it('is scoped by group', async () => {
    const s = await seedGroup(ctx.app);
    const other = await seedGroup(ctx.app);
    const id = (await create(s, equal(s, 'a', ['a', 'b']))).body.expense.id;
    const res = await request(ctx.app)
      .put(`/api/groups/${other.groupId}/expenses/${id}/shares/${s.members.b}/paid`)
      .send({ paid: true });
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('EXPENSE_NOT_FOUND');
  });
});
