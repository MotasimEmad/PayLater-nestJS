/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  // Tests live under test/; avoid scanning src/ for suites (still transforms imports).
  roots: ['<rootDir>/test'],
  testMatch: ['**/*.spec.ts', '**/*.test.ts'],
  clearMocks: true,
  collectCoverageFrom: ['src/**/*.ts', '!src/index.ts'],
  // Lower peak memory: one worker + lighter ts-jest (no full program type-check).
  maxWorkers: 1,
  transform: {
    '^.+\\.tsx?$': [
      'ts-jest',
      {
        tsconfig: {
          isolatedModules: true,
          sourceMap: false,
          declaration: false,
          declarationMap: false,
        },
      },
    ],
  },
};
