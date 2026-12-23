import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import test from 'node:test';

const run = spawnSync(process.execPath, ['build-offline.mjs'], { encoding: 'utf8' });
assert.equal(run.status, 0, run.stderr || run.stdout);
const html = await readFile(new URL('../CS408Lab.html', import.meta.url), 'utf8');

test('offline build embeds the app assets and all source scripts', async () => {
  assert.match(html, /<style>[\s\S]*:root/);
  assert.match(html, /data:image\/svg\+xml;base64,/);
  assert.doesNotMatch(html, /<script defer src=/);
  assert.doesNotMatch(html, /<link rel="stylesheet" href=/);
  assert.equal((html.match(/<script>/g) || []).length, 20);
  assert.match(html, /历年真题/);
  assert.match(html, /CS408/);
});
