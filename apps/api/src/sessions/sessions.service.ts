import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { DatabaseService } from '../database';

const sessionLifetimeMs = 8 * 60 * 60 * 1000;
const tokenBytes = 32;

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
export class SessionsService {
  constructor(private readonly database: DatabaseService) {}

  async issue(userId: string) {
    const client = this.database.requireClient();
    const accessToken = randomBytes(tokenBytes).toString('base64url');
    const createdAt = new Date();
    const expiresAt = new Date(createdAt.getTime() + sessionLifetimeMs);
    await client.authSession.create({
      data: { tokenDigest: digest(accessToken), userId, createdAt, expiresAt },
    });
    return { accessToken, tokenType: 'Bearer', expiresAt: expiresAt.toISOString() };
  }

  async requireUser(authorization?: string) {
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

  async revoke(authorization?: string): Promise<void> {
    const tokenDigest = bearerDigest(authorization);
    const now = new Date();
    const { count } = await this.database.requireClient().authSession.updateMany({
      where: { tokenDigest, revokedAt: null, expiresAt: { gt: now } },
      data: { revokedAt: now },
    });
    if (count !== 1) throw new UnauthorizedException();
  }
}
