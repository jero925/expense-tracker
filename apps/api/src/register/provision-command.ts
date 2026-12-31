import type { Readable } from 'node:stream';
import { emailSchema, maxPassphraseLength as maxLength, minPassphraseLength as minLength, passphraseSchema } from '../credentials/credentials';
import { UserAlreadyExists } from '../users/users.service';
import type { ProvisionInput } from './register.service';
const help = 'Usage: provision:user EMAIL\n'
  + `Read one ${minLength}–${maxLength} character passphrase from private, non-interactive stdin.\n`;

interface CommandIO {
  stdin: Readable & { isTTY?: boolean };
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

async function readPassphrase(stdin: CommandIO['stdin']): Promise<string | undefined> {
  if (stdin.isTTY) return undefined;
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of stdin) {
    const buffer = Buffer.from(chunk);
    bytes += buffer.length;
    if (bytes > maxLength * 4 + 2) return undefined;
    chunks.push(buffer);
  }

  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
    .decode(Buffer.concat(chunks)).replace(/\r?\n$/, '');
}

export async function runProvisionCommand(
  args: string[],
  { stdin, stdout, stderr }: CommandIO,
  provision: (input: ProvisionInput) => Promise<void>,
): Promise<number> {
  if (args.length === 1 && args[0] === '--help') {
    stdout(help);
    return 0;
  }
  if (args.length !== 1) {
    stderr(help);
    return 1;
  }

  const email = emailSchema.safeParse(args[0]);
  if (!email.success) {
    stderr('Provide a valid email address.\n');
    return 1;
  }
  const passphrase = passphraseSchema.safeParse(await readPassphrase(stdin).catch(() => undefined));
  if (!passphrase.success) {
    stderr(`Provide one ${minLength}–${maxLength} character passphrase on stdin.\n`);
    return 1;
  }

  try {
    await provision({ email: email.data, passphrase: passphrase.data });
  } catch (error) {
    stderr(error instanceof UserAlreadyExists
      ? 'A user with that email already exists.\n'
      : 'Provisioning failed. Check DATABASE_URL and apply the migrations first.\n');
    return 1;
  }

  stdout('User provisioned.\n');
  return 0;
}
