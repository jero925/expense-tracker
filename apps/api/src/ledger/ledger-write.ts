import { ConflictException } from '@nestjs/common';
import { Prisma, type PrismaClient } from '../generated/prisma/client';

export const latestRevisionInclude = {
  revisions: {
    orderBy: { revisionNumber: 'desc' },
    take: 1,
    include: { postings: {
      include: { accountCurrency: { include: { currency: true } }, allocations: { orderBy: { categoryId: 'asc' } } },
    } },
  },
} satisfies Prisma.LedgerTransactionInclude;

const originalRevisionInclude = {
  revisions: { ...latestRevisionInclude.revisions, where: { revisionNumber: 1 } },
} satisfies Prisma.LedgerTransactionInclude;

export type LedgerRecord = Prisma.LedgerTransactionGetPayload<{ include: typeof latestRevisionInclude }>;

export async function writeIdempotently(
  client: PrismaClient,
  userId: string,
  requestKey: string,
  requestHash: string,
  write: (database: Prisma.TransactionClient) => Promise<LedgerRecord>,
): Promise<LedgerRecord> {
  const where = { userId_requestKey: { userId, requestKey } };
  const findOriginal = () => client.ledgerTransaction.findUnique({ where, include: originalRevisionInclude });
  const replay = (record: LedgerRecord) => {
    if (record.requestHash !== requestHash) throw new ConflictException('Idempotency key already used');
    return record;
  };

  const previous = await findOriginal();
  if (previous) return replay(previous);

  try {
    return await client.$transaction(write);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const existing = await findOriginal();
      if (existing) return replay(existing);
    }
    throw error;
  }
}
