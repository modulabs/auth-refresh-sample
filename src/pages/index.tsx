import Head from 'next/head';

const endpoints = [
  { method: 'POST', path: '/api/auth/login', note: '로그인 — 액세스·리프레시 토큰 발급' },
  { method: 'POST', path: '/api/auth/refresh', note: '리프레시 토큰 회전' },
  { method: 'POST', path: '/api/auth/logout', note: '이 사용자의 리프레시 토큰 모두 폐기' },
  { method: 'GET', path: '/api/auth/me', note: '내 정보 (액세스 토큰 필요)' },
  { method: 'GET', path: '/api/users', note: '사용자 목록 · ?email= 단건 (액세스 토큰 필요)' },
  { method: 'POST', path: '/api/users', note: '사용자 생성 (ADMIN만)' }
];

export default function Home() {
  return (
    <main style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 720, margin: '40px auto', padding: '0 20px', lineHeight: 1.6 }}>
      <Head>
        <title>auth-refresh-sample</title>
      </Head>
      <h1>auth-refresh-sample</h1>
      <p>리프레시 토큰 인증 샘플 API. 자세한 사용법은 README.md를 보세요.</p>
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '8px' }}>Method</th>
            <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '8px' }}>Path</th>
            <th style={{ textAlign: 'left', borderBottom: '2px solid #ddd', padding: '8px' }}>설명</th>
          </tr>
        </thead>
        <tbody>
          {endpoints.map((endpoint) => (
            <tr key={endpoint.path + endpoint.method}>
              <td style={{ borderBottom: '1px solid #eee', padding: '8px' }}>{endpoint.method}</td>
              <td style={{ borderBottom: '1px solid #eee', padding: '8px' }}>
                <code>{endpoint.path}</code>
              </td>
              <td style={{ borderBottom: '1px solid #eee', padding: '8px' }}>{endpoint.note}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
}
