import { withAuth } from '@/lib/auth-guard';
import { hashPassword } from '@/lib/password';
import { prisma } from '@/lib/prisma';

/**
 * GET  /api/users         전체 사용자 목록
 * GET  /api/users?email=  이메일로 한 명 찾기
 * POST /api/users         사용자 생성(ADMIN만)
 */
export default withAuth(async (req, res, me) => {
  if (req.method === 'GET') {
    const email = typeof req.query.email === 'string' ? req.query.email : undefined;

    if (email) {
      const user = await prisma.user.findUnique({
        where: { email },
        select: { id: true, email: true, name: true, role: true, createdAt: true }
      });
      // 단건 조회는 { user } 로 감싸 돌려줍니다. 없으면 404.
      return user ? res.status(200).json({ user }) : res.status(404).json({ error: 'user not found' });
    }

    const users = await prisma.user.findMany({
      select: { id: true, email: true, name: true, role: true, createdAt: true },
      orderBy: { createdAt: 'asc' }
    });
    return res.status(200).json({ users });
  }

  if (req.method === 'POST') {
    if (me.role !== 'ADMIN') {
      return res.status(403).json({ error: 'admin only' });
    }

    const { email, name, password, role } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'email and password are required' });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: 'password must be at least 8 characters' });
    }

    try {
      const user = await prisma.user.create({
        data: {
          email,
          name: typeof name === 'string' ? name : null,
          passwordHash: hashPassword(password),
          role: role === 'ADMIN' ? 'ADMIN' : 'USER'
        },
        select: { id: true, email: true, name: true, role: true, createdAt: true }
      });
      return res.status(201).json({ user });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        return res.status(409).json({ error: 'email already exists' });
      }
      throw error;
    }
  }

  res.setHeader('Allow', 'GET, POST');
  return res.status(405).json({ message: 'Method not allowed' });
});
