import { defineConfig } from 'oxfmt';
import ultracite from 'ultracite/oxfmt';

export default defineConfig({
  ...ultracite,
  // Vendored agent skills (.claude/skills symlinks into .agents).
  ignorePatterns: [...(ultracite.ignorePatterns ?? []), '.agents/**', '.claude/**', 'docs/**', 'skills-lock.json'],
  printWidth: 120,
  singleAttributePerLine: true,
  singleQuote: true,
});
