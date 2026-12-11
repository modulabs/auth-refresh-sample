import { withAuth } from '@/lib/auth-guard';

export default withAuth(async (_req, res, user) => {
  return res.status(200).json({ user });
});
