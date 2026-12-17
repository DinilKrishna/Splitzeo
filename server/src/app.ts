import { Prisma, type PrismaClient } from '@prisma/client';
import {
  buildShares,
  createGroupInput,
  expenseInput,
  groupNameInput,
  memberNameInput,
  reconcileShares,
  setPaidInput,
  type ExpenseInput,
} from '@splitzeo/shared';
import cors from 'cors';
import express, {
  Router,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import rateLimit from 'express-rate-limit';
import { nanoid } from 'nanoid';
import type { ZodType, ZodTypeDef } from 'zod';
import { join } from 'node:path';
import { AppError, errorBody, errorHandler, fromZod, validationError } from './errors';
import {
  expenseInclude,
  groupInclude,
  serializeExpense,
  serializeGroup,
  serializeMember,
} from './serialize';

export interface AppOptions {
  prisma: PrismaClient;
  clientOrigin?: string;
  /** Set to false to disable rate limiting (tests). */
  rateLimit?: boolean | { general?: number; groupCreates?: number };
  /** Log requests with group ids redacted. */
  accessLog?: boolean;
  /** Built client (client/dist). When set, the app serves it and falls back to index.html. */
  staticDir?: string;
}

type Handler = (req: Request, res: Response) => Promise<void>;
const wrap =
  (fn: Handler): RequestHandler =>
  (req, res, next: NextFunction) => {
    fn(req, res).catch(next);
  };

function parse<T>(schema: ZodType<T, ZodTypeDef, unknown>, body: unknown): T {
  const r = schema.safeParse(body);
  if (!r.success) throw fromZod(r.error);
  return r.data;
}

const param = (req: Request, name: string): string => String(req.params[name] ?? '');
const lower = (s: string) => s.toLowerCase();
const isUniqueViolation = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

export function createApp(opts: AppOptions): express.Express {
  const { prisma } = opts;
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');

  app.use((_req, res, next) => {
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });
  app.use(cors({ origin: opts.clientOrigin ?? 'http://localhost:5173' }));
  if (opts.accessLog) {
    app.use((req, res, next) => {
      res.on('finish', () => {
        const path = req.originalUrl
          .split('?')[0]!
          .replace(/^(\/api\/groups\/)([^/]{4})[^/]*/, '$1$2...');
        console.log(`${req.method} ${path} ${res.statusCode}`);
      });
      next();
    });
  }
  app.use(express.json({ limit: '100kb' }));

  const api = Router();
  if (opts.rateLimit !== false) {
    const limits = typeof opts.rateLimit === 'object' ? opts.rateLimit : {};
    const handler: RequestHandler = (_req, res) => {
      res.status(429).json(errorBody('RATE_LIMITED', 'Too many requests, slow down'));
    };
    api.use(rateLimit({ windowMs: 60_000, limit: limits.general ?? 300, handler }));
    api.post(
      '/groups',
      rateLimit({ windowMs: 3_600_000, limit: limits.groupCreates ?? 20, handler }),
    );
  }

  // ---- helpers
  const loadGroup = async (id: string) => {
    const g = await prisma.group.findUnique({ where: { id }, include: groupInclude });
    if (!g) throw new AppError(404, 'GROUP_NOT_FOUND', 'Group not found');
    return g;
  };
  const requireGroup = async (id: string) => {
    const g = await prisma.group.findUnique({ where: { id }, select: { id: true } });
    if (!g) throw new AppError(404, 'GROUP_NOT_FOUND', 'Group not found');
  };
  const requireMember = async (groupId: string, id: string) => {
    const m = await prisma.member.findFirst({ where: { id, groupId } });
    if (!m) throw new AppError(404, 'MEMBER_NOT_FOUND', 'Member not found');
    return m;
  };
  const loadExpense = async (groupId: string, id: string) => {
    const e = await prisma.expense.findFirst({
      where: { id, groupId },
      include: expenseInclude,
    });
    if (!e) throw new AppError(404, 'EXPENSE_NOT_FOUND', 'Expense not found');
    return e;
  };
  const positionsOf = async (groupId: string) => {
    const members = await prisma.member.findMany({ where: { groupId } });
    return { members, positions: new Map(members.map((m) => [m.id, m.position])) };
  };
  const nameTaken = (names: { id: string; name: string }[], name: string, selfId?: string) =>
    names.some((m) => m.id !== selfId && lower(m.name) === lower(name));
  const nameTakenError = () =>
    new AppError(409, 'MEMBER_NAME_TAKEN', 'A member with this name already exists', {
      name: 'Name already taken',
    });

  /** Validates the input against the group's members and computes the share amounts. */
  const computeShares = (input: ExpenseInput, members: { id: string; position: number }[]) => {
    const ids = new Set(members.map((m) => m.id));
    if (!ids.has(input.payerId))
      throw validationError('Unknown payer', { payerId: 'Unknown member' });
    const requested =
      input.splitMode === 'EQUAL' ? input.participantIds : Object.keys(input.shares);
    const field = input.splitMode === 'EQUAL' ? 'participantIds' : 'shares';
    if (requested.some((id) => !ids.has(id))) {
      throw validationError('Unknown participant', { [field]: 'Unknown member' });
    }
    if (input.splitMode === 'EQUAL' && input.amountPaise < input.participantIds.length) {
      throw validationError('EQUAL_TOTAL_TOO_SMALL: amount must be at least 1 paise per person', {
        amountPaise: 'EQUAL_TOTAL_TOO_SMALL',
      });
    }
    try {
      return buildShares(
        input.splitMode,
        input.amountPaise,
        input.splitMode === 'EQUAL'
          ? { participantIds: input.participantIds }
          : { amounts: input.shares },
        members.map((m) => ({ id: m.id, name: '', position: m.position })),
      );
    } catch (e) {
      if (e instanceof RangeError) throw validationError(e.message, { [field]: e.message });
      throw e;
    }
  };

  const expenseData = (input: ExpenseInput) => ({
    title: input.title,
    amountPaise: input.amountPaise,
    payerId: input.payerId,
    splitMode: input.splitMode,
    date: new Date(`${input.date}T00:00:00.000Z`),
    notes: input.notes,
  });

  // ---- groups
  api.post(
    '/groups',
    wrap(async (req, res) => {
      const input = parse(createGroupInput, req.body);
      const group = await prisma.group.create({
        data: {
          id: nanoid(21),
          name: input.name,
          members: { create: input.members.map((name, position) => ({ name, position })) },
        },
        include: groupInclude,
      });
      res.status(201).json({ group: serializeGroup(group) });
    }),
  );

  api.get(
    '/groups/:id',
    wrap(async (req, res) => {
      res.json({ group: serializeGroup(await loadGroup(param(req, 'id'))) });
    }),
  );

  api.patch(
    '/groups/:id',
    wrap(async (req, res) => {
      const id = param(req, 'id');
      await requireGroup(id);
      const { name } = parse(groupNameInput, req.body);
      await prisma.group.update({ where: { id }, data: { name } });
      res.json({ group: serializeGroup(await loadGroup(id)) });
    }),
  );

  // ---- members
  api.post(
    '/groups/:id/members',
    wrap(async (req, res) => {
      const groupId = param(req, 'id');
      await requireGroup(groupId);
      const { name } = parse(memberNameInput, req.body);
      const { members } = await positionsOf(groupId);
      if (nameTaken(members, name)) throw nameTakenError();
      const position = members.reduce((max, m) => Math.max(max, m.position), -1) + 1;
      try {
        const member = await prisma.member.create({ data: { groupId, name, position } });
        res.status(201).json({ member: serializeMember(member) });
      } catch (e) {
        if (isUniqueViolation(e)) throw nameTakenError();
        throw e;
      }
    }),
  );

  api.patch(
    '/groups/:id/members/:mid',
    wrap(async (req, res) => {
      const groupId = param(req, 'id');
      await requireGroup(groupId);
      const member = await requireMember(groupId, param(req, 'mid'));
      const { name } = parse(memberNameInput, req.body);
      const { members } = await positionsOf(groupId);
      if (nameTaken(members, name, member.id)) throw nameTakenError();
      try {
        const updated = await prisma.member.update({ where: { id: member.id }, data: { name } });
        res.json({ member: serializeMember(updated) });
      } catch (e) {
        if (isUniqueViolation(e)) throw nameTakenError();
        throw e;
      }
    }),
  );

  api.delete(
    '/groups/:id/members/:mid',
    wrap(async (req, res) => {
      const groupId = param(req, 'id');
      await requireGroup(groupId);
      const member = await requireMember(groupId, param(req, 'mid'));
      const used =
        (await prisma.expense.count({ where: { payerId: member.id } })) +
        (await prisma.share.count({ where: { memberId: member.id } }));
      if (used > 0) {
        throw new AppError(
          409,
          'MEMBER_IN_USE',
          'Member is used in expenses and cannot be removed',
        );
      }
      await prisma.member.delete({ where: { id: member.id } });
      res.status(204).end();
    }),
  );

  // ---- expenses
  api.post(
    '/groups/:id/expenses',
    wrap(async (req, res) => {
      const groupId = param(req, 'id');
      await requireGroup(groupId);
      const input = parse(expenseInput, req.body);
      const { members } = await positionsOf(groupId);
      const amounts = computeShares(input, members);
      const shares = reconcileShares(
        null,
        { payerId: input.payerId, shares: amounts },
        new Date().toISOString(),
      );
      const created = await prisma.expense.create({
        data: {
          groupId,
          ...expenseData(input),
          shares: {
            create: shares.map((s) => ({
              memberId: s.memberId,
              amountPaise: s.amountPaise,
              paid: s.paid,
              paidAt: s.paidAt ? new Date(s.paidAt) : null,
            })),
          },
        },
        include: expenseInclude,
      });
      const positions = new Map(members.map((m) => [m.id, m.position]));
      res.status(201).json({ expense: serializeExpense(created, positions) });
    }),
  );

  api.put(
    '/groups/:id/expenses/:eid',
    wrap(async (req, res) => {
      const groupId = param(req, 'id');
      await requireGroup(groupId);
      const existing = await loadExpense(groupId, param(req, 'eid'));
      const input = parse(expenseInput, req.body);
      const { members, positions } = await positionsOf(groupId);
      const amounts = computeShares(input, members);
      const shares = reconcileShares(
        serializeExpense(existing, positions),
        { payerId: input.payerId, shares: amounts },
        new Date().toISOString(),
      );
      const updated = await prisma.$transaction(async (tx) => {
        await tx.share.deleteMany({ where: { expenseId: existing.id } });
        return tx.expense.update({
          where: { id: existing.id },
          data: {
            ...expenseData(input),
            shares: {
              create: shares.map((s) => ({
                memberId: s.memberId,
                amountPaise: s.amountPaise,
                paid: s.paid,
                paidAt: s.paidAt ? new Date(s.paidAt) : null,
              })),
            },
          },
          include: expenseInclude,
        });
      });
      res.json({ expense: serializeExpense(updated, positions) });
    }),
  );

  api.delete(
    '/groups/:id/expenses/:eid',
    wrap(async (req, res) => {
      const groupId = param(req, 'id');
      await requireGroup(groupId);
      const existing = await loadExpense(groupId, param(req, 'eid'));
      await prisma.expense.delete({ where: { id: existing.id } });
      res.status(204).end();
    }),
  );

  api.put(
    '/groups/:id/expenses/:eid/shares/:mid/paid',
    wrap(async (req, res) => {
      const groupId = param(req, 'id');
      await requireGroup(groupId);
      const expense = await loadExpense(groupId, param(req, 'eid'));
      const memberId = param(req, 'mid');
      const { paid } = parse(setPaidInput, req.body);
      if (memberId === expense.payerId) {
        throw validationError('The payer share cannot be changed', {
          paid: 'Payer share is always paid',
        });
      }
      const share = expense.shares.find((s) => s.memberId === memberId);
      if (!share)
        throw new AppError(404, 'MEMBER_NOT_FOUND', 'Member has no share in this expense');
      if (share.paid !== paid) {
        await prisma.share.update({
          where: { expenseId_memberId: { expenseId: expense.id, memberId } },
          data: { paid, paidAt: paid ? new Date() : null },
        });
      }
      const fresh = await loadExpense(groupId, expense.id);
      const { positions } = await positionsOf(groupId);
      res.json({ expense: serializeExpense(fresh, positions) });
    }),
  );

  app.use('/api', api);
  app.use('/api', (_req, res) => {
    res.status(404).json(errorBody('NOT_FOUND', 'Route not found'));
  });
  if (opts.staticDir) {
    const dir = opts.staticDir;
    app.use(express.static(dir, { index: 'index.html', maxAge: '1h' }));
    // Single-page app: any non-API GET that is not a file returns index.html.
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(join(dir, 'index.html'));
    });
  }
  app.use(errorHandler);
  return app;
}
