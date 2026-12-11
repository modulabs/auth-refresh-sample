# 설계 문서

## 목표

짧고 읽기 쉬운 코드로 **리프레시 토큰 회전**과 **재사용 탐지**를 보여 주는 것.
프로덕션 인증 시스템을 그대로 옮긴 게 아니라, 코드 리뷰 실습의 대상이 될 만큼은 현실적으로 만든 샘플입니다.

## 전체 흐름

```
클라이언트                       서버                          DB (SQLite)
   │  POST /api/auth/login         │                              │
   │  { email, password }          │                              │
   │──────────────────────────────▶│  사용자 조회 · scrypt 검증    │
   │                               │─────────────────────────────▶│
   │                               │  RefreshToken 행 생성         │
   │◀──────────────────────────────│  { accessToken, refreshToken }│
   │                               │                              │
   │  GET /api/auth/me             │                              │
   │  Authorization: Bearer <AT>   │  JWT 서명·만료 확인(세션 없음) │
   │──────────────────────────────▶│                              │
   │◀──────────────────────────────│  { user }                    │
   │                               │                              │
   │  POST /api/auth/refresh       │                              │
   │  { refreshToken }             │                              │
   │──────────────────────────────▶│  토큰 행 조회                  │
   │                               │  - 없음             → 401     │
   │                               │  - 폐기됨(revokedAt) → 재사용! │
   │                               │      그 사용자 토큰 전부 폐기   │
   │                               │  - 만료             → 401     │
   │                               │  - 유효             → 회전      │
   │                               │    옛 행 revokedAt, 새 행 생성 │
   │◀─────────────────────────────────  새 AT + 새 RT            │
```

## 토큰

| | 액세스 토큰 | 리프레시 토큰 |
|---|---|---|
| 형식 | HS256 JWT | 32바이트 난수(base64url) |
| 수명 | 15분 | 14일 |
| 저장 | 서버에 저장하지 않음 | `RefreshToken` 테이블에 저장 |
| 검증 | 서명 + `exp` | DB 조회 + `revokedAt`/`expiresAt` |

액세스 토큰은 상태가 없어서 DB 조회 없이 검증합니다. 대신 서버에서 즉시 무효화할 수 없습니다.
짧은 수명(15분)이 그 차이를 메우는 장치입니다. 즉시 차단이 필요하면 리프레시 토큰을 폐기해
새 액세스 토큰 발급을 막습니다.

## 리프레시 토큰 회전과 재사용 탐지

`src/pages/api/auth/refresh.ts` 의 `rotateRefreshToken` 이 핵심입니다.

1. **회전**: 유효한 토큰이 오면 그 행에 `revokedAt`을 적고 새 행을 만듭니다. 한 토큰은 한 번만 쓸 수 있습니다.
2. **재사용 탐지**: `revokedAt`이 있는 토큰이 다시 오면 그 토큰이 유출됐다고 봅니다.
   해당 행에 `reusedAt`을 적고, **같은 사용자의 활성 토큰을 모두 폐기**합니다.
   그러면 정당한 사용자는 다시 로그인해야 하고, 공격자도 어떤 토큰도 쓸 수 없습니다.

이 탐지가 제대로 동작하려면 클라이언트가 "쓴 토큰을 버리고 새 토큰으로 교체"를 확실히 해야 합니다.
여러 탭이 동시에 refresh 를 호출하면 먼저 온 요청이 회전시키고 나중 요청이 재사용으로 판정될 수 있습니다.
실제 서비스라면 짧은 유예 시간(예: 10초)을 두거나 요청 직렬화가 필요합니다. 이 샘플에는 없습니다.

## 비밀번호

`scrypt`(N=16384, r=8, p=1)로 해시하고 16바이트 솔트를 씁니다.
저장 형식은 `scrypt$N$r$p$<salt>$<hash>`라서 나중에 비용 매개변수를 올려도 옛 해시를 검증할 수 있습니다.
비교는 `crypto.timingSafeEqual`을 씁니다.

로그인은 존재하지 않는 계정에도 더미 해시로 검증을 한 번 수행합니다. 계정이 있는지 없는지
응답 시간으로 가려내는 것을 막기 위해서입니다.

## 보호된 API

`src/lib/auth-guard.ts` 의 `withAuth` 가 `Authorization: Bearer` 헤더를 검증하고
사용자 정보를 핸들러에 넘깁니다. 실패하면 `401` 과 `WWW-Authenticate: Bearer`를 돌려줍니다.
관리자 전용 기능은 핸들러 안에서 `me.role === 'ADMIN'`을 확인합니다.

## 데이터 모델

```
User          id, email(unique), name, passwordHash, role, createdAt, updatedAt
RefreshToken  id, token(unique), userId → User, expiresAt, revokedAt?, reusedAt?, createdAt
```

`RefreshToken.userId`에는 `onDelete: Cascade`가 걸려 있어 사용자가 지워지면 토큰도 함께 지워집니다.
`userId`에 인덱스가 있어 "이 사용자의 활성 토큰" 조회와 일괄 폐기가 빠릅니다.

## 파일과 역할

| 파일 | 역할 |
|---|---|
| `src/pages/api/auth/login.ts` | 로그인, 토큰 발급 |
| `src/pages/api/auth/refresh.ts` | 회전·재사용 탐지 (`rotateRefreshToken`) |
| `src/pages/api/auth/logout.ts` | 내 토큰 전부 폐기 |
| `src/pages/api/auth/me.ts` | 내 정보 |
| `src/pages/api/users/index.ts` | 사용자 목록·조회·생성 |
| `src/lib/jwt.ts` | JWT 발급·검증, Bearer 파싱 |
| `src/lib/password.ts` | scrypt 해시·검증 |
| `src/lib/auth-guard.ts` | 인증 헬퍼 |
| `src/lib/prisma.ts` | Prisma 클라이언트 (SQLite driver adapter) |

`rotateRefreshToken(raw, db)`는 DB 클라이언트를 선택 인자로 받습니다. 운영 코드는 기본값을 쓰고,
테스트는 인메모리 DB를 넘겨 실제 파일과 격리합니다.

## 테스트

`npm test`는 `node:test`로 돕니다.

| 파일 | 범위 |
|---|---|
| `test/jwt.test.mts` | 발급·검증, 서명·내용 변조, 만료, 형식 오류, Bearer 파싱 |
| `test/password.test.mts` | 솔트, 형식, 정답·오답, 형식이 다른 저장값 |
| `test/refresh.test.mts` | 입력 누락, 알 수 없는 토큰, 회전, 만료, 재사용 탐지 |

## 이 샘플에 없는 것

- 속도 제한(rate limit), 계정 잠금
- 보안 쿠키 저장(토큰은 JSON 본문으로만 주고받습니다)
- 리프레시 토큰 해시 저장, 기기·IP 기록
- 이메일 인증, 비밀번호 재설정
- 다중 탭에서의 동시 refresh 처리

실습에서 이 항목들을 PR로 추가해 보면 좋은 리뷰 거리가 됩니다. [exercise.md](exercise.md)를 보세요.
