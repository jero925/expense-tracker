import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database';
import { Prisma } from '../generated/prisma/client';
import { hashPassphrase } from './passphrase';

export interface ProvisionInput {
  email: string;
  passphrase: string;
}

export class UserAlreadyExists extends Error {}

@Injectable()
export class IdentityService {
  constructor(private readonly database: DatabaseService) {}

  async provision({ email, passphrase }: ProvisionInput): Promise<void> {
    const client = this.database.requireClient();
    const passphraseHash = await hashPassphrase(passphrase);
    try {
      await client.user.create({
        data: { email, localCredential: { create: { passphraseHash } } },
        select: { id: true },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new UserAlreadyExists();
      }
      throw error;
    }
  }
}
