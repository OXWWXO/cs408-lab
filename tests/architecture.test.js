'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const labs = require('../labs');
const pipe = require('../pipeline');
const get = (id) => labs.find((l) => l.id === id);
const run = (...args) => pipe.schedule(...pipe.fields.map((f, i) => args[i] ?? f[1]));
const sample = (name) => run(...get('pipeline').lesson.cases.find((c) => c.name === name).values);
test('每项实验有三道以上可运行的不同题型、推导、边界条件及逐步说明', () => {
  for (const lab of labs) {
    const { cases, method, pitfall } = lab.lesson;
    assert.ok(method && pitfall && new Set(cases.map((c) => JSON.stringify(c.values))).size >= 3, lab.id);
    for (const c of cases) {
      assert.ok(c.question && c.solution && c.values.length === lab.fields.length, c.name);
      const frames = lab.run(c.values);
      assert.ok(frames.length && frames.every((s) => s.title && s.note && s.type), lab.id + c.name);
    }
  }
});
test('LW 依赖、独立指令调度与双源旁路', () => {
  const s = run();
  assert.equal(s.cycles, 10);
  assert.equal(s.stalls, 1);
  assert.equal(s.memory.get(104), 10);
  assert.equal(s.registers[7], 14);
  assert.equal(sample('调度消除暂停').stalls, 0);
  assert.equal(sample('无旁路 RAW').cycles, 11);
  const p = run('ADDI R1,R0,3; ADDI R1,R0,5; ADD R2,R1,R1');
  assert.equal(p.registers[2], 10);
  assert.equal(p.stalls, 0);
});
test('SW 的数据操作数与基址分别在 MEM 和 EX 消费', () => {
  assert.equal(sample('SW 写数据').stalls, 0);
  assert.equal(sample('SW 写数据').registers[3], 9);
  assert.equal(run('LW R1,0(R2); SW R1,4(R2)', null, '仅 EX 旁路').stalls, 1);
  assert.equal(sample('SW 算地址').stalls, 1);
  assert.equal(sample('SW 算地址').memory.get(12), 3);
});
test('误判路径不会修改状态，提前判定会改变代价', () => {
  const s = sample('分支误判');
  assert.equal(s.flush, 2);
  assert.equal(s.cycles, 8);
  assert.equal(s.registers[7], 0);
  assert.equal(s.memory.get(100), 9);
  const [src, init] = get('pipeline').lesson.cases.find((c) => c.name === '分支误判').values;
  assert.equal(run(src, init, null, null, 'ID').cycles, 7);
  assert.equal(run(src, init, null, '静态跳转').cycles, 6);
  assert.equal(sample('LW 后分支').stalls, 2);
  assert.equal(sample('预测跳转落空').registers[3], 7);
});
test('2 位预测独立维护计数器，循环退出不执行错误路径', () => {
  const s = sample('循环与 2 位预测');
  assert.equal(s.branches, 4);
  assert.equal(s.correct, 2);
  assert.deepEqual(
    s.predictions.map((r) => r.after),
    [2, 3, 3, 2],
  );
  assert.equal(s.registers[1], 0);
  assert.equal(s.cycles, 18);
});
test('跳转与返回、零寄存器和单端口', () => {
  const p = sample('JAL 和 JR');
  assert.equal(p.registers[31], 4);
  assert.equal(p.registers[3], 11);
  assert.equal(run('LW R0,0(R2); ADD R1,R0,R0').stalls, 0);
  assert.equal(sample('单端口冲突').structural, 1);
  assert.equal(sample('单端口冲突').cycles, 10);
});
test('所有流水线案例逐组切换旁路、分支判定级和存储端口后仍保持顺序结果和资源互斥', () => {
  for (const c of get('pipeline').lesson.cases) {
    const ref = run(...c.values);
    for (const fw of pipe.fields[2][2])
      for (const resol of pipe.fields[4][2])
        for (const port of pipe.fields[5][2]) {
          const args = c.values.slice();
          args[2] = fw;
          args[4] = resol;
          args[5] = port;
          const sim = run(...args);
          assert.deepEqual(sim.registers, ref.registers, c.name);
          assert.deepEqual(sim.memory, ref.memory, c.name);
          for (let t = 1; t <= sim.cycles; t++) {
            const used = sim.rows.map((r) => r.cells[t]?.replace('×', '')).filter((x) => x && x !== '停');
            assert.equal(used.length, new Set(used).size, c.name + ' ' + t);
            if (port === '统一单端口' && sim.rows.some((r) => r.memory && r.m === t))
              assert.ok(!used.includes('IF'));
          }
        }
  }
});
test('无效汇编、地址、死循环和重复标签会给出错误', () => {
  for (const s of [
    'LW R1,2(R2)',
    'ADD R32,R1,R3',
    'J missing',
    'loop: J loop',
    'a: NOP;a: NOP',
    'ADDI R1,R2,90000',
    'bad',
  ])
    assert.throws(() => run(s));
});
test('Cache 各写策略、单精度边界与 CPU 时间', () => {
  const end = (id, ...args) => get(id).run(args).at(-1);
  const s = end('cache', 'W0 4 64');
  assert.equal(s.writes, 1);
  assert.equal(s.reads, 2);
  assert.equal(s.avg, 42);
  assert.equal(end('cache', '0 32 0 64 0', '两路组相联').hits, 2);
  assert.equal(end('cache', '0 32 0 64 0', '两路组相联', '4', '16', 'FIFO').hits, 1);
  assert.match(end('float', '0x00000001').title, /非正规/);
  assert.match(end('float', '16777216', '加法', '1').title, /16777216/);
  assert.match(end('add', 2, 5, '减法', '8', '无符号').note, /CF = 1/);
  assert.match(end('cpu', 500, 2, 1000, null, null, null, 75, 3).title, /2 倍/);
  assert.match(end('bus', '64', 5, 100, '突发', 1, 0, '双沿').note, /1000 MB/);
});
