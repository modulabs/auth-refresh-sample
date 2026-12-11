import crypto from 'node:crypto';

/** 액세스 토큰에 담는 내용 */
export interface TokenPayload {
  sub: string;
  email: string;
  role: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  accessExpiresAt: number;
  refreshExpiresAt: number;
}

const ACCESS_TTL_SEC = 60 * 15;
const REFRESH_TTL_SEC = 60 * 60 * 24 * 14;

function base64url(input: string | Buffer): string {
  return Buffer.from(input).toString('base64url');
}

function hmac(secret: string, data: string): string {
  return crypto.createHmac('sha256', secret).update(data).digest('base64url');
}

/** 서명 시크릿. 운영에서는 반드시 환경 변수로 주입해야 합니다. */
function secret(): string {
  const value = process.env.JWT_SECRET;
  if (!value || value.length < 32) {
    throw new Error('JWT_SECRET must be set to a value of at least 32 characters');
  }
  return value;
}

export function signAccessToken(payload: TokenPayload): { token: string; expiresAt: number } {
  const expiresAt = Math.floor(Date.now() / 1000) + ACCESS_TTL_SEC;
  const header = base64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64url(JSON.stringify({ ...payload, exp: expiresAt }));
  return { token: `${header}.${body}.${hmac(secret(), `${header}.${body}`)}`, expiresAt };
}

export function verifyAccessToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, signature] = parts;
  if (!header || !body || !signature) return null;

  const expected = hmac(secret(), `${header}.${body}`);
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, Buffer.from(expected))) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as TokenPayload & { exp: number };
    if (typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return { sub: payload.sub, email: payload.email, role: payload.role };
  } catch {
    return null;
  }
}

export function newRefreshToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function refreshExpiry(): Date {
  return new Date(Date.now() + REFRESH_TTL_SEC * 1000);
}

/** Authorization: Bearer <token> 헤더에서 토큰을 꺼냅니다. */
export function readBearerToken(header: string | undefined): string | null {
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

/** 토큰 한 쌍을 만듭니다. 호출자가 리프레시 토큰을 저장소에 보관해야 합니다. */
export function issueTokenPair(payload: TokenPayload, refreshToken: string): TokenPair {
  const access = signAccessToken(payload);
  return {
    accessToken: access.token,
    refreshToken,
    accessExpiresAt: access.expiresAt,
    refreshExpiresAt: Math.floor(refreshExpiry().getTime() / 1000)
  };
}
