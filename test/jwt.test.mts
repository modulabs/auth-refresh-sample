import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readBearerToken, signAccessToken, verifyAccessToken } from '../src/lib/jwt.ts';

process.env.JWT_SECRET ??= 'test-secret-test-secret-test-secret-1234';

const payload = { sub: 'user_1', email: 'hong@example.com', role: 'USER' };

test('발급한 액세스 토큰은 검증을 통과하고 원래 내용을 돌려준다', () => {
  const { token } = signAccessToken(payload);
  assert.deepEqual(verifyAccessToken(token), payload);
});

test('서명이 바뀐 토큰은 거절한다', () => {
  const { token } = signAccessToken(payload);
  const [header, , signature] = token.split('.');
  const tampered = (signature![0] === 'A' ? 'B' : 'A') + signature!.slice(1);
  assert.equal(verifyAccessToken(`${header}.${token.split('.')[1]}.${tampered}`), null);
});

test('내용이 바뀐 토큰은 거절한다', () => {
  const { token } = signAccessToken(payload);
  const [header, , signature] = token.split('.');
  const forged = Buffer.from(JSON.stringify({ ...payload, role: 'ADMIN' })).toString('base64url');
  assert.equal(verifyAccessToken(`${header}.${forged}.${signature}`), null);
});

test('형식이 다른 입력은 오류 없이 거절한다', () => {
  assert.equal(verifyAccessToken(''), null);
  assert.equal(verifyAccessToken('a.b'), null);
  assert.equal(verifyAccessToken('a.b.c.d'), null);
});

test('만료된 토큰은 거절한다', () => {
  const { token } = signAccessToken(payload); // 수명 15분
  const realNow = Date.now;
  try {
    Date.now = () => realNow() + 16 * 60 * 1000; // 16분 뒤
    assert.equal(verifyAccessToken(token), null);
  } finally {
    Date.now = realNow;
  }
});

test('Bearer 헤더에서 토큰을 꺼낸다', () => {
  assert.equal(readBearerToken('Bearer abc'), 'abc');
  assert.equal(readBearerToken('Bearer   abc  '), 'abc');
  assert.equal(readBearerToken('Basic abc'), null);
  assert.equal(readBearerToken('Bearer '), null);
  assert.equal(readBearerToken(undefined), null);
});
