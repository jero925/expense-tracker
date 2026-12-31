import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { z } from 'zod';
import { DatabaseService } from '../database';
import { latestRevisionInclude, writeIdempotently, type LedgerRecord } from './ledger-write';
import type { transactionCreateSchema } from './inputs';
import { formatMinorUnits, toMinorUnits } from './values';

function serialize(transaction: LedgerRecord) {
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
    const transaction = await writeIdempotently(client, userId, requestKey, requestHash, async (database) => {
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
        include: latestRevisionInclude,
      });
    });
    return serialize(transaction);
  }

  async get(userId: string, id: bigint) {
    const transaction = await this.database.requireClient().ledgerTransaction.findUnique({
      where: { id, userId, revisions: { some: { kind: { in: ['income', 'expense'] } } } },
      include: latestRevisionInclude,
    });
    if (!transaction) throw new NotFoundException();
    return serialize(transaction);
  }
}
