import type { NextApiRequest, NextApiResponse } from 'next';
import { prisma } from '@/lib/prisma';
import { issueTokenPair, newRefreshToken, refreshExpiry } from '@/lib/jwt';
import { verifyPassword } from '@/lib/password';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ message: 'Method not allowed' });
  }

  // 로그인 요청 본문은 크지 않아야 합니다.
  if (req.headers['content-length'] && Number(req.headers['content-length']) > 4096) {
    return res.status(413).json({ message: 'Request body too large' });
  }

  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ message: 'email and password are required' });
  }

  const user = await prisma.user.findUnique({ where: { email } });

  // 사용자가 없어도 같은 시간이 걸리도록 더미 검증을 한 번 수행합니다(계정 열거 방지).
  const dummy = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$' + 'A'.repeat(86);
  const ok = verifyPassword(password, user?.passwordHash ?? dummy);

  if (!user || !ok) {
    return res.status(401).json({ error: 'invalid email or password' });
  }

  const refreshToken = newRefreshToken();
  await prisma.refreshToken.create({ data: { token: refreshToken, userId: user.id, expiresAt: refreshExpiry() } });
  const pair = issueTokenPair({ sub: user.id, email: user.email, role: user.role }, refreshToken);

  return res.status(200).json(pair);
}
