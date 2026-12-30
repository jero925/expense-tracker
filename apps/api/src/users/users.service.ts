import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database';
import { Prisma } from '../generated/prisma/client';

export class UserAlreadyExists extends Error {}

@Injectable()
export class UsersService {
  constructor(private readonly database: DatabaseService) {}

  findForLogin(email: string) {
    return this.database.requireClient().user.findUnique({
      where: { email },
      select: { id: true, localCredential: { select: { passphraseHash: true } } },
    });
  }

  async createLocal(email: string, passphraseHash: string): Promise<void> {
    const client = this.database.requireClient();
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
