// @ts-check
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  // GitHub Pages serve em /<repo>/; local e preview usam a raiz.
  base: mode === 'production' ? (process.env.VITE_BASE ?? './') : '/',
  build: { target: 'es2022' },
  test: {
    environment: 'jsdom',
    include: ['tests/unit/**/*.test.js'],
    coverage: {
      include: ['src/services/**', 'src/utils/**'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
}));
