#!/usr/bin/env node
/**
 * Fetches the article repository (ChibaYuki347/blog-content) into ./content.
 *
 * This is the local-development equivalent of the second `actions/checkout`
 * step in .github/workflows/deploy.yml. The content repo is deliberately NOT a
 * git submodule: article updates must never add commits to blog-app, so the
 * two release cycles stay fully separated.
 *
 * Idempotent, and works the same on Windows and Linux:
 *   - ./content missing        -> git clone --depth 1
 *   - ./content is a git repo  -> git pull --ff-only
 *   - ./content exists but is not a git repo -> abort with an explanation
 *
 * Usage:
 *   npm run content:pull
 *   npm run content:pull -- --branch some-branch
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const REPO_URL = process.env.CONTENT_REPO_URL ?? 'https://github.com/ChibaYuki347/blog-content';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = path.join(projectRoot, 'content');

function parseBranch() {
  const args = process.argv.slice(2);
  const index = args.findIndex((arg) => arg === '--branch' || arg === '-b');
  if (index !== -1 && args[index + 1]) return args[index + 1];
  const inline = args.find((arg) => arg.startsWith('--branch='));
  if (inline) return inline.slice('--branch='.length);
  return process.env.CONTENT_BRANCH ?? 'main';
}

/** Runs git with inherited stdio. `shell: false` keeps this safe and cross-platform. */
function git(args, cwd = projectRoot) {
  const result = spawnSync('git', args, { cwd, stdio: 'inherit', shell: false });
  if (result.error) {
    if (result.error.code === 'ENOENT') {
      fail('git was not found on PATH. Install Git and try again.');
    }
    fail(`Failed to run "git ${args.join(' ')}": ${result.error.message}`);
  }
  return result.status ?? 1;
}

function gitOutput(args, cwd) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8', shell: false });
  return result.status === 0 ? result.stdout.trim() : undefined;
}

function fail(message) {
  console.error(`\n[content:pull] ${message}\n`);
  process.exit(1);
}

const branch = parseBranch();

if (!fs.existsSync(contentDir)) {
  console.log(`[content:pull] Cloning ${REPO_URL} (${branch}) into ./content ...`);
  const status = git(['clone', '--depth', '1', '--branch', branch, REPO_URL, contentDir]);
  if (status !== 0) fail(`git clone exited with code ${status}.`);
} else if (!fs.statSync(contentDir).isDirectory()) {
  fail('./content exists but is not a directory. Remove it and re-run.');
} else if (!fs.existsSync(path.join(contentDir, '.git'))) {
  const entries = fs.readdirSync(contentDir);
  if (entries.length === 0) {
    fs.rmSync(contentDir, { recursive: true, force: true });
    console.log(`[content:pull] Cloning ${REPO_URL} (${branch}) into ./content ...`);
    const status = git(['clone', '--depth', '1', '--branch', branch, REPO_URL, contentDir]);
    if (status !== 0) fail(`git clone exited with code ${status}.`);
  } else {
    fail(
      './content exists but is not a git checkout.\n' +
        'It is probably a leftover local fixture. Move or delete it, then re-run.',
    );
  }
} else {
  const current = gitOutput(['rev-parse', '--abbrev-ref', 'HEAD'], contentDir);
  console.log(`[content:pull] Updating ./content (${current ?? 'unknown branch'}) ...`);

  let status = git(['fetch', '--depth', '1', 'origin', branch], contentDir);
  if (status !== 0) fail(`git fetch exited with code ${status}.`);

  // `reset --hard` rather than `pull --ff-only`: ./content is a build input,
  // never a place to author changes, so mirroring origin exactly is correct.
  status = git(['checkout', '-B', branch, `origin/${branch}`], contentDir);
  if (status !== 0) fail(`git checkout exited with code ${status}.`);

  status = git(['reset', '--hard', `origin/${branch}`], contentDir);
  if (status !== 0) fail(`git reset exited with code ${status}.`);
}

const head = gitOutput(['rev-parse', '--short', 'HEAD'], contentDir);
const postsDir = path.join(contentDir, 'posts');
const postCount = fs.existsSync(postsDir)
  ? fs.readdirSync(postsDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).length
  : 0;

console.log(
  `[content:pull] ./content is at ${head ?? 'unknown'} — ${postCount} post directory(ies).`,
);

if (postCount === 0) {
  console.warn(
    '[content:pull] Warning: no posts found. The site will build, but it will be empty.',
  );
}
