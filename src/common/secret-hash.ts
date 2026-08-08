import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
) => Promise<Buffer>;

// scrypt from node's stdlib rather than argon2/bcrypt: same class of
// memory-hard KDF, but no native module to compile on a Windows dev box.
const KEYLEN = 64;
const PREFIX = 'scrypt';

/** Hash a device secret for storage. Format: `scrypt$<saltHex>$<hashHex>`. */
export async function hashSecret(secret: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scrypt(secret, salt, KEYLEN);
  return `${PREFIX}$${salt.toString('hex')}$${hash.toString('hex')}`;
}

/**
 * Constant-time verify. Returns false rather than throwing on a malformed
 * stored value — the caller turns every falsy path into the same generic error.
 */
export async function verifySecret(secret: string, stored: string): Promise<boolean> {
  const parts = (stored ?? '').split('$');
  if (parts.length !== 3 || parts[0] !== PREFIX) return false;

  const salt = Buffer.from(parts[1], 'hex');
  const expected = Buffer.from(parts[2], 'hex');
  if (expected.length !== KEYLEN) return false;

  const actual = await scrypt(secret, salt, KEYLEN);
  return timingSafeEqual(actual, expected);
}
