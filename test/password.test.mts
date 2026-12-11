import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hashPassword, verifyPassword } from '../src/lib/password.ts';

test('같은 비밀번호도 매번 다른 해시가 나온다(솔트)', () => {
  assert.notEqual(hashPassword('secret-123'), hashPassword('secret-123'));
});

test('해시 형식은 scrypt$N$r$p$salt$hash 이다', () => {
  const parts = hashPassword('secret-123').split('$');
  assert.equal(parts.length, 6);
  assert.equal(parts[0], 'scrypt');
});

test('맞는 비밀번호는 통과하고 틀린 비밀번호는 거절한다', () => {
  const stored = hashPassword('secret-123');
  assert.equal(verifyPassword('secret-123', stored), true);
  assert.equal(verifyPassword('secret-124', stored), false);
});

test('형식이 다른 저장값은 오류 없이 거절한다', () => {
  assert.equal(verifyPassword('secret-123', ''), false);
  assert.equal(verifyPassword('secret-123', 'plain-text'), false);
});
