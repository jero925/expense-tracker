import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { z } from 'zod';
import { DatabaseService } from '../database';
import type { Prisma } from '../generated/prisma/client';
import { formatMinorUnits, toMinorUnits } from '../ledger/values';
import type { createAccountSchema } from './account-input';

const accountInclude = {
  currencies: {
    orderBy: { currencyCode: 'asc' },
    include: { currency: true, postings: { select: { amountMinor: true } } },
  },
} satisfies Prisma.AccountInclude;

const businessDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });

function serialize(account: Prisma.AccountGetPayload<{ include: typeof accountInclude }>) {
  return {
    id: account.id.toString(),
    name: account.name,
    kind: account.kind,
    balances: account.currencies.map(({ currency, postings }) => {
      // shortcut: each transaction has one revision, select current revisions when corrections ship
      const balance = postings.reduce((total, posting) => total + posting.amountMinor, 0n);
      return { currency: currency.code, amount: formatMinorUnits(balance, currency.minorUnitPrecision) };
    }),
  };
}

@Injectable()
export class AccountsService {
  constructor(private readonly database: DatabaseService) {}

  async create(userId: string, input: z.infer<typeof createAccountSchema>) {
    const client = this.database.requireClient();
    const date = new Date(`${input.openingDate ?? businessDate.format(new Date())}T00:00:00.000Z`);
    const currencies = await client.currency.findMany({
      where: { code: { in: input.openingBalances.map((balance) => balance.currency) } },
    });
    const openings = input.openingBalances.map(({ currency, amount }) => {
      const metadata = currencies.find(({ code }) => code === currency);
      if (!metadata) throw new BadRequestException(`Unsupported currency: ${currency}`);
      const amountMinor = toMinorUnits(amount, metadata.minorUnitPrecision);
      if (amountMinor === undefined) throw new BadRequestException(`Invalid amount for ${currency}`);
      return {
        currencyCode: currency,
        postings: { create: {
          amountMinor,
          revision: { create: {
            kind: 'opening_balance' as const,
            businessDate: date,
            revisionNumber: 1,
            recordedBy: { connect: { id: userId } },
            transaction: { create: { userId } },
          } },
        } },
      };
    });
    const account = await client.account.create({
      data: { userId, name: input.name, kind: input.kind, currencies: { create: openings } },
      include: accountInclude,
    });
    return serialize(account);
  }

  async list(userId: string) {
    const accounts = await this.database.requireClient().account.findMany({
      where: { userId }, orderBy: { id: 'asc' }, include: accountInclude,
    });
    return accounts.map(serialize);
  }

  async get(userId: string, id: bigint) {
    const account = await this.database.requireClient().account.findUnique({
      where: { id, userId }, include: accountInclude,
    });
    if (!account) throw new NotFoundException();
    return serialize(account);
  }
}
