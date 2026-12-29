/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['<rootDir>/test/**/*.test.ts'],
  // Workflow tests start a local Temporal server and wait for real timeouts (up to ~6s).
  testTimeout: 60000,
};
