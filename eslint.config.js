import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', 'coverage/', 'playwright-report/', 'docs/'] },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.browser } },
    rules: {
      'no-unused-vars': [
        'error',
        {
          varsIgnorePattern: '^_',
          argsIgnorePattern: '^_',
          destructuredArrayIgnorePattern: '^_',
          ignoreRestSiblings: true,
        },
      ],
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },
  {
    // RNF09: páginas e componentes só chegam aos dados por services/.
    files: ['src/pages/**/*.js', 'src/components/**/*.js'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [{ group: ['**/api/*', '**/api'], message: 'Use um service em src/services/ (RNF09).' }],
        },
      ],
    },
  },
  { files: ['tests/**/*.js', '*.config.js'], languageOptions: { globals: { ...globals.node } } },
];
