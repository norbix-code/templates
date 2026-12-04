import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { '@': '/src' },
  },
  // Automatic JSX runtime for component tests (*.test.tsx, jsdom per file).
  // (Vitest 5 builds with oxc; the old esbuild option is ignored there.)
  oxc: { jsx: { runtime: 'automatic' } },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}', 'app/**/*.test.{ts,tsx}'],
  },
});
