module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  parserOptions: {
    project: './tsconfig.json',
    tsconfigRootDir: __dirname,
  },
  plugins: ['@typescript-eslint', 'prettier'],
  extends: [
    'next/core-web-vitals',
    'plugin:@typescript-eslint/recommended',
    'plugin:prettier/recommended',
  ],
  rules: {
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/consistent-type-imports': 'warn',
    'prettier/prettier': 'warn',
  },
  ignorePatterns: [
    '.eslintrc.cjs',
    'jest.config.ts',
    'jest.integration.config.ts',
    'scripts/**/*.mjs',
    'prisma/**/*.prisma',
  ],
};
