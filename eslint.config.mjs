import nextPlugin from '@next/eslint-plugin-next';
import tseslint from 'typescript-eslint';

// TypeScript 권장 규칙 + Next.js 규칙(API 라우트) + 프로젝트 규칙
export default tseslint.config(
  { ignores: ['node_modules/**', '.next/**', 'next-env.d.ts', 'prisma/dev.db*'] },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unused-vars': 'warn',
      'no-console': 'warn',
      eqeqeq: ['error', 'always'],
      'prefer-const': 'warn',
      '@typescript-eslint/no-explicit-any': 'warn'
    }
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { '@next/next': nextPlugin },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      '@next/next/no-html-link-for-pages': 'off'
    }
  }
);
