'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict');
const labs = require('../labs'),
  { chapters } = require('../guide');
const lab = (id) => labs.find((l) => l.id === id);
const run = (id, ...values) => lab(id).run(values.length ? values : undefined);
const end = (...args) => run(...args).at(-1);
test('四科每章均有实验、笔记与单选题', () => {
  assert.equal(new Set(labs.map((x) => x.id)).size, labs.length);
  assert.equal(labs.length, 33);
  assert.deepEqual(
    [0, 1, 2, 3].map((s) => chapters.filter((c) => c.subject === s).length),
    [7, 6, 5, 6],
  );
  for (const c of chapters) {
    assert.ok(
      labs.some((l) => l.chapter === c.id),
      c.name,
    );
    assert.ok(c.options[c.answer] && c.explain && c.notes.every((n) => n.includes('｜')));
  }
});
for (const l of labs)
  test(l.name + ' · 默认值及每个选项均生成有效快照', () => {
    const variants = [l.fields.map((f) => f[1])];
    l.fields.forEach((f, i) => {
      if (Array.isArray(f[2]))
        for (const v of f[2]) {
          const args = [...variants[0]];
          args[i] = v;
          variants.push(args);
        }
    });
    for (const values of variants) {
      const states = l.run(values);
      assert.ok(states.length);
      for (const s of states) assert.ok(s.type && s.note && s.title);
    }
  });
test('栈和队列取出顺序、顺序表尾插', () => {
  assert.deepEqual(end('queue', '1 2 -1 -1', '栈').rows[2].values, [2, 1]);
  assert.deepEqual(end('queue', '1 2 -1 -1', '队列').rows[2].values, [1, 2]);
  assert.deepEqual(end('insert', '1 2', 2, 9).rows[0].values, [1, 2, 9]);
});
test('九种排序含重复值、零、逆序和单元素', () => {
  for (const m of lab('sort').fields[1][2])
    for (const a of [
      [3, 0, 1, 1, 4, 9, 0, 90],
      [42],
      [5, 4, 3, 2, 1],
      Array.from({ length: 16 }, (_, i) => (i * 37) % 100),
    ]) {
      assert.deepEqual(
        end('sort', a.join(' '), m).values,
        [...a].sort((a, b) => a - b),
        m,
      );
    }
});
test('树、图、KMP 与散列冲突', () => {
  assert.deepEqual(end('tree', '1 2 3 4 5', '中序').output, [4, 2, 5, 1, 3]);
  assert.equal(end('huffman').title, 'WPL = 224');
  assert.deepEqual(end('graph').rows[0].values, [0, 3, 2, 8, 10, 13]);
  assert.deepEqual(end('graph', 'BFS', 'A', '4 2 1 5 8 2 6 3').rows[0].values, [0, 1, 1, 2, 2, 3]);
  assert.match(end('graph', 'Prim', 'A', '4 2 1 5 8 2 6 3').note, /13$/);
  assert.match(end('kmp').note, /2/);
  assert.deepEqual(end('hash', '2 5 8', 3).rows[1].values, [5, 8, 2]);
});
test('补码、浮点、流水线和 Cache', () => {
  assert.match(end('add', 127, 1).note, /CF = 0，OF = 1/);
  assert.match(end('add', -2, 3).note, /CF = 1，OF = 0/);
  assert.match(end('float', '1.5').note, /1.5，尾数字段的整数值为 4194304/);
  assert.equal(
    run(
      'pipeline',
      'NOP;NOP;NOP;NOP;NOP',
      ...lab('pipeline')
        .fields.slice(1)
        .map((f) => f[1]),
    ).length,
    9,
  );
  assert.equal(run('pipeline').length, 10);
  assert.equal(end('cache', '0 64 0', '两路组相联').hits, 1);
  assert.equal(end('cache', '0 64 0', '直接映射').hits, 0);
});
test('时间片边界、不同到达时刻和空闲时间', () => {
  assert.deepEqual(end('schedule', '0 2', '4 1', 'RR', 2).done, [5, 3]);
  assert.deepEqual(end('schedule', '2 0 9', '2 3 1', 'SJF', 2).done, [5, 3, 10]);
});
test('页面置换、银行家与磁盘调度', () => {
  const xs = lab('page').fields[0][1];
  assert.deepEqual(
    ['FIFO', 'LRU', 'OPT'].map((m) => end('page', xs, 3, m).faults),
    [10, 9, 7],
  );
  assert.deepEqual(end('bank').work, [10, 5, 7]);
  assert.equal(end('disk').distance, 299);
  assert.equal(end('disk', lab('disk').fields[0][1], 53, 'SSTF').distance, 236);
});
test('子网边界、再分片、GBN 和 SR、TCP 序号', () => {
  assert.match(end('cidr').note, /192.168.42.191/);
  assert.match(end('cidr', '10.0.0.1', 0).note, /255.255.255.255/);
  assert.match(end('cidr', '10.0.0.1', 32).note, /10.0.0.1/);
  assert.deepEqual(end('ip', 1480, 620, 20, 185, '1', '0').rows.at(-1).slice(-2), [335, 1]);
  assert.equal(run('window', 'GBN', 6, 2).length, 10);
  assert.equal(run('window', 'SR', 6, 2).length, 7);
  assert.match(end('tcp').messages.at(-1)[1], /seq=222 +ack=702/);
});
test('无效输入被拒绝', () => {
  for (const args of [
    ['bank', '0', '1', '1', '2'],
    ['binary', '2 1', 1],
    ['cidr', '999.1.2.3', 20],
    ['kmp', '', 'x'],
    ['window', 'GBN', 2, 2],
    ['float', 'NaN'],
    ['insert', '2 3', 5, 9],
    ['schedule', '0 1', '1', 'SJF', 2],
  ])
    assert.throws(() => run(...args));
});
test('有停顿时每条指令恰好经历五级，停顿拍不再取新指令', () => {
  const { rows } = end(
    'pipeline',
    lab('pipeline').fields[0][1] + ';NOP;NOP;NOP',
    ...lab('pipeline')
      .fields.slice(1)
      .map((f) => f[1]),
  );
  for (const row of rows)
    assert.deepEqual(
      row.slice(1).filter((x) => x && x !== '停'),
      ['IF', 'ID', 'EX', 'MEM', 'WB'],
    );
  assert.deepEqual(
    rows.map((row) => row[4]),
    ['MEM', '停', '停', '', '', '', '', ''],
  );
});
