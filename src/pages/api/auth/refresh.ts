import type { NextApiRequest, NextApiResponse } from 'next';
import type { PrismaClient } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { newRefreshToken, refreshExpiry, signAccessToken } from '@/lib/jwt';

export type RotateResult =
  | { ok: true; userId: string; email: string; accessToken: string; refreshToken: string }
  | { ok: false; status: 400 | 401; message: string };

/**
 * 리프레시 토큰을 한 번 쓰고 새 토큰으로 바꿉니다(회전).
 * - 모르는 토큰이거나 이미 폐기된 토큰이면 거절합니다.
 * - 폐기된 토큰이 다시 쓰이면 그 사용자의 활성 토큰을 모두 폐기합니다(재사용 탐지).
 *
 * db 는 기본값으로 앱의 Prisma 클라이언트를 씁니다. 테스트는 다른 클라이언트를 넘길 수 있습니다.
 */
export async function rotateRefreshToken(
  raw: unknown,
  db: Pick<PrismaClient, 'refreshToken'> = prisma
): Promise<RotateResult> {
  if (typeof raw !== 'string' || raw.length === 0) {
    return { ok: false, status: 400, message: 'refreshToken is required' };
  }

  const stored = await db.refreshToken.findUnique({ where: { token: raw }, include: { user: true } });

  if (!stored) {
    return { ok: false, status: 401, message: 'invalid refresh token' };
  }

  const now = new Date();

  if (stored.revokedAt) {
    await db.refreshToken.update({ where: { id: stored.id }, data: { reusedAt: now } });
    await db.refreshToken.updateMany({ where: { userId: stored.userId, revokedAt: null }, data: { revokedAt: now } });
    return { ok: false, status: 401, message: 'refresh token reuse detected' };
  }

  if (stored.expiresAt < now) {
    await db.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: now } });
    return { ok: false, status: 401, message: 'refresh token expired' };
  }

  const rotated = newRefreshToken();
  await db.refreshToken.update({ where: { id: stored.id }, data: { revokedAt: now } });
  await db.refreshToken.create({ data: { token: rotated, userId: stored.userId, expiresAt: refreshExpiry() } });

  const access = signAccessToken({ sub: stored.userId, email: stored.user.email, role: stored.user.role });

  return {
    ok: true,
    userId: stored.userId,
    email: stored.user.email,
    accessToken: access.token,
    refreshToken: rotated
  };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { refreshToken } = req.body ?? {};
  const result = await rotateRefreshToken(refreshToken);

  if (!result.ok) {
    return res.status(result.status).json({ error: result.message });
  }

  return res.status(200).json({ accessToken: result.accessToken, refreshToken: result.refreshToken });
}
