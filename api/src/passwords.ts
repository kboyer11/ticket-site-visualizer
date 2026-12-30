import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

// scrypt is slow and memory-hungry on purpose, which makes guessing passwords expensive.
const COST = { N: 2 ** 17, r: 8, p: 1 };
const KEY_BYTES = 32;
const SALT_BYTES = 16;

function derive(password: string, salt: Buffer, { N, r, p }: typeof COST): Promise<Buffer> {
  const options: ScryptOptions = { N, r, p, maxmem: 256 * N * r };
  return new Promise((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, KEY_BYTES, options, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

// The salt is random, so the same password gives a different hash for every user.
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password, salt, COST);
  const { N, r, p } = COST;
  return ["scrypt", N, r, p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const { cost, salt, hash } = readHash(stored);
  if (!hash) {
    // No such user. Do the same slow work anyway, so timing doesn't reveal that.
    await derive(password, randomBytes(SALT_BYTES), COST);
    return false;
  }
  const key = await derive(password, Buffer.from(salt, "base64url"), cost);
  const expected = Buffer.from(hash, "base64url");
  return key.length === expected.length && timingSafeEqual(key, expected);
}

export function readHash(stored: string) {
  const [, N, r, p, salt = "", hash = ""] = stored.split("$");
  return { cost: { N: Number(N), r: Number(r), p: Number(p) }, salt, hash };
}
