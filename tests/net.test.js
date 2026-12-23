'use strict';
const test = require('node:test'),
  assert = require('node:assert/strict');
const labs = require('../labs');
const lab = (id) => labs.find((l) => l.id === id);

const run = (id, ...args) => lab(id).run(args);
const end = (...args) => run(...args).at(-1);
const near = (x, y) => assert.ok(Math.abs(x - y) < 1e-7, x + ' ≠ ' + y);

test('网络各题的参数、详情与每个单独选项均可执行', () => {
  for (const l of labs.filter((l) => l.chapter >= 18)) {
    const d = l.fields.map((f) => f[1]);
    const variants = l.lesson.cases.map((c) => c.values);
    assert.ok(variants.length >= 3);
    for (const [i, f] of l.fields.entries())
      if (Array.isArray(f[2]))
        for (const x of f[2]) {
          const v = d.slice();
          v[i] = x;
          variants.push(v);
        }
    for (const args of variants) {
      assert.equal(args.length, d.length);
      const frames = l.run(args);
      assert.ok(frames.length);
      for (const s of frames) {
        assert.ok(s.type && s.title && s.note && s.detail.length >= 2, l.id);
        assert.ok(!JSON.stringify(s).match(/\b(?:NaN|undefined|Infinity)\b/), l.id);
      }
    }
  }
});

test('分组流水的瓶颈间隔、跨跳排队与逐包串行', () => {
  const steps = run('delay', 1000, 8, 200, 3, 3, 2, 2);
  near(steps.at(-1).finish, 17);
  near(steps[7].wait, 6);
  near(end('delay', 1000, 8, 200, 3, 3, 2, 2, '逐包串行').finish, 27);
  for (const hops of [1, 4, 6])
    for (const n of [1, 4, 12]) {
      near(end('delay', 1500, 10, 100, hops, n).finish, hops * 1.7 + (n - 1) * 1.2);
    }
  assert.throws(() => run('delay', 1000, 8, 100, 1, 1, 2, 2));
});

test('信道容量同时检查码元与信噪比，分贝与线性比不可混用', () => {
  near(end('channel', 4000, '8', 15, 16000, '线性功率比').limit, 16000);
  near(end('channel', 3000, '2', 30, 12000).limit, 6000);
  near(end('channel', 2000, '4', -10, 1000).limit, 2000 * Math.log2(1.1));
  assert.equal(end('channel', 4000, '8', 15, 16000, '线性功率比').feasible, true);
  assert.equal(end('channel', 4000, '8', 15, 16001, '线性功率比').feasible, false);
  assert.equal(end('channel', 1, '4', 0, 1000000000, '线性功率比').limit, 0);
  assert.throws(() => run('channel', 4000, '8', -1, 16000, '线性功率比'));
});

test('GBN 累计确认、SR 个别确认、交替位和窗口上界', () => {
  for (const protocol of ['GBN', 'SR', '停止等待'])
    for (const error of ['数据帧丢失', '确认帧丢失', '无丢失']) {
      for (let i = 0; i < 6; i++) {
        const { base, next, retries } = end('window', protocol, 6, i, error, 4, 15);
        assert.equal(base, 6);
        assert.equal(next, 6);
        const expected =
          error === '无丢失' ? 0 : protocol !== 'GBN' ? 1 : error === '数据帧丢失' ? 6 - i : +(i === 5);
        assert.equal(retries, expected);
      }
    }
  assert.throws(() => run('window', 'SR', 5, 0, '数据帧丢失', 3));
  assert.throws(() => run('window', 'GBN', 8, 0, '数据帧丢失', 3));
  assert.equal(end('window', '停止等待', 5, 1, '确认帧丢失', 1).retries, 1);
  assert.deepEqual(
    end('window', 'SR', 4, 1, '数据帧丢失', 3, 6).rows.map((r) => r[1]),
    [6, 7, 0, 1],
  );
});

test('VLSM 按需求降序对齐、空间不足、最长前缀和默认路由', () => {
  const plan = end('cidr', '10.0.0.7', 24, 'VLSM 分配', '12 100 40');
  assert.equal(plan.remaining, 48);
  assert.deepEqual(
    plan.rows.map((r) => r.slice(2, 4)),
    [
      ['/25', '10.0.0.0'],
      ['/26', '10.0.0.128'],
      ['/28', '10.0.0.192'],
    ],
  );
  assert.equal(end('cidr', '192.168.1.0', 26, 'VLSM 分配', '32 16').allocated, false);
  assert.equal(end('cidr', '192.168.42.137', 26, '最长前缀').best, 2);
  assert.equal(end('cidr', '1.2.3.4', 0, '最长前缀').best, 0);
  assert.equal(end('cidr', '1.2.3.4', 0, '最长前缀', '1', '192.168.0.0/16').best, -1);
  assert.throws(() => run('cidr', '10.0.0.5', 24, '最长前缀', '1', '10.0.0.1/24'));
});

test('两跳分片保持原始字节范围、总长口径和末片 MF', () => {
  const { rows } = end('ip', 4000, 1500, 20, 0, '0', '0', '仅载荷', 620);
  assert.deepEqual(
    rows.map((r) => r[4]),
    [0, 75, 150, 185, 260, 335, 370, 445],
  );
  assert.deepEqual(
    rows.map((r) => r[5]),
    [1, 1, 1, 1, 1, 1, 1, 0],
  );
  assert.equal(
    rows.reduce((n, r) => n + r[2], 0),
    4000,
  );
  assert.equal(end('ip', 4000, 1500, 20, 0, '0', '0', '含首部总长').rows.at(-1)[3], 1040);
  assert.equal(end('ip', 1400, 1500, 20, 0, '0', '1', '仅载荷', 1200).blocked, true);
  assert.equal(end('ip', 4000, 1500, 20, 0, '0', '0', '仅载荷', 9000).rows.length, 3);
  assert.throws(() => run('ip', 20, 1500, 20, 0, '0', '0', '含首部总长'));
});

test('TCP 缺口快重传、丢 ACK、半关闭、握手重试和 32 位回绕', () => {
  const tx = run('tcp', 100, 700, 4000, 1000, '首个数据段丢失');
  assert.equal(tx.filter((s) => s.ack === 101 && s.title === 'ACK').length, 3);
  assert.equal(tx.find((s) => s.title.startsWith('重传')).sequence, 101);
  assert.ok(tx.some((s) => s.ack === 4101));
  const small = run('tcp', 100, 700, 120, 1200, '首个数据段丢失');
  assert.match(small.find((s) => s.title.startsWith('重传')).note, /超时/);
  for (const event of ['握手确认丢失', '挥手最后确认丢失', '最后数据确认丢失']) {
    const frames = run('tcp', 100, 700, 120, 1200, event, 60);
    assert.equal(frames.filter((s) => s.lost).length, 1);
    assert.equal(frames.at(-1).sequence, 222);
    assert.equal(frames.at(-1).ack, 762);
  }
  assert.equal(end('tcp', 4294967290, 700, 10).sequence, 6);
  assert.equal(end('tcp', 100, 4294967295, 120).ack, 1);
});

test('Reno 暂增、Tahoe 回退、二次超时与 rwnd 限制', () => {
  const reno = run('congestion')[8];
  assert.equal(reno.flight, 20);
  assert.equal(reno.threshold, 10);
  assert.equal(reno.temporary, 13);
  assert.equal(reno.next, 10);
  assert.equal(run('congestion', 16, 9, '三次重复 ACK', 'Tahoe')[8].next, 1);
  assert.equal(run('congestion', 16, 9, '超时', 'Reno', 128, 1, '三轮后再次超时')[11].threshold, 2);
  assert.equal(run('congestion', 16, 6, '三次重复 ACK', 'Reno', 3)[5].event, '超时');
  assert.ok(run('congestion', 16, 6, '超时', 'Reno', 0).every((s) => s.flight === 0 && !s.event));
});

test('递归请求、委派/否定缓存、别名、TTL 到期及顺序 HTTP 成本', () => {
  const d = 'www.example.com';
  assert.equal(end('dns', d, '命中', 'A 地址', 60, 59).turns, 1);
  assert.equal(end('dns', d, '命中', 'A 地址', 60, 60).turns, 4);
  assert.equal(end('dns', d, '仅缓存顶级域委派').turns, 3);
  assert.equal(end('dns', d, '仅缓存权威委派').turns, 2);
  assert.equal(end('dns', d, '未命中', 'CNAME 跨域名').turns, 7);
  assert.equal(end('dns', d, '命中', 'NXDOMAIN', 60, 10, 20, 'HTTP 短连接').duration, 20);
  for (const [mode, turns] of [
    ['HTTP 短连接', 12],
    ['HTTP 持续串行', 9],
    ['HTTP 持续流水', 7],
  ]) {
    assert.equal(end('dns', d, '未命中', 'A 地址', 60, 10, 20, mode).turns, turns);
  }
});

test('CIDR 聚合区分边界对齐、空洞、重复前缀和跨最高位', () => {
  const combine = (routes) => end('cidr', '10.0.0.0', 24, '路由聚合', '24', routes);
  const good = combine('10.0.3.0/24 10.0.2.0/24');
  assert.equal(good.aggregate, '10.0.2.0/23');
  assert.equal(good.gap, 0);
  const bad = combine('10.0.1.0/24 10.0.2.0/24');
  assert.equal(bad.aggregate, '10.0.0.0/22');
  assert.equal(bad.gap, 512);
  assert.equal(combine('10.0.0.0/8 10.2.0.0/16').gap, 0);
  const all = combine('0.0.0.0/1 128.0.0.0/1');
  assert.equal(all.aggregate, '0.0.0.0/0');
  assert.equal(all.gap, 0);
  assert.equal(combine('255.255.255.255/32').aggregate, '255.255.255.255/32');
});
