import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { DatabaseService } from '../database';
import type { ProvisionInput } from './identity.service';
import { dummyPassphraseHash, verifyPassphrase } from './passphrase';

const sessionLifetimeMs = 8 * 60 * 60 * 1000;
const tokenBytes = 32;
const maxConcurrentLogins = 2;

function digest(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function bearerDigest(authorization?: string): string {
  const token = authorization?.length === 50 && /^Bearer ([A-Za-z0-9_-]{43})$/i.exec(authorization)?.[1];
  if (!token || Buffer.from(token, 'base64url').toString('base64url') !== token) {
    throw new UnauthorizedException();
  }
  return digest(token);
}

@Injectable()
export class AuthService {
  private activeLogins = 0;

  constructor(private readonly database: DatabaseService) {}

  async login({ email, passphrase }: ProvisionInput) {
    // Each scrypt call uses about 128 MiB. Bound concurrent work without queuing requests.
    if (this.activeLogins >= maxConcurrentLogins) throw new ServiceUnavailableException();
    this.activeLogins++;
    try {
      const client = this.database.requireClient();
      const user = await client.user.findUnique({
        where: { email },
        select: { id: true, localCredential: { select: { passphraseHash: true } } },
      });
      const credential = user?.localCredential;
      const verified = await verifyPassphrase(passphrase, credential?.passphraseHash ?? dummyPassphraseHash);
      if (!user || !credential || !verified) throw new UnauthorizedException();

      const accessToken = randomBytes(tokenBytes).toString('base64url');
      const createdAt = new Date();
      const expiresAt = new Date(createdAt.getTime() + sessionLifetimeMs);
      await client.authSession.create({
        data: { tokenDigest: digest(accessToken), userId: user.id, createdAt, expiresAt },
      });
      return { accessToken, tokenType: 'Bearer', expiresAt: expiresAt.toISOString() };
    } finally {
      this.activeLogins--;
    }
  }

  async me(authorization?: string) {
    const tokenDigest = bearerDigest(authorization);
    const session = await this.database.requireClient().authSession.findUnique({
      where: { tokenDigest },
      select: { expiresAt: true, revokedAt: true, user: { select: { id: true, email: true } } },
    });
    if (!session || session.revokedAt !== null || session.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException();
    }
    return session.user;
  }

  async logout(authorization?: string): Promise<void> {
    const tokenDigest = bearerDigest(authorization);
    const now = new Date();
    const { count } = await this.database.requireClient().authSession.updateMany({
      where: { tokenDigest, revokedAt: null, expiresAt: { gt: now } },
      data: { revokedAt: now },
    });
    if (count !== 1) throw new UnauthorizedException();
  }
}
