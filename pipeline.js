'use strict';
// Sequential interpretation supplies architectural values. Timing below is scheduled
// independently, with one in-order issue slot, no delay slot and no speculative writes.
const Pipeline = (() => {
  const program = 'LW R1, 0(R2)\nADD R3, R1, R4\nSUB R5, R3, R6\nSW R5, 4(R2)\nOR R7, R3, R5';
  const initial = 'R2=100 R4=3 R6=2 M[100]=9';
  const forwards = ['完整旁路', '仅 EX 旁路', '无旁路'];
  const predictors = ['静态不跳', '静态跳转', '后跳前不跳', '1 位预测', '2 位饱和计数器'];
  const fields = [
    ['指令序列 · 每行一条', program, 'matrix'],
    ['初值 · 未指定为 0', initial],
    ['数据通路', forwards[0], forwards],
    ['分支预测', predictors[0], predictors],
    ['转移判定', 'EX', ['EX', 'ID']],
    ['存储端口', '指令数据分离', ['指令数据分离', '统一单端口']],
    ['直接跳转 J / JAL', '顺序取指', ['顺序取指', '目标已知']],
  ];
  const alu = {
    ADD: (a, b) => a + b,
    SUB: (a, b) => a - b,
    AND: (a, b) => a & b,
    OR: (a, b) => a | b,
    XOR: (a, b) => a ^ b,
    SLT: (a, b) => +(a < b),
  };
  const tests = {
    BEQ: (a, b) => a === b,
    BNE: (a, b) => a !== b,
    BLT: (a, b) => a < b,
    BGE: (a, b) => a >= b,
  };
  function assert(ok, msg) {
    if (!ok) throw Error(msg);
  }
  function reg(v) {
    assert(/^R(?:[0-9]|[12]\d|3[01])$/.test(v), '寄存器应为 R0 至 R31，收到 ' + (v ?? '空操作数'));
    return +v.slice(1);
  }
  function imm(x) {
    assert(/^-?\d+$/.test(x) && +x >= -32768 && +x <= 32767, '立即数或偏移需为 16 位有符号十进制整数。');
    return +x;
  }
  function aligned(x) {
    assert(
      Number.isInteger(x) && x >= 0 && x <= 0xfffffffc && x % 4 === 0,
      '字节地址 ' + x + ' 应为非负、4 字节对齐的 32 位地址。',
    );
    return x;
  }
  function parse(src) {
    const labels = new Map(),
      code = [];
    for (const raw of src.toUpperCase().split(/\n|;/)) {
      const line = raw
        .split('#')[0]
        .trim()
        .replace(/^([A-Z_]\w*):\s*/, (_, label) => {
          assert(!labels.has(label), '标签重复 ' + label);
          labels.set(label, code.length);
          return '';
        });
      if (line) code.push(line);
    }
    assert(code.length && code.length <= 24, '请给出 1 至 24 条静态指令。');
    return code.map((line, pc) => {
      const [op, ...args] = line
        .replace(/\$/g, '')
        .replace(/\s*\(\s*/g, '(')
        .replace(/\s*\)/g, ')')
        .split(/[,\s]+/);
      const [a, b, c] = args;
      const inst = { op, pc, line, src: [], dst: 0, control: false };
      function arity(n) {
        assert(args.length === n, '操作数数量有误，检查 ' + line);
      }
      const target = (v) => {
        assert(labels.has(v), '找不到跳转标签 ' + v);
        return labels.get(v);
      };
      if (Object.hasOwn(alu, op)) {
        arity(3);
        inst.dst = reg(a);
        inst.src = [reg(b), reg(c)];
      } else if (op === 'ADDI' || op === 'SLLI') {
        arity(3);
        inst.dst = reg(a);
        inst.src = [reg(b)];
        inst.imm = imm(c);
        if (op === 'SLLI') assert(inst.imm >= 0 && inst.imm < 32, 'SLLI 移位量必须在 0 至 31 之间。');
      } else if (op === 'LW' || op === 'SW') {
        arity(2);
        const m = b.match(/^(-?\d+)\((R\d+)\)$/);
        assert(m, '访存格式示例 LW R1, 0(R2)');
        inst.src = [reg(m[2])];
        inst.imm = imm(m[1]);
        inst.memory = true;
        if (op === 'LW') inst.dst = reg(a);
        else inst.src.push(reg(a));
      } else if (Object.hasOwn(tests, op)) {
        arity(3);
        inst.control = true;
        inst.branch = true;
        inst.src = [reg(a), reg(b)];
        inst.target = target(c);
      } else if (['J', 'JAL', 'JR'].includes(op)) {
        arity(1);
        inst.control = true;
        if (op === 'JR') inst.src = [reg(a)];
        else inst.target = target(a);
        if (op === 'JAL') inst.dst = 31;
      } else if (op === 'NOP') arity(0);
      else throw Error('不支持的指令 ' + op + '，请查看指令格式。');
      return inst;
    });
  }
  function state(initial) {
    const registers = Array(32).fill(0),
      memory = new Map();
    for (const part of initial
      .toUpperCase()
      .replace(/\s*=\s*/g, '=')
      .split(/[\s,，]+/)) {
      const m = part.match(/^(R\d+|M\[(\d+)\])=(-?\d+)$/);
      assert(m, '初值格式示例 R2=100 M[100]=9。');
      const val = +m[3];
      assert(val >= -2147483648 && val <= 2147483647, '初始值需为有符号 32 位整数。');
      if (m[2]) memory.set(aligned(+m[2]), val);
      else {
        const n = reg(m[1]);
        assert(n || !val, 'R0 恒为 0。');
        registers[n] = val;
      }
    }
    return { registers, memory };
  }
  function predict(policy, pc, target, counter) {
    switch (policy) {
      case '静态不跳':
        return false;
      case '静态跳转':
        return true;
      case '后跳前不跳':
        return target < pc;
      case '1 位预测':
        return counter === 1;
      case '2 位饱和计数器':
        return counter >= 2;
      default:
        throw Error('未知预测方式');
    }
  }
  function schedule(src, init, forward, policy, resolve, ports, direct) {
    const code = parse(src),
      { registers, memory } = state(init);
    const separated = ports === '指令数据分离',
      early = resolve === 'ID';
    const rows = [],
      events = [],
      writers = new Map(),
      busy = new Map(),
      updates = [],
      predictions = [],
      counters = new Map(),
      changes = [];
    let pc = 0,
      free = 1,
      prevEX = 1,
      count = 0,
      stalls = 0,
      structural = 0,
      flush = 0;
    const add = (t, msg, important = false) => {
      const a = (events[t] ??= []);
      if (important) a.unshift(msg);
      else a.push(msg);
    };
    function nextFetch(t, required) {
      while (!separated && busy.has(t)) {
        if (required) {
          structural++;
          add(t, '结构冲突：' + busy.get(t) + ' 在 MEM 读写数据，单端口不能同时取指。', true);
        }
        t++;
      }
      return t;
    }
    function start(i, f, wrong = false) {
      const r = { ...i, cells: [], id: 'I' + (rows.length + 1), wrong, f };
      rows.push(r);
      r.cells[f] = 'IF';
      add(f, r.id + ' 取指，PC = ' + i.pc * 4 + '，' + i.line + '。');
      return r;
    }
    while (pc < code.length) {
      assert(++count <= 48, '超过 48 条动态指令，请缩短循环或检查退出条件。');
      const inst = code[pc],
        { op, src, dst, branch, control, target } = inst;
      const f = nextFetch(free, true),
        r = start(inst, f),
        d = Math.max(f + 1, prevEX);
      const data = src.map((i) => registers[i]),
        [a, b] = data;
      const values = src.map((i, j) => 'R' + i + '=' + data[j]).join('，');
      const earlyUse = control && early;
      // WB writes before ID reads. All other producers can bypass only after the producing stage ends.
      const deps = src
        .map((k, i) => {
          const producer = writers.get(k);
          if (!producer) return null;
          const storeData = op === 'SW' && i === 1 && forward === '完整旁路';
          const offset = earlyUse ? -1 : storeData ? 1 : 0;
          const available = producer.x + (producer.op === 'LW' ? 2 : 1);
          const earliest = forward === '无旁路' ? producer.w + 1 : available - offset;
          return { producer, k, offset, earliest, available };
        })
        .filter(Boolean);
      const x = Math.max(d + 1, ...deps.map((q) => q.earliest)),
        m = x + 1,
        w = x + 2;
      Object.assign(r, { d, x, m, w });
      for (let t = f + 1; t < d; t++) r.cells[t] = '停';
      r.cells[d] = 'ID';
      r.cells[x] = 'EX';
      r.cells[m] = 'MEM';
      r.cells[w] = 'WB';
      add(
        d,
        r.id +
          ' 译码，' +
          (src.length ? '源寄存器 ' + src.map((i) => 'R' + i).join('、') : '无需通用源寄存器') +
          '。',
      );
      for (let t = d + 1; t < x; t++) {
        r.cells[t] = '停';
        stalls++;
        const dep = deps.find((q) => q.earliest === x),
          p = dep.producer;
        const why =
          forward === '无旁路'
            ? '等到第 ' + p.w + ' 拍 WB 先写后读'
            : (p.op === 'LW' ? 'LW 在 MEM 末才取得数据' : '运算结果在 EX 末才可用') +
              '，第 ' +
              dep.available +
              ' 拍才能送入 ' +
              (earlyUse ? 'ID' : 'EX');
        add(
          t,
          'RAW 暂停：' +
            r.id +
            ' 需要 ' +
            p.id +
            ' 产生的 R' +
            dep.k +
            '。' +
            why +
            '，冻结前端，EX 插入气泡。',
          true,
        );
      }
      for (const q of deps) {
        const p = q.producer;
        if (x - 1 >= p.w) continue;
        const dest = q.offset < 0 ? 'ID' : q.offset > 0 ? 'MEM 写数据' : 'EX';
        const t = x + q.offset;
        const via =
          q.offset === 1 && p.w < t
            ? '先转入 EX 再随指令传到 MEM'
            : (p.x + 1 === t ? 'EX/MEM' : 'MEM/WB') + ' → ' + dest;
        add(t, '旁路：' + p.id + ' 的 R' + q.k + ' 交给 ' + r.id + '，' + via + '。', true);
      }
      let val,
        next = pc + 1,
        address;
      if (Object.hasOwn(alu, op)) val = alu[op](a, b) | 0;
      if (op === 'SLLI') val = a << inst.imm;
      if (op === 'ADDI') val = (a + inst.imm) | 0;
      if (inst.memory) {
        busy.set(m, r.id);
        address = aligned(a + inst.imm);
        add(x, r.id + ' 算地址 ' + a + ' + (' + inst.imm + ') = ' + address + '。');
        if (op === 'LW') {
          val = memory.get(address) ?? 0;
          add(m, r.id + ' 读取 M[' + address + '] = ' + val + '，拍末可用。');
        } else {
          memory.set(address, b);
          changes.push([m, 'M[' + address + ']', b]);
          add(m, r.id + ' 将 ' + b + ' 写入 M[' + address + ']。');
        }
      } else if (!control)
        add(
          x,
          r.id +
            (op === 'NOP'
              ? ' 空操作。'
              : ' ' +
                op +
                '（' +
                values +
                (op === 'SLLI' ? '，逻辑左移 ' + inst.imm + ' 位' : op === 'ADDI' ? '，立即数 ' + inst.imm : '') +
                '）得到 ' +
                val +
                '。'),
        );
      if (!inst.memory) add(m, r.id + ' 经过 MEM，不读写数据存储器。');
      free = d;
      prevEX = x;
      if (control) {
        const decision = earlyUse ? x - 1 : x;
        const taken = !branch || tests[op](a, b);
        if (op === 'JR') {
          next = aligned(a) / 4;
          assert(next <= code.length, 'JR 目标超出本程序。');
        } else if (taken) next = target;
        if (op === 'JAL') val = 4 * (pc + 1);
        for (const u of updates)
          if (u.time < f && !u.applied) {
            u.applied = true;
            counters.set(u.pc, u.after);
          }
        const two = policy === '2 位饱和计数器',
          dynamic = two || policy === '1 位预测';
        const before = counters.get(pc) ?? (two ? 1 : 0);
        const guess = branch ? predict(policy, pc, target, before) : op !== 'JR' && direct === '目标已知';
        const predicted = guess ? target : pc + 1;
        const after = two ? Math.max(0, Math.min(3, before + (taken ? 1 : -1))) : +taken;
        const missed = predicted !== next;
        if (branch && dynamic) updates.push({ pc, time: decision, after });
        const info = { id: r.id, branch, decision, taken, guess, predicted, next, missed, before, after };
        predictions.push(info);
        add(f, r.id + ' 预测下一地址 ' + predicted * 4 + '。');
        add(
          decision,
          r.id +
            ' 在 ' +
            resolve +
            ' 判定' +
            (branch ? '（' + values + '）' : '') +
            '，实际' +
            (taken ? '跳转' : '顺序执行') +
            '到 ' +
            next * 4 +
            '，' +
            (missed ? '预测地址错误，清空错误路径' : '预测地址正确') +
            (branch && dynamic ? '，预测状态 ' + before + ' → ' + after : '') +
            '。',
          true,
        );
        if (missed) {
          // Only fall-through / target instructions in the supplied program can be drawn.
          const ff = nextFetch(d, false);
          if (predicted < code.length && ff <= decision) {
            const wrong = start(code[predicted], ff, true);
            wrong.flushAt = decision;
            for (let t = ff + 1; t <= decision; t++) wrong.cells[t] = '停';
            wrong.cells[decision] = ff === decision ? 'IF×' : early ? '停×' : 'ID×';
            flush++;
            if (
              ff < decision &&
              !early &&
              predicted + 1 < code.length &&
              nextFetch(decision, false) === decision
            ) {
              const wrong2 = start(code[predicted + 1], decision, true);
              wrong2.flushAt = decision;
              wrong2.cells[decision] = 'IF×';
              flush++;
            }
          }
          free = decision + 1;
        }
      }
      if (dst) {
        writers.set(dst, r);
        registers[dst] = val;
        changes.push([w, 'R' + dst, val]);
        add(w, r.id + ' 写回 R' + dst + ' = ' + val + '。');
      } else add(w, r.id + ' 离开流水线，不写通用寄存器。');
      pc = next;
    }
    const cycles = prevEX + 2,
      branches = predictions.filter((p) => p.branch);
    return {
      rows,
      events,
      changes: changes.sort((a, b) => a[0] - b[0]),
      predictions,
      cycles,
      count,
      stalls,
      structural,
      flush,
      correct: branches.filter((b) => b.guess === b.taken).length,
      branches: branches.length,
      registers,
      memory,
    };
  }
  function simulate(emit, ...params) {
    const p = schedule(...params),
      { cycles, count, stalls, structural, flush, branches, correct } = p;
    const compare = [
      ...new Set([
        ...forwards.map((v) => [v, params[3]].join('|')),
        ...(branches ? predictors.map((v) => [params[2], v].join('|')) : []),
      ]),
    ].map((key) => {
      const [fw, policy] = key.split('|'),
        z = schedule(params[0], params[1], fw, policy, ...params.slice(4));
      return {
        fw,
        policy,
        cycles: z.cycles,
        stalls: z.stalls,
        correct: z.correct,
        active: fw === params[2] && policy === params[3],
      };
    });
    const head = ['指令', ...Array.from({ length: cycles }, (_, i) => i + 1)];
    const summary = {
      cycles,
      count,
      stalls,
      structural,
      flush,
      branches,
      correct,
      compare,
      changes: p.changes,
      predictions: p.predictions,
    };
    for (let c = 1; c <= cycles; c++) {
      const detail = p.events[c] || ['等待流水线排空。'];
      const control = p.predictions.find((z) => z.decision === c);
      if (control) detail.sort((a, b) => Number(b.includes('判定')) - Number(a.includes('判定')));
      const rows = p.rows.map((r) => [
        r.id + '  ' + r.line,
        ...head.slice(1).map((t) => (t <= c ? r.cells[t] || '' : '')),
      ]);
      const note =
        c === cycles
          ? '完成 ' +
            count +
            ' 条有效指令，共 ' +
            cycles +
            ' 拍。CPI = ' +
            cycles +
            ' / ' +
            count +
            ' ≈ ' +
            (cycles / count).toFixed(2) +
            '。'
          : detail[0];
      emit(
        '第 ' +
          c +
          ' 拍' +
          (/暂停|冲突|旁路/.test(note)
            ? ' · ' + (note.includes('暂停') ? '数据暂停' : note.includes('冲突') ? '结构冲突' : '旁路')
            : ''),
        note,
        {
          type: 'table',
          head,
          rows,
          column: c,
          hot: [],
          mark: [],
          metric: count + ' 条 · ' + cycles + ' 拍',
          pipeline: summary,
          detail,
          wrong: p.rows.flatMap((r, i) => (r.wrong && r.flushAt <= c ? [i] : [])),
        },
      );
    }
  }
  return { fields, simulate, schedule, program, initial };
})();
if (typeof module !== 'undefined') module.exports = Pipeline;
