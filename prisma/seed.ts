/* eslint-disable no-console -- 시드 스크립트의 진행 출력 */
import { PrismaBetterSQLite3 } from '@prisma/adapter-better-sqlite3';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/lib/password';

const prisma = new PrismaClient({ adapter: new PrismaBetterSQLite3({ url: 'file:./prisma/dev.db' }) });

/** 실습용 계정. 비밀번호는 데모용이며 운영에서는 쓰면 안 됩니다. */
const accounts = [
  { email: 'admin@example.com', name: '관리자', password: 'admin-pass-123', role: 'ADMIN' as const },
  { email: 'hong@example.com', name: '홍길동', password: 'hong-pass-123', role: 'USER' as const },
  { email: 'kim@example.com', name: '김철수', password: 'kim-pass-123', role: 'USER' as const }
];

async function main() {
  for (const account of accounts) {
    const { password, ...fields } = account;
    await prisma.user.upsert({
      where: { email: fields.email },
      update: { name: fields.name, role: fields.role, passwordHash: hashPassword(password) },
      create: { ...fields, passwordHash: hashPassword(password) }
    });
  }
  console.log(`Seeded ${accounts.length} users:`);
  for (const account of accounts) console.log(`  ${account.email} / ${account.password} (${account.role})`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
