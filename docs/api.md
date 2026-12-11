# API 명세

기본 주소: `http://localhost:3000`. 모든 응답은 JSON입니다.
성공 응답과 오류 응답의 형태가 다릅니다.

- 성공: endpoint별 본문 (아래 참고)
- 오류: `{ "error": "..." }` 또는 `{ "message": "..." }` — `message`는 요청 형식 오류(400류), `error`는 인증·권한·충돌류

공통 상태 코드

| 코드 | 뜻 |
|---|---|
| 400 | 요청 본문이 잘못됨 |
| 401 | 인증 실패(토큰 없음·무효·만료·재사용) |
| 403 | 권한 없음(ADMIN 전용 기능을 USER가 호출) |
| 404 | 찾을 수 없음 |
| 405 | 지원하지 않는 메서드 (`Allow` 헤더에 가능한 메서드) |
| 409 | 중복(이미 있는 이메일) |
| 413 | 요청 본문이 너무 큼 |

---

## POST /api/auth/login

로그인해서 토큰 한 쌍을 받습니다.

**요청**

```json
{ "email": "hong@example.com", "password": "hong-pass-123" }
```

**응답 200**

```json
{
  "accessToken": "eyJhbGciOiJIUzI1NiIs...",
  "refreshToken": "q3L8...",
  "accessExpiresAt": 1796973085,
  "refreshExpiresAt": 1798182685
}
```

`*ExpiresAt`은 유닉스 초 단위입니다.

| 코드 | 조건 | 본문 |
|---|---|---|
| 400 | `email` 또는 `password`가 없음 | `{ "message": "email and password are required" }` |
| 401 | 계정이 없거나 비밀번호가 틀림 | `{ "error": "invalid email or password" }` |

계정이 없을 때와 비밀번호가 틀릴 때 같은 응답을 돌려줍니다(계정 열거 방지).

---

## POST /api/auth/refresh

리프레시 토큰을 새 토큰 한 쌍으로 교체합니다. **한 리프레시 토큰은 한 번만 쓸 수 있습니다.**

**요청**

```json
{ "refreshToken": "q3L8..." }
```

**응답 200** — `login` 과 같은 형태. 단, `refreshToken`은 새 값입니다.

| 코드 | 조건 | 본문 |
|---|---|---|
| 400 | `refreshToken`이 없음 | `{ "error": "refreshToken is required" }` |
| 401 | 등록되지 않은 토큰 | `{ "error": "invalid refresh token" }` |
| 401 | 만료된 토큰 | `{ "error": "refresh token expired" }` |
| 401 | 이미 쓴(폐기된) 토큰을 재사용 | `{ "error": "refresh token reuse detected" }` |

**재사용 탐지**: 마지막 경우(401 reuse detected)가 반환되면, 그 사용자의 활성 리프레시 토큰이 **모두** 폐기됩니다.
이후 그 사용자는 어떤 리프레시 토큰으로도 갱신할 수 없고 다시 로그인해야 합니다.

---

## POST /api/auth/logout

내 리프레시 토큰을 전부 폐기합니다. 액세스 토큰 자체는 만료까지 유효합니다(짧게 15분).

**요청** — 본문 없음. 헤더에 액세스 토큰.

```
Authorization: Bearer <accessToken>
```

**응답 200**

```json
{ "revoked": 2 }
```

| 코드 | 조건 |
|---|---|
| 401 | 액세스 토큰이 없거나 무효 |

---

## GET /api/auth/me

내 정보를 가져옵니다.

**요청** — 헤더에 액세스 토큰.

**응답 200**

```json
{ "user": { "id": "cmx...", "email": "hong@example.com", "name": "홍길동", "role": "USER" } }
```

| 코드 | 조건 |
|---|---|
| 401 | 액세스 토큰이 없거나 무효 |

---

## GET /api/users

사용자 목록입니다. 액세스 토큰이 필요합니다(USER도 가능).

**응답 200**

```json
{ "users": [ { "id": "cmx...", "email": "...", "name": "...", "role": "USER", "createdAt": "2026-12-11T06:55:45.973Z" } ] }
```

### GET /api/users?email={email}

이메일로 한 명을 찾습니다.

**응답 200** — 단건은 `{ user }` 로 감쌉니다.

```json
{ "user": { "id": "cmx...", "email": "kim@example.com", "name": "김철수", "role": "USER", "createdAt": "..." } }
```

| 코드 | 조건 |
|---|---|
| 404 | 그 이메일의 사용자가 없음 |

> 목록은 `{ users: [...] }`, 단건은 `{ user: {...} }` 입니다. 클라이언트에서 실수하기 쉬운 부분입니다.

---

## POST /api/users

사용자를 만듭니다. **ADMIN만** 가능합니다.

**요청**

```json
{ "email": "new@example.com", "name": "새사용자", "password": "password-123", "role": "USER" }
```

`name`과 `role`은 생략할 수 있습니다(`role` 기본값 `USER`). `password`는 8자 이상이어야 합니다.

**응답 201**

```json
{ "user": { "id": "cmx...", "email": "new@example.com", "name": "새사용자", "role": "USER", "createdAt": "..." } }
```

| 코드 | 조건 | 본문 |
|---|---|---|
| 400 | `email` 또는 `password` 없음 | `{ "message": "email and password are required" }` |
| 400 | 비밀번호가 8자 미만 | `{ "message": "password must be at least 8 characters" }` |
| 403 | USER 권한으로 호출 | `{ "error": "admin only" }` |
| 409 | 이미 있는 이메일 | `{ "error": "email already exists" }` |

응답에 `passwordHash`는 포함되지 않습니다.

---

## 공통: 인증 방식

보호된 API는 `Authorization: Bearer <accessToken>` 헤더를 씁니다. 실패 시 `401`과 함께
`WWW-Authenticate: Bearer` 헤더를 돌려줍니다.

```bash
curl localhost:3000/api/auth/me -H "authorization: Bearer <accessToken>"
```

## 공통: CORS·쿠키

이 샘플은 CORS 헤더와 쿠키를 다루지 않습니다. 브라우저에서 직접 호출하려면 CORS 설정을 덧붙여야 합니다.
curl 이나 테스트 코드에서 호출하는 것을 전제로 합니다.
