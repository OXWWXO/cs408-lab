'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const labs = require('../labs');
require('../os')(labs);
const get = (id) => labs.find((l) => l.id === id);
const run = (id, ...args) => get(id).run(args);
const end = (...args) => run(...args).at(-1);
const allCases = (id) => get(id).lesson.cases.map((c) => end(id, ...c.values));
const ids = ['syscall', 'schedule', 'bank', 'buffer', 'page', 'inode', 'disk'];

test('操作系统七个实验的全部案例与各下拉选项可独立执行', () => {
  for (const id of ids) {
    const { lesson, fields, run } = get(id);
    assert.ok(lesson.cases.length >= 3 && lesson.method && lesson.pitfall);
    for (const c of lesson.cases) {
      assert.ok(c.question && c.solution && c.name);
      assert.equal(c.values.length, fields.length);
      const frames = run(c.values);
      assert.ok(frames.length);
      for (const f of frames) assert.ok(f.note && f.title && f.type && f.detail.length, id + c.name);
    }
    for (const [i, f] of fields.entries())
      if (Array.isArray(f[2]))
        for (const choice of f[2]) {
          const args = fields.map((field) => field[1]);
          args[i] = choice;
          assert.ok(run(args).length);
        }
  }
});
test('系统调用 · 模式切换、短读、设备中断、EAGAIN、EBADF 与 EOF', () => {
  const results = allCases('syscall');
  assert.deepEqual(
    results.map((s) => s.result),
    ['600', '4096', '-1 / EAGAIN', '-1 / EBADF', '0'],
  );
  assert.deepEqual(
    results.map((s) => s.switches),
    [0, 2, 0, 0, 0],
  );
  const wait = run('syscall', '需等待设备', 128, 16, '运行空闲线程');
  assert.deepEqual(wait.map((s) => s.rows[0].values[2]).slice(4, 7), ['阻塞', '就绪', '运行']);
});
test('调度 · 事件边界、响应比、同优先级不抢占与三级反馈', () => {
  const results = allCases('schedule');
  assert.deepEqual(
    results.map((s) => s.done),
    [
      [14, 7, 4],
      [5, 3],
      [9, 4, 5],
      [8, 4],
      [6, 11, 13],
    ],
  );
  assert.deepEqual(results[0].wait, [6, 2, 0]);
  assert.deepEqual(results[1].response, [0, 0]);
  assert.deepEqual(results[3].segments, [
    ['P0', 0, 2],
    ['P0', 2, 3],
    ['P1', 3, 4],
    ['P0', 4, 7],
    ['P0', 7, 8],
  ]);
  assert.deepEqual(end('schedule', '0 1 2', '6 2 2', '抢占优先级', 2, '1 1 1').done, [6, 8, 10]);
  assert.deepEqual(end('schedule', '2 0 9', '2 3 1', 'SJF', 2).done, [5, 3, 10]);
  assert.deepEqual(end('schedule', '0 1 2', '5 3 1', '非抢占优先级', 2, '3 1 2').done, [5, 8, 9]);
  assert.throws(() => run('schedule', '0 1', '1 2', '非抢占优先级', 1, '2'));
});
test('调度守恒 · 全部策略下无重复分派、无提前运行、服务量精确', () => {
  for (const mode of get('schedule').fields[2][2]) {
    const a = [6, 1, 8, 2, 2],
      b = [4, 7, 8, 1, 9];
    const s = end('schedule', a.join(' '), b.join(' '), mode, 2, '3 3 1 3 2');
    let time = 0;
    const cpu = Array(5).fill(0);
    for (const [task, from, to] of s.segments) {
      assert.equal(from, time);
      assert.ok(to > from);
      time = to;
      if (task === '空闲') continue;
      const i = +task.slice(1);
      assert.ok(from >= a[i]);
      cpu[i] += to - from;
    }
    assert.deepEqual(cpu, b);
    assert.deepEqual(
      s.wait,
      a.map((x, i) => s.done[i] - x - b[i]),
    );
  }
});
test('银行家 · 申请获批、回滚、等待、超额、枚举与自选序列', () => {
  const [granted, rollback, waiting, error, pair] = allCases('bank');
  assert.deepEqual(granted.available, [2, 3, 0]);
  assert.deepEqual(granted.work, [10, 5, 7]);
  assert.deepEqual(granted.allocation[1], [3, 0, 2]);
  assert.deepEqual(rollback.work, [3, 3, 2]);
  assert.deepEqual(rollback.allocation[4], [0, 0, 2]);
  assert.equal(rollback.status, '回滚');
  assert.equal(waiting.status, '等待资源');
  assert.equal(error.status, '超出声明');
  assert.equal(pair.total, 2);
  const chosen = run('bank', undefined, undefined, undefined, '3');
  assert.deepEqual(chosen[1].work, [5, 4, 3]);
  assert.equal(chosen.at(-1).total, 16);
  assert.equal(end('bank', '0', '1\n1', '2\n2', '自动').total, 0);
  assert.throws(() => run('bank', '0', '1', '1', '2'));
  assert.throws(() => run('bank', '1', '1', '1', '自动', 'P0:0 0'));
});
test('缓冲区 · 已阻塞者先唤醒，信号量负值，错误次序持锁', () => {
  const [wake, full, lock, drop] = allCases('buffer');
  const trace = run('buffer', 'CCPP', 1, '阻塞并唤醒');
  assert.deepEqual(
    trace.map((f) => f.full),
    [-1, -2, -1, -1, 0, 0],
  );
  assert.deepEqual([wake.empty, wake.full, wake.completed], [1, 0, 4]);
  assert.deepEqual(full.items, [2, 3]);
  assert.equal(lock.deadlocked, true);
  assert.equal(drop.completed, 1);
  assert.deepEqual(end('buffer', 'PPCC', 1, '阻塞并唤醒').items, []);
});
test('置换 · Belady 异常、脏页写回与改进 Clock', () => {
  const xs = get('page').fields[0][1];
  assert.deepEqual(
    ['FIFO', 'LRU', 'OPT'].map((m) => end('page', xs, 3, m).faults),
    [10, 9, 7],
  );
  assert.deepEqual(
    allCases('page').map((s) => [s.faults, s.backs]),
    [
      [9, 0],
      [10, 0],
      [4, 1],
      [3, 0],
    ],
  );
  assert.equal(end('page', '1 1 2', 1, '改进 Clock', '2').backs, 1);
  assert.throws(() => run('page', '1 2 3', 2, 'Clock', '4'));
});
test('inode · 三级边界，零基偏移，缓存命中与越界', () => {
  assert.deepEqual(
    allCases('inode').map((s) => [s.reads, s.depth, s.digits]),
    [
      [1, 0, []],
      [3, 2, [0, 0]],
      [5, 3, [0, 0, 1]],
      [1, 2, [0, 4]],
    ],
  );
  assert.equal(allCases('inode')[2].offset, 129);
  const last = 12 + 128 + 128 ** 2 + 128 ** 3 - 1;
  assert.deepEqual(end('inode', last, 12, 1, '8').digits, [127, 127, 127]);
  assert.throws(() => run('inode', last + 1, 12, 1, '8'));
  assert.equal(end('inode', last, 12, 1, '8', '逻辑块号', '数据也命中').reads, 0);
});
test('磁盘 · 单向端点、回卷、重复磁道和平局', () => {
  assert.deepEqual(
    allCases('disk').map((f) => f.distance),
    [328, 110, 378, 30],
  );
  assert.equal(end('disk').distance, 299);
  assert.equal(end('disk', get('disk').fields[0][1], 53, 'SSTF').distance, 236);
  const x = end('disk', '20 70 90', 50, 'C-LOOK', '递增', '忽略回卷');
  assert.equal(x.distance, 40);
  assert.equal(x.physical, 110);
  assert.deepEqual(end('disk', '0 199 50', 50, 'C-SCAN').path, [50, 50, 199, 0]);
  assert.deepEqual(end('disk', '30 60 20', 50, 'LOOK', '递减').path, [50, 30, 20, 60]);
});
