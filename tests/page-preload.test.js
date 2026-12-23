'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const page = require('../labs').find((lab) => lab.id === 'page');
const run = (...args) => page.run(args);

test('2025 年第 26 题 · 初态不计入访问次数，前四次命中，全程六次缺页', () => {
  const frames = run('0 1 2 0 5 1 4 3 0 2 3 2 0', 3, 'LRU', '无', '0 1 2');
  assert.equal(frames.length, 13);
  assert.deepEqual(frames.map((s) => s.faults), [0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 6, 6, 6]);
  assert.deepEqual(frames[0].head.slice(0, 3), ['访问', '初态', '0']);
  assert.deepEqual(frames[0].rows.map((r) => r[1]), [0, 1, 2, '—']);
  assert.match(frames[3].detail.join(''), /1 → 2 → 0/);
  assert.deepEqual(frames[4].pages, [0, 5, 2]);
  assert.equal(frames.at(-1).backs, 0);
  frames.forEach((s, i) => assert.equal(s.column, i + 2));
});

test('省略预装参数等价于空框启动，原有访问列位置保持不变', () => {
  for (const mode of page.fields[2][2]) {
    const frames = run('1 2 1', 2, mode, '无');
    assert.deepEqual(frames, run('1 2 1', 2, mode, '无', '无'));
    assert.equal(frames[0].column, 1);
    assert.equal(frames[0].faults, 1);
  }
});

test('预装不满时先用空框，命中改变 LRU 顺序，FIFO 仍按装入顺序淘汰', () => {
  for (const mode of ['FIFO', 'LRU']) {
    const frames = run('4 7 3', 3, mode, '无', '4，2');
    assert.deepEqual(frames[0].pages, [4, 2, '·']);
    assert.deepEqual(frames[1].pages, [4, 2, 7]);
    assert.deepEqual(frames[2].pages, mode === 'FIFO' ? [3, 2, 7] : [4, 3, 7]);
    assert.deepEqual(run('9', 2, mode, '无', '7 2')[0].pages, [9, 2]);
  }
});

test('Clock 预装页访问位初始为 0，OPT 按未来使用顺序选择牺牲页', () => {
  for (const mode of ['Clock', '改进 Clock']) {
    const frames = run('1 3', 2, mode, '无', '1 2');
    assert.match(frames[0].detail.join(''), /操作后访问位 10/);
    assert.deepEqual(frames[1].pages, [1, 3]);
  }
  assert.deepEqual(run('3 1 2', 2, 'OPT', '无', '1 2')[0].pages, [1, 3]);
});

test('写命中预装页只置脏，淘汰时才写回一次', () => {
  const [hit, miss] = run('1 3', 2, 'FIFO', '1', '1 2');
  assert.deepEqual([hit.faults, hit.backs], [0, 0]);
  assert.equal(hit.rows[0][hit.column], '1*');
  assert.deepEqual([miss.faults, miss.backs], [1, 1]);
  assert.deepEqual(miss.pages, [3, 2]);
});

test('拒绝预装页重复、超出页框数及非法页号', () => {
  for (const text of ['2 2', '1 2 3', '-1', '100', '2.5']) {
    assert.throws(() => run('1', 2, 'LRU', '无', text), /预装页号/);
  }
});
