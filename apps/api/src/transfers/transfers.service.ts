import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { z } from 'zod';
import { DatabaseService } from '../database';
import type { PostingRole } from '../generated/prisma/enums';
import { latestRevisionInclude, writeIdempotently, type LedgerRecord } from '../ledger/ledger-write';
import { formatMinorUnits, toMinorUnits } from '../ledger/values';
import type { transferCreateSchema } from './transfer-input';

type TransferInput = z.infer<typeof transferCreateSchema>;
type TransferRole = Exclude<PostingRole, 'principal'>;

function serialize(transaction: LedgerRecord) {
  const revision = transaction.revisions[0];
  function leg(role: TransferRole) {
    const posting = revision.postings.find((item) => item.role === role);
    if (!posting) return null;
    const { accountId, currency } = posting.accountCurrency;
    const magnitude = role === 'transfer_in' ? posting.amountMinor : -posting.amountMinor;
    return { accountId: accountId.toString(), currency: currency.code, amount: formatMinorUnits(magnitude, currency.minorUnitPrecision) };
  }

  const source = leg('transfer_out');
  const destination = leg('transfer_in');
  if (!source || !destination) throw new Error('Transfer is missing a principal posting');
  return {
    id: transaction.id.toString(), kind: 'transfer' as const,
    source, destination, fee: leg('fee'),
    businessDate: revision.businessDate.toISOString().slice(0, 10),
    memo: revision.memo, paymentMethod: revision.paymentMethod,
  };
}

@Injectable()
export class TransfersService {
  constructor(private readonly database: DatabaseService) {}

  async create(userId: string, requestKey: string, input: TransferInput) {
    const client = this.database.requireClient();
    const { source, destination, fee } = input;
    if (source.accountId === destination.accountId && source.currency === destination.currency) {
      throw new BadRequestException('Transfer must use distinct account and currency pairs');
    }
    const currencies = await client.currency.findMany({
      where: { code: { in: fee ? [source.currency, destination.currency, fee.currency] : [source.currency, destination.currency] } },
    });
    function posting(leg: TransferInput['source'], role: TransferRole) {
      const currency = currencies.find(({ code }) => code === leg.currency);
      if (!currency) throw new BadRequestException('Unsupported currency');
      const amount = toMinorUnits(leg.amount, currency.minorUnitPrecision);
      if (amount === undefined || amount <= 0n) throw new BadRequestException(`Invalid transfer amount for ${role}`);
      const { accountId } = leg;
      const currencyCode = currency.code;
      return {
        key: `${accountId}:${currencyCode}`, accountCurrency: { accountId, currencyCode }, role,
        amountMinor: role === 'transfer_in' ? amount : -amount,
      };
    }
    const outgoing = posting(source, 'transfer_out');
    const incoming = posting(destination, 'transfer_in');
    if (source.currency === destination.currency && outgoing.amountMinor !== -incoming.amountMinor) {
      throw new BadRequestException('Same-currency transfer amounts must match');
    }
    const postings = [outgoing, incoming];
    if (fee) postings.push(posting(fee, 'fee'));
    const requestHash = createHash('sha256').update(JSON.stringify([
      'transfer', input.businessDate, input.memo, input.paymentMethod,
      postings.map(({ key, role, amountMinor }) => [role, key, amountMinor.toString()]),
    ])).digest('hex');

    const transaction = await writeIdempotently(client, userId, requestKey, requestHash, async (database) => {
      const accountIds = [...new Set(postings.map(({ accountCurrency }) => accountCurrency.accountId))];
      const owned = await database.account.count({ where: { id: { in: accountIds }, userId } });
      if (owned !== accountIds.length) throw new NotFoundException('Account not found');

      // Insert buckets in the same order for concurrent transfers in opposite directions.
      const orderedPostings = [...postings].sort((left, right) => left.key.localeCompare(right.key));
      const buckets = [...new Map(orderedPostings.map(({ key, accountCurrency }) => [key, accountCurrency])).values()];
      await database.accountCurrency.createMany({ data: buckets, skipDuplicates: true });
      const rows = await database.accountCurrency.findMany({ where: { OR: buckets } });
      const bucketIds = new Map(rows.map(({ id, accountId, currencyCode }) => [`${accountId}:${currencyCode}`, id]));
      return database.ledgerTransaction.create({
        data: {
          userId, requestKey, requestHash,
          revisions: { create: {
            revisionNumber: 1, kind: 'transfer',
            businessDate: new Date(`${input.businessDate}T00:00:00.000Z`),
            memo: input.memo, paymentMethod: input.paymentMethod, recordedById: userId,
            postings: { create: postings.map(({ key, role, amountMinor }) => {
              const accountCurrencyId = bucketIds.get(key);
              if (accountCurrencyId === undefined) throw new Error('Transfer account currency is missing');
              return { accountCurrencyId, role, amountMinor };
            }) },
          } },
        },
        include: latestRevisionInclude,
      });
    });
    return serialize(transaction);
  }

  async get(userId: string, id: bigint) {
    const transaction = await this.database.requireClient().ledgerTransaction.findUnique({
      where: { id, userId, revisions: { some: { kind: 'transfer' } } },
      include: latestRevisionInclude,
    });
    if (!transaction) throw new NotFoundException();
    return serialize(transaction);
  }
}
