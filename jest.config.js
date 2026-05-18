/** @type {import('jest').Config} */
export default {
  testEnvironment: 'node',
  transform: {},
  moduleFileExtensions: ['js', 'mjs'],
  testMatch: ['**/tests/**/*.test.js'],
  verbose: true,
  injectGlobals: true,
  roots: ['<rootDir>'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\.js$': '$1'
  }
};