import { defineConfig } from 'oxlint';
import astro from 'ultracite/oxlint/astro';
import core from 'ultracite/oxlint/core';

export default defineConfig({
  extends: [core, astro],
  // Vendored agent skills (.claude/skills symlinks into .agents), and the asset generator: it calls a paid API,
  // so lint-driven rewrites of it could not be tested.
  ignorePatterns: [...(core.ignorePatterns ?? []), '.agents/**', '.claude/**', 'scripts/**'],
  rules: {
    // Arrows for one-liners and callbacks, declarations for longer functions that rely on hoisting.
    'func-style': 'off',
    'no-use-before-define': ['error', { functions: false }],
    // Short trailing comments give units and sources next to the number they explain.
    'no-inline-comments': 'off',
    'no-plusplus': 'off',
    // Grouping digits hides hex colours (0xff_7a_59).
    'unicorn/numeric-separators-style': 'off',
    'require-unicode-regexp': 'off',
    // CSS lengths ("16px") need parseFloat; Number() would give NaN.
    'unicorn/prefer-number-coercion': 'off',
    // Helpers stay next to the state of the createX() function that uses them.
    'unicorn/consistent-function-scoping': 'off',
    // Modules are camelCase, Astro components PascalCase.
    'unicorn/filename-case': ['error', { cases: { camelCase: true, kebabCase: true, pascalCase: true } }],
    // Key order is meaningful here: kites, patterns and crashes are listed on the page in data order.
    'sort-keys': 'off',
  },
  overrides: [
    {
      // The random number generator is bit arithmetic.
      files: ['src/sim/random.ts'],
      rules: { 'no-bitwise': 'off' },
    },
    {
      // Browser steps run one after the other on purpose.
      files: ['tests/**'],
      rules: { 'no-await-in-loop': 'off', 'typescript/no-non-null-assertion': 'off' },
    },
  ],
});
