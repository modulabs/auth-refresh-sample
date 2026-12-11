# 기여하기

학생 실습용 저장소입니다. 수정 제안은 언제나 환영합니다.

## 버그 제보

재현 방법, 기대한 동작, 실제 동작, `npm test` 출력을 함께 적어 이슈로 올려 주세요.

## PR 보내기

1. 저장소를 포크하고 `feature/<이름>` 브랜치를 만듭니다.
2. 한 PR은 **한 가지 일**만 합니다.
3. 바꾼 동작에는 **테스트**를 붙입니다.
4. 보내기 전에 아래가 모두 통과하는지 확인합니다.

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

5. PR 설명에 **무엇을 왜 바꿨는지**, **어떻게 확인했는지**를 씁니다.

CI가 같은 검사를 돌립니다(`.github/workflows/ci.yml`).

## 코드 스타일

- TypeScript 엄격 모드, ESLint 규칙을 따릅니다.
- API 응답 형태는 [`docs/api.md`](docs/api.md)와 맞춥니다. 바꾸면 문서도 같이 고칩니다.
- 설계가 달라지면 [`docs/architecture.md`](docs/architecture.md)도 같이 고칩니다.
