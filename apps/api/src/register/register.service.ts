import { Injectable } from '@nestjs/common';
import { hashPassphrase } from '../credentials/passphrase';
import { UsersService } from '../users/users.service';

export interface ProvisionInput {
  email: string;
  passphrase: string;
}

@Injectable()
export class RegisterService {
  constructor(private readonly users: UsersService) {}

  async provision({ email, passphrase }: ProvisionInput): Promise<void> {
    await this.users.createLocal(email, await hashPassphrase(passphrase));
  }
}
