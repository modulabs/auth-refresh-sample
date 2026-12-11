# auth-refresh-sample

리프레시 토큰 회전(refresh token rotation)이 들어 있는 작은 인증 API 샘플입니다.
Next.js(API Routes) + Prisma + SQLite로 만들어 있어서 DB 설치 없이 `npm install`만 하면 바로 돌아갑니다.

교재 『하네스 엔지니어링 with 클로드 코드』 11장(코드 리뷰 자동화 팀)의 실습 대상으로 쓸 수 있도록
"리프레시 토큰 엔드포인트"를 중심에 두고 만들었습니다. 이 저장소 자체에는 버그나 리뷰 에이전트가 들어 있지 않습니다.

## 무엇이 있나

| 메서드 | 경로 | 설명 | 인증 |
|---|---|---|---|
| POST | `/api/auth/login` | 이메일·비밀번호로 로그인 → 액세스·리프레시 토큰 발급 | 불필요 |
| POST | `/api/auth/refresh` | 리프레시 토큰을 새 토큰으로 교체(회전) | 리프레시 토큰 |
| POST | `/api/auth/logout` | 내 리프레시 토큰을 모두 폐기 | 액세스 토큰 |
| GET | `/api/auth/me` | 내 정보 | 액세스 토큰 |
| GET | `/api/users` | 사용자 목록. `?email=` 으로 한 명 조회 | 액세스 토큰 |
| POST | `/api/users` | 사용자 생성 | ADMIN |

- **액세스 토큰**: HS256 JWT, 15분.
- **리프레시 토큰**: 32바이트 난수, 14일. 한 번 쓰면 폐기되고 새 토큰을 줍니다.
- **재사용 탐지**: 폐기된 리프레시 토큰이 다시 쓰이면 그 사용자의 활성 토큰을 모두 폐기합니다.
- **비밀번호**: scrypt로 해시해 저장합니다.

## 시작하기

요구 사항: Node.js 20 이상.

```bash
npm install
cp .env.example .env          # JWT_SECRET 을 넣습니다 (32자 이상)
npm run db:push               # SQLite 파일에 테이블을 만듭니다
npm run db:seed               # 실습용 계정 3개를 넣습니다
npm run dev                   # http://localhost:3000
```

`.env` 를 만들지 않으면 로그인 요청 시 `JWT_SECRET must be set ...` 오류가 납니다.
이 샘플에는 실제 사용자 데이터가 없으니 연습용 값을 그대로 써도 됩니다.

### 실습용 계정

| 이메일 | 비밀번호 | 권한 |
|---|---|---|
| `admin@example.com` | `admin-pass-123` | ADMIN |
| `hong@example.com` | `hong-pass-123` | USER |
| `kim@example.com` | `kim-pass-123` | USER |

## 한 번에 돌려 보기

```bash
# 1) 로그인
curl -s -X POST localhost:3000/api/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"hong@example.com","password":"hong-pass-123"}'
# → {"accessToken":"...","refreshToken":"...","accessExpiresAt":...,"refreshExpiresAt":...}

# 2) 내 정보 (accessToken 을 넣습니다)
curl -s localhost:3000/api/auth/me -H "authorization: Bearer <accessToken>"

# 3) 리프레시 토큰 회전 (refreshToken 을 넣습니다)
curl -s -X POST localhost:3000/api/auth/refresh \
  -H 'content-type: application/json' \
  -d '{"refreshToken":"<refreshToken>"}'
# → 새 accessToken 과 새 refreshToken. 방금 쓴 refreshToken 은 폐기됩니다.

# 4) 폐기된 토큰을 다시 쓰면 거절됩니다
curl -s -X POST localhost:3000/api/auth/refresh \
  -H 'content-type: application/json' \
  -d '{"refreshToken":"<방금 쓴 refreshToken>"}'
# → {"error":"refresh token reuse detected"} (401)
```

## 명령어

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` / `npm start` | 프로덕션 빌드·실행 |
| `npm test` | 자동화 테스트 (JWT, 비밀번호, 리프레시 회전·재사용 탐지) |
| `npm run typecheck` | 타입 검사 |
| `npm run lint` | 린트 |
| `npm run db:push` | 스키마를 SQLite 에 적용 |
| `npm run db:seed` | 실습용 계정 입력 |
| `npm run db:studio` | Prisma Studio 로 DB 보기 |

## 디렉터리

```
prisma/
  schema.prisma        User, RefreshToken 모델
  seed.ts              실습용 계정
src/
  pages/api/auth/      login, refresh, logout, me
  pages/api/users/     사용자 목록·생성
  lib/jwt.ts           JWT 발급·검증
  lib/password.ts      scrypt 해시·검증
  lib/auth-guard.ts    액세스 토큰 확인 헬퍼
  lib/prisma.ts        Prisma 클라이언트
test/                  node:test 기반 테스트
docs/
  architecture.md      인증 흐름과 설계
  api.md               API 명세
  exercise.md          코드 리뷰 실습 안내
```

더 읽을거리: [설계 문서](docs/architecture.md) · [API 명세](docs/api.md) · [코드 리뷰 실습](docs/exercise.md)

## 라이선스

MIT. 교육 용도로 자유롭게 쓰세요.
