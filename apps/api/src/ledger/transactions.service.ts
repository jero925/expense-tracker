import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { z } from 'zod';
import { DatabaseService } from '../database';
import { Prisma } from '../generated/prisma/client';
import type { transactionCreateSchema } from './inputs';
import { formatMinorUnits, toMinorUnits } from './values';

const transactionInclude = {
  revisions: {
    orderBy: { revisionNumber: 'desc' },
    take: 1,
    include: { postings: {
      include: { accountCurrency: { include: { currency: true } }, allocations: { orderBy: { categoryId: 'asc' } } },
    } },
  },
} satisfies Prisma.LedgerTransactionInclude;

const originalInclude = {
  revisions: { ...transactionInclude.revisions, where: { revisionNumber: 1 } },
} satisfies Prisma.LedgerTransactionInclude;

function serialize(transaction: Prisma.LedgerTransactionGetPayload<{ include: typeof transactionInclude }>) {
  const revision = transaction.revisions[0];
  const posting = revision.postings[0];
  const { accountId, currency } = posting.accountCurrency;
  const magnitude = posting.amountMinor < 0n ? -posting.amountMinor : posting.amountMinor;
  return {
    id: transaction.id.toString(),
    kind: revision.kind,
    accountId: accountId.toString(),
    currency: currency.code,
    amount: formatMinorUnits(magnitude, currency.minorUnitPrecision),
    businessDate: revision.businessDate.toISOString().slice(0, 10),
    memo: revision.memo,
    paymentMethod: revision.paymentMethod,
    allocations: posting.allocations.map(({ categoryId, amountMinor }) => ({
      categoryId: categoryId.toString(), amount: formatMinorUnits(amountMinor, currency.minorUnitPrecision),
    })),
  };
}

function positiveMinorAmount(amount: string, precision: number) {
  const units = toMinorUnits(amount, precision);
  if (units === undefined || units <= 0n) throw new BadRequestException('Invalid transaction amount');
  return units;
}

@Injectable()
export class TransactionsService {
  constructor(private readonly database: DatabaseService) {}

  async create(userId: string, requestKey: string, input: z.infer<typeof transactionCreateSchema>) {
    const client = this.database.requireClient();
    const currency = await client.currency.findUnique({ where: { code: input.currency } });
    if (!currency) throw new BadRequestException('Unsupported currency');
    const amountMinor = positiveMinorAmount(input.amount, currency.minorUnitPrecision);
    const allocations = 'categoryId' in input ? [{ categoryId: input.categoryId, amountMinor }]
      : input.allocations.map(({ categoryId, amount }) => ({
        categoryId, amountMinor: positiveMinorAmount(amount, currency.minorUnitPrecision),
      }));
    if (allocations.reduce((total, allocation) => total + allocation.amountMinor, 0n) !== amountMinor) {
      throw new BadRequestException('Category amounts must add up to the total');
    }
    const splits = allocations.map(({ categoryId, amountMinor }) => `${categoryId}:${amountMinor}`).sort();
    const requestHash = createHash('sha256').update(JSON.stringify([
      input.kind, input.accountId.toString(), input.currency, amountMinor.toString(),
      input.businessDate, input.memo, input.paymentMethod, splits,
    ])).digest('hex');
    const key = { userId_requestKey: { userId, requestKey } };

    const previous = await client.ledgerTransaction.findUnique({ where: key, include: originalInclude });
    if (previous) return this.replay(previous, requestHash);

    try {
      const transaction = await client.$transaction(async (database) => {
        const account = await database.account.findUnique({ where: { id: input.accountId, userId }, select: { id: true } });
        if (!account) throw new NotFoundException('Account not found');

        const categoryIds = allocations.map(({ categoryId }) => categoryId);
        const categoryCount = await database.category.count({
          where: { id: { in: categoryIds }, kind: input.kind, deletedAt: null },
        });
        if (categoryCount !== categoryIds.length) throw new BadRequestException('Invalid transaction categories');

        const accountCurrency = { accountId: account.id, currencyCode: currency.code };
        await database.accountCurrency.createMany({ data: accountCurrency, skipDuplicates: true });
        const bucket = await database.accountCurrency.findUniqueOrThrow({
          where: { accountId_currencyCode: accountCurrency }, select: { id: true },
        });

        return database.ledgerTransaction.create({
          data: {
            userId, requestKey, requestHash,
            revisions: { create: {
              revisionNumber: 1,
              kind: input.kind,
              businessDate: new Date(`${input.businessDate}T00:00:00.000Z`),
              memo: input.memo,
              paymentMethod: input.paymentMethod,
              recordedById: userId,
              postings: { create: {
                accountCurrencyId: bucket.id,
                amountMinor: input.kind === 'expense' ? -amountMinor : amountMinor,
                allocations: { create: allocations },
              } },
            } },
          },
          include: transactionInclude,
        });
      });
      return serialize(transaction);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existing = await client.ledgerTransaction.findUnique({ where: key, include: originalInclude });
        if (existing) return this.replay(existing, requestHash);
      }
      throw error;
    }
  }

  async get(userId: string, id: bigint) {
    const transaction = await this.database.requireClient().ledgerTransaction.findUnique({
      where: { id, userId, revisions: { some: { kind: { in: ['income', 'expense'] } } } },
      include: transactionInclude,
    });
    if (!transaction) throw new NotFoundException();
    return serialize(transaction);
  }

  private replay(transaction: Prisma.LedgerTransactionGetPayload<{ include: typeof originalInclude }>, requestHash: string) {
    if (transaction.requestHash !== requestHash) throw new ConflictException('Idempotency key already used');
    return serialize(transaction);
  }
}
