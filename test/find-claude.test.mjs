import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, test } from 'node:test';

const shared = pathToFileURL(join(import.meta.dirname, '..', 'scripts', 'shared.mjs')).href;
const dir = mkdtempSync(join(tmpdir(), 'claude-setup-find-'));
after(() => rmSync(dir, { recursive: true, force: true }));

const fakeExe = (...parts) => {
  const exe = join(dir, ...parts, 'claude.exe');
  mkdirSync(join(exe, '..'), { recursive: true });
  writeFileSync(exe, '');
  return exe;
};

const findClaude = (env) => {
  const result = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', `import { findClaude } from '${shared}'; console.log(findClaude());`],
    { encoding: 'utf8', env: { ...(process.env.SystemRoot && { SystemRoot: process.env.SystemRoot }), PATH: '', ...env } },
  );
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
};

test('finds the desktop app CLI under APPDATA, newest version first', () => {
  const appData = join(dir, 'roaming');
  fakeExe('roaming', 'Claude', 'claude-code', '2.1.9', 'abc');
  const newest = fakeExe('roaming', 'Claude', 'claude-code', '2.1.10', 'def');
  assert.equal(findClaude({ APPDATA: appData, LOCALAPPDATA: join(dir, 'none') }), newest);
});

test('finds the CLI under LOCALAPPDATA Claude-Data profiles', () => {
  const exe = fakeExe('local', 'Claude-Data', 'profile', 'claude-code', '1.0.0', 'abc');
  assert.equal(findClaude({ APPDATA: join(dir, 'none'), LOCALAPPDATA: join(dir, 'local') }), exe);
});

test('returns null when nothing is installed', () => {
  assert.equal(findClaude({ APPDATA: join(dir, 'none'), LOCALAPPDATA: join(dir, 'none') }), 'null');
});
