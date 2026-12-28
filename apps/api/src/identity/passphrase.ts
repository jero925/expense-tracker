import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const options = { N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024 };
const saltBytes = 16;
const keyBytes = 32;
const prefix = `scrypt$${options.N}$${options.r}$${options.p}$`;
const nonHex = /[^a-f0-9]/;

// Only used to exercise the same derivation for accounts without credentials.
export const dummyPassphraseHash = `${prefix}${'00'.repeat(saltBytes)}$${'00'.repeat(keyBytes)}`;

function derive(passphrase: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(passphrase, salt, keyBytes, options, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassphrase(passphrase: string): Promise<string> {
  const salt = randomBytes(saltBytes);
  const key = await derive(passphrase, salt);
  return `${prefix}${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassphrase(passphrase: string, encoded: string): Promise<boolean> {
  if (!encoded.startsWith(prefix)) return false;
  const [salt, key, extra] = encoded.slice(prefix.length).split('$');
  if (extra !== undefined || salt.length !== saltBytes * 2 || key?.length !== keyBytes * 2
    || nonHex.test(salt) || nonHex.test(key)) {
    return false;
  }

  const expected = Buffer.from(key, 'hex');
  const actual = await derive(passphrase, Buffer.from(salt, 'hex'));
  return timingSafeEqual(expected, actual);
}
