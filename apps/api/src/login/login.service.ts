import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import type { z } from 'zod';
import type { loginSchema } from '../credentials/credentials';
import { dummyPassphraseHash, verifyPassphrase } from '../credentials/passphrase';
import { SessionsService } from '../sessions/sessions.service';
import { UsersService } from '../users/users.service';

const maxConcurrentLogins = 2;

@Injectable()
export class LoginService {
  private activeLogins = 0;

  constructor(private readonly users: UsersService, private readonly sessions: SessionsService) {}

  async login({ email, passphrase }: z.infer<typeof loginSchema>) {
    // Each scrypt call uses about 128 MiB. Bound concurrent work without queuing requests.
    if (this.activeLogins >= maxConcurrentLogins) throw new ServiceUnavailableException();
    this.activeLogins++;
    try {
      const user = await this.users.findForLogin(email);
      const credential = user?.localCredential;
      const verified = await verifyPassphrase(passphrase, credential?.passphraseHash ?? dummyPassphraseHash);
      if (!user || !credential || !verified) throw new UnauthorizedException();

      return await this.sessions.issue(user.id);
    } finally {
      this.activeLogins--;
    }
  }
}
