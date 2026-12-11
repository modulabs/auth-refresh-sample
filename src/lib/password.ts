import crypto from 'node:crypto';

const N = 16384;
const R = 8;
const P = 1;
const KEY_LEN = 64;

/** 비밀번호를 scrypt로 해시합니다. 저장 형식: scrypt$N$r$p$<salt>$<hash> */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('base64url');
  const hash = crypto.scryptSync(password, salt, KEY_LEN, { N, r: R, p: P }).toString('base64url');
  return ['scrypt', N, R, P, salt, hash].join('$');
}

/** 비밀번호가 저장된 해시와 같은지 상수 시간으로 비교합니다. */
export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split('$');
  if (parts.length !== 6 || parts[0] !== 'scrypt') return false;

  const [, n, r, p, salt, hash] = parts;
  const expected = Buffer.from(hash!, 'base64url');
  const actual = crypto.scryptSync(password, salt!, expected.length, { N: Number(n), r: Number(r), p: Number(p) });

  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}
