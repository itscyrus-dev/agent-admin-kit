import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
const keyLength = 64;
function deriveKey(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keyLength, (error, result) => {
      if (error) reject(error);
      else resolve(result);
    });
  });
}

const dummyHash = `${'0'.repeat(32)}:${'0'.repeat(keyLength * 2)}`;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = await deriveKey(password, salt);
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPassword(
  password: string,
  storedHash?: string,
): Promise<boolean> {
  const [salt, expectedHex] = (storedHash ?? dummyHash).split(':');
  if (!salt || !expectedHex) return false;
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = await deriveKey(password, salt);
  return (
    Boolean(storedHash) &&
    expected.length === actual.length &&
    timingSafeEqual(actual, expected)
  );
}
