import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import { Script } from 'node:vm';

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

test('embedded scripts remain valid after inlining selector helpers', async () => {
  for (const [, source] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    assert.doesNotThrow(() => new Script(source));
  }
  const ui = await readFile(new URL('../ui.js', import.meta.url), 'utf8');
  const normalize = (s) => s.replaceAll('\r\n', '\n').replace(/^[\t ]+$/gm, '');
  assert.ok(normalize(html).includes(normalize(ui)));
});
