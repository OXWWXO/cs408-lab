'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict');
const labs = require('../labs');
const byId = (id) => labs.find((x) => x.id === id);
const run = (id, ...args) => byId(id).run(args);
const last = (...args) => run(...args).at(-1);
test('数据结构 · 11 项均包含可运行的多情境讲解', () => {
  const lessons = labs.filter((l) => l.chapter <= 6);
  assert.equal(lessons.length, 11);
  for (const l of lessons) {
    assert.ok(l.lesson.method && l.lesson.pitfall && l.lesson.cases.length >= 3, l.id);
    for (const c of l.lesson.cases) {
      assert.equal(c.values.length, l.fields.length, c.name);
      assert.ok(c.question && c.solution && c.name);
      const result = l.run(c.values);
      assert.ok(result.length && result.every((s) => s.detail.length && s.type && s.note && s.title), c.name);
    }
  }
});
test('数据结构 · 整除次数、求和与递归调用', () => {
  for (const [mode, n, value] of [
    ['反复折半', 15, 4],
    ['反复折半', 16, 5],
    ['三角循环', 10, 55],
    ['二路递归', 9, 17],
    ['逐项再折半', 8, 32],
  ]) {
    assert.equal(last('growth', n, mode).values.at(-1), value);
  }
});
test('数据结构 · 删除边界与头插、尾插的链式改写', () => {
  assert.deepEqual(last('insert', '4 6 8', 1, 0, '顺序删除').rows[0].values, [4, 8]);
  assert.throws(() => last('insert', '4 6', 2, 0, '链表删除'));
  assert.match(last('insert', '4 6', 0, 2, '链表插入').note, /H → 2 → 4 → 6 → ∅/);
  assert.match(last('insert', '4 6', 2, 8, '链表插入').note, /H → 4 → 6 → 8 → ∅/);
  assert.equal(last('insert', '4', 0, 0, '链表删除').rows[0][2], '∅');
});
test('数据结构 · 牺牲一个槽位与计数器判满，空取不改变队列', () => {
  const ops = '-1 1 2 3 4 -1 5 -1 -1 -1 -1';
  assert.deepEqual(last('queue', ops, '循环队列（留空位）', 4).rows[2].values, [1, 2, 3, 5]);
  assert.deepEqual(last('queue', ops, '循环队列（计数）', 4).rows[2].values, [1, 2, 3, 4, 5]);
  assert.deepEqual(last('queue', ops, '栈', 4).rows[2].values, [4, 5, 3, 2, 1]);
});
test('数据结构 · 双堆序、两种建堆法和单叶删除', () => {
  assert.equal(last('heap', '1 2 3 4 5 6 7 8', '大顶堆', '逐个插入').swaps, 13);
  assert.equal(last('heap', '1 2 3 4 5 6 7 8').swaps, 6);
  assert.equal(last('heap', '5 5 5 5').comparisons, 3);
  for (const m of ['大顶堆', '小顶堆'])
    for (const op of ['逐个插入', '自底向上建堆', '建堆后删除堆顶']) {
      const { values } = last('heap', '-1 0 3 4 5 8 8 -3', m, op);
      for (let i = 1; i < values.length; i++)
        assert.ok(m === '大顶堆' ? values[i] <= values[(i - 1) >> 1] : values[i] >= values[(i - 1) >> 1]);
    }
  assert.equal(last('heap', '9', '小顶堆', '建堆后删除堆顶').title, '空堆');
});
test('数据结构 · 稀疏树和线索，哈夫曼编码前缀性质', () => {
  assert.deepEqual(last('tree', '7 3 # 1 5', '中序').output, [1, 3, 5, 7]);
  assert.deepEqual(last('tree', '7 3 # 1 5', '层序').output, [7, 3, 1, 5]);
  assert.throws(() => last('tree', '7 # 3 1', '先序'));
  assert.match(run('tree', '4 2 6 1 3 5 7', '中序线索')[2].note, /左线索指向 2.*右线索指向 4/);
  for (const mode of ['左 0 右 1', '左 1 右 0']) {
    const w = [5, 9, 12, 13, 16, 45],
      { codes } = last('huffman', w.join(' '), mode);
    assert.equal(
      codes.reduce((s, c, i) => s + c.length * w[i], 0),
      224,
    );
    for (const [i, c] of codes.entries()) assert.ok(codes.every((v, j) => i === j || !v.startsWith(c)));
  }
});
test('数据结构 · Floyd 各行对照 Dijkstra，最小生成树与森林', () => {
  for (const w of ['4 2 1 5 8 2 6 3', '0 3 0 0 2 6 4 4', 'x x 3 2 x 0 3 x']) {
    const d = last('graph', 'Floyd', 'A', w);
    for (const [i, s] of [...'ABCDEF'].entries())
      assert.deepEqual(d.rows[i].slice(1), last('graph', 'Dijkstra', s, w).rows[0].values);
  }
  assert.equal(last('graph', 'Kruskal').cost, 13);
  assert.equal(last('graph', 'Kruskal', 'A', '1 1 1 x x 1 1 1').selected, 4);
  assert.equal(last('graph', 'Kruskal', 'A', 'x x x x x x x x').cost, 0);
});
test('数据结构 · 拓扑判环及关键路径的多源、多汇边界', () => {
  assert.ok(last('graph', '拓扑排序', 'A', '1 r2 1 5 8 2 6 3').cycle);
  const c = last('graph', '关键路径');
  assert.equal(c.duration, 16);
  assert.deepEqual(
    c.hot.map((i) => c.rows[i][0]),
    ['A→B', 'B→C', 'C→E', 'E→F'],
  );
  assert.equal(last('graph', '关键路径', 'A', 'x 2 x 3 4 x x x').duration, 6);
  assert.equal(last('graph', '关键路径', 'A', '1 1 x 1 1 x 1 1').hot.length, 6);
});
test('数据结构 · 折半查找与散列若干边界', () => {
  const a = [-2, -1, 0, 0, 0, 8, 8];
  for (let k = -3; k <= 9; k++) {
    assert.equal(last('binary', a.join(' '), k, '首个相等').index, a.indexOf(k));
    assert.equal(last('binary', a.join(' '), k, '末个相等').index, a.lastIndexOf(k));
    assert.equal(last('binary', a.join(' '), k, '首个不小于').index, a.filter((x) => x < k).length);
    assert.equal(last('binary', a.join(' '), k, '首个大于').index, a.filter((x) => x <= k).length);
  }
  assert.deepEqual(last('hash', '0 4 8', 4, '平方探测', 8).failed, [8]);
  assert.equal(last('hash', '2 5 8', 3, '线性探测', 8).asl, 2);
  assert.equal(last('hash', '1 4 7 2', 3, '拉链法', 10).probes, 3);
});
test('数据结构 · KMP 三种失配表与朴素重叠匹配结果一致', () => {
  for (const s of ['AAAAA', 'ABBAAAABABBBABA', 'A', 'ABABABA'])
    for (const p of ['A', 'AAAA', 'AB', 'ABA', 'AAA', 'CCC']) {
      const hits = [...s].flatMap((_, k) => (s.startsWith(p, k) ? [k] : []));
      for (const mode of ['前缀函数 π', 'next', 'nextval'])
        assert.deepEqual(last('kmp', s, p, mode, '全部匹配').hits, hits);
    }
  assert.equal(last('kmp', 'AAAB', 'AAAA', 'nextval').count, 4);
});
test('数据结构 · 排序比较、写入和稳定性', () => {
  assert.equal(last('sort', '5 4 3 2 1', '冒泡排序').swaps, 10);
  assert.equal(last('sort', '5 4 3 2 1', '折半插入').writes, 14);
  assert.equal(last('sort', '1 2 3 4 5 6 7', '快速排序', '关键步骤', '中间元素').comparisons, 10);
  assert.deepEqual(last('sort', '4 4 1', '简单选择').ids, [2, 1, 0]);
  for (const m of byId('sort').fields[1][2]) {
    const a = [9, 1, 4, 1, 4, 2, 1, 8, 9],
      { ids, values } = last('sort', a.join(' '), m, '逐次比较', '首元素');
    assert.deepEqual(
      values,
      [...a].sort((x, y) => x - y),
    );
    assert.deepEqual(
      ids.map((i) => a[i]),
      values,
    );
    if (['二路归并', '直接插入', '折半插入', '基数排序', '冒泡排序'].includes(m))
      assert.deepEqual(
        ids,
        Array.from(a.keys()).sort((i, j) => a[i] - a[j]),
      );
  }
});
