import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { PrismaClient } from '@prisma/client';
import { PrismaBetterSQLite3 } from '@prisma/adapter-better-sqlite3';
import { rotateRefreshToken } from '../src/pages/api/auth/refresh.ts';

process.env.JWT_SECRET ??= 'test-secret-test-secret-test-secret-1234';

// 테스트용 인메모리 DB. rotateRefreshToken 의 두 번째 인자로 넘겨 운영 DB와 격리한다.
const testPrisma = new PrismaClient({ adapter: new PrismaBetterSQLite3({ url: ':memory:' }) });

let userId = '';

const SCHEMA_SQL = `
CREATE TABLE "User" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "email" TEXT NOT NULL,
  "name" TEXT,
  "passwordHash" TEXT NOT NULL,
  "role" TEXT NOT NULL DEFAULT 'USER',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE TABLE "RefreshToken" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "token" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "expiresAt" DATETIME NOT NULL,
  "revokedAt" DATETIME,
  "reusedAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RefreshToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "RefreshToken_token_key" ON "RefreshToken"("token");
CREATE INDEX "RefreshToken_userId_idx" ON "RefreshToken"("userId");
`;

before(async () => {
  // 인메모리 DB에는 테이블이 없으므로 prisma/schema.prisma 와 같은 구조를 만든다.
  for (const statement of SCHEMA_SQL.split(';').map((sql) => sql.trim()).filter(Boolean)) {
    await testPrisma.$executeRawUnsafe(statement);
  }
  await testPrisma.refreshToken.deleteMany();
  await testPrisma.user.deleteMany();
  userId = (await testPrisma.user.create({ data: { email: 'hong@example.com', passwordHash: 'x', role: 'USER' } })).id;
});

after(async () => {
  await testPrisma.$disconnect();
});

test('refreshToken이 없으면 400', async () => {
  assert.deepEqual(await rotateRefreshToken(undefined, testPrisma), { ok: false, status: 400, message: 'refreshToken is required' });
  assert.deepEqual(await rotateRefreshToken('', testPrisma), { ok: false, status: 400, message: 'refreshToken is required' });
});

test('모르는 토큰이면 401', async () => {
  const result = await rotateRefreshToken('no-such-token', testPrisma);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.status, 401);
});

test('유효한 토큰은 새 토큰 한 쌍으로 바뀐다(회전)', async () => {
  const created = await testPrisma.refreshToken.create({
    data: { token: 'rt-first', userId, expiresAt: new Date(Date.now() + 60_000) }
  });

  const result = await rotateRefreshToken('rt-first', testPrisma);
  assert.equal(result.ok, true);
  if (!result.ok) return;

  assert.equal(result.userId, userId);
  assert.notEqual(result.refreshToken, 'rt-first');
  assert.ok(result.accessToken.length > 20);

  const old = await testPrisma.refreshToken.findUniqueOrThrow({ where: { id: created.id } });
  assert.ok(old.revokedAt, '쓴 토큰은 폐기되어야 한다');

  const next = await testPrisma.refreshToken.findUniqueOrThrow({ where: { token: result.refreshToken } });
  assert.equal(next.userId, userId);
  assert.equal(next.revokedAt, null);
});

test('만료된 토큰은 401이고 폐기된다', async () => {
  const created = await testPrisma.refreshToken.create({
    data: { token: 'rt-expired', userId, expiresAt: new Date(Date.now() - 1_000) }
  });
  const result = await rotateRefreshToken('rt-expired', testPrisma);
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.message, 'refresh token expired');
  assert.ok((await testPrisma.refreshToken.findUniqueOrThrow({ where: { id: created.id } })).revokedAt);
});

test('폐기된 토큰을 다시 쓰면 그 사용자의 활성 토큰을 모두 폐기한다(재사용 탐지)', async () => {
  const active = await testPrisma.refreshToken.create({
    data: { token: 'rt-active', userId, expiresAt: new Date(Date.now() + 60_000) }
  });
  const stolen = await testPrisma.refreshToken.create({
    data: { token: 'rt-stolen', userId, expiresAt: new Date(Date.now() + 60_000) }
  });

  const first = await rotateRefreshToken('rt-stolen', testPrisma);
  assert.equal(first.ok, true);

  const reuse = await rotateRefreshToken('rt-stolen', testPrisma);
  assert.equal(reuse.ok, false);
  if (!reuse.ok) assert.equal(reuse.message, 'refresh token reuse detected');

  const stolenRow = await testPrisma.refreshToken.findUniqueOrThrow({ where: { id: stolen.id } });
  assert.ok(stolenRow.reusedAt, '재사용 사실이 기록되어야 한다');
  assert.ok((await testPrisma.refreshToken.findUniqueOrThrow({ where: { id: active.id } })).revokedAt, '다른 활성 토큰도 폐기되어야 한다');
});
