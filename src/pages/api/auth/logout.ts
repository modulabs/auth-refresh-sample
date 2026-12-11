import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { readBearerToken, verifyAccessToken } from '@/lib/jwt';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const token = readBearerToken(req.headers.authorization);
  const payload = token ? verifyAccessToken(token) : null;
  if (!payload) {
    res.setHeader('WWW-Authenticate', 'Bearer');
    return res.status(401).json({ error: 'authentication required' });
  }

  // 이 사용자의 활성 리프레시 토큰을 모두 폐기합니다(전체 로그아웃).
  const result = await prisma.refreshToken.updateMany({
    where: { userId: payload.sub, revokedAt: null },
    data: { revokedAt: new Date() }
  });

  return res.status(200).json({ revoked: result.count });
}
