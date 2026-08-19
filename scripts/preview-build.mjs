#!/usr/bin/env node
/**
 * Builds the site in preview mode, targeting the temporary GitHub Pages URL
 * (https://chibayuki347.github.io/blog-app/) instead of the custom domain.
 *
 * Exists so `PAGES_PREVIEW=true` can be set identically on Windows and Linux —
 * `PAGES_PREVIEW=true astro build` is not valid PowerShell syntax.
 *
 *   npm run preview:build     # build with base /blog-app
 *   npm run preview:serve     # build, then serve it locally
 */

import { spawnSync } from 'node:child_process';
import process from 'node:process';

const args = process.argv.slice(2);
const command = args.length > 0 ? args : ['build'];

const result = spawnSync('npx', ['astro', ...command], {
  stdio: 'inherit',
  shell: true,
  env: { ...process.env, PAGES_PREVIEW: 'true' },
});

if (result.error) {
  console.error(`[preview] Failed to run "astro ${command.join(' ')}": ${result.error.message}`);
  process.exit(1);
}

process.exit(result.status ?? 1);
