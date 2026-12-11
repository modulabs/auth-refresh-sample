import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { readBearerToken, verifyAccessToken } from '@/lib/jwt';

/** 액세스 토큰을 검증하고 사용자 정보를 돌려줍니다. 실패하면 null. */
export async function requireUser(req: NextApiRequest) {
  const token = readBearerToken(req.headers.authorization);
  if (!token) return null;

  const payload = verifyAccessToken(token);
  if (!payload) return null;

  const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, email: true, name: true, role: true } });
  return user ?? null;
}

/** 보호된 API 핸들러를 감싸는 헬퍼 */
export function withAuth(handler: (req: NextApiRequest, res: NextApiResponse, user: NonNullable<Awaited<ReturnType<typeof requireUser>>>) => Promise<unknown>) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    const user = await requireUser(req);
    if (!user) {
      res.setHeader('WWW-Authenticate', 'Bearer');
      return res.status(401).json({ error: 'authentication required' });
    }
    return handler(req, res, user);
  };
}
