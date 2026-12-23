'use strict';
function extendArchitecture(labs) {
  const get = (id) => labs.find((l) => l.id === id);
  const row = (label, values, hot = [], mark = []) => ({ label, values, hot, mark });
  const cells = (...rows) => ({ type: 'cells', rows });
  const table = (head, rows, hot = []) => ({ type: 'table', head, rows, hot, mark: [] });
  const round = (x) => Number(x.toPrecision(6));
  function check(x, msg) {
    if (!x) throw Error(msg);
  }
  function integers(t, max = 65535, limit = 30) {
    const a = t.split(/[\s,，]+/);
    check(
      a.length <= limit && a.every((x) => /^\d+$/.test(x) && +x <= max),
      '请输入最多 ' + limit + ' 个 0 至 ' + max + ' 的整数。',
    );
    return a.map(Number);
  }
  function expand(id, more, fn) {
    const lab = get(id);
    lab.fields.push(...more);
    lab.run = (input = []) => {
      const args = lab.fields.map(([label, def, options, max], i) => {
        const value = String(input[i] ?? def).trim();
        check(value && value.length <= 500, '请检查' + label + '的长度。');
        if (Array.isArray(options)) check(options.includes(value), '选项无效。');
        if (typeof options === 'number') {
          check(
            /^-?\d+$/.test(value) && +value >= options && +value <= max,
            label + '应为 ' + options + ' 到 ' + max + ' 的整数。',
          );
          return +value;
        }
        return value;
      });
      const states = [];
      fn(
        (title, note, shape, ...detail) => states.push({ title, note, detail: [note, ...detail], ...shape }),
        ...args,
      );
      return states;
    };
  }
  function lesson(id, method, pitfall, examples) {
    const l = get(id);
    l.lesson = {
      method,
      pitfall,
      cases: examples.map(([name, v, question, solution]) => ({
        name,
        values: l.fields.map((f, i) => v[i] ?? f[1]),
        question,
        solution,
      })),
    };
  }

  lesson(
    'pipeline',
    '先按程序顺序标出源寄存器、目的寄存器和数据就绪时刻。再对每个源找最近一条写它的指令。ALU 在 EX 末、LW 在 MEM 末产生结果。无旁路时等 WB 前半拍写入，ID 后半拍才读。完整旁路还允许在 SW 的 MEM 拍送入写数据。最后沿实际 PC 走一遍，只清空判定时还在错误路径上的年轻指令。',
    '单发射顺序五级，字节编址，每条指令 4 字节，无延迟槽。分支可选 ID 或 EX 末判定，有旁路时 ID 比较器也能接收上一拍的结果。直接分支目标可在取指时预测，JR 默认顺序取指。控制指令和 SW 也经过 WB 槽但不写通用寄存器。理想周期 = 动态有效指令数 + 4；实际损失看最终时间线，不能把清空行数直接当作损失拍数。',
    [
      [
        'LW 紧邻使用',
        [],
        '第 4 拍为什么不能把 R1 直接送进 ADD？',
        'LW 第 4 拍末才读出 9，ADD 在 EX 开始就要用它。延迟 1 拍后第 5 拍算出 9 + 3 = 12。5 条有效指令用 5 + 4 + 1 = 10 拍，SW 最后写入 M[104] = 10。',
      ],
      [
        '无旁路 RAW',
        ['ADD R1,R4,R6; SUB R3,R1,R6; OR R7,R3,R1', null, '无旁路'],
        '两处相邻依赖，等写回需要几拍？',
        '每条消费者都要等生产者 WB 同拍读寄存器。两处各停 2 拍，总计 3 + 4 + 4 = 11 拍。',
      ],
      [
        '调度消除暂停',
        ['LW R1,0(R2); OR R8,R4,R6; ADD R3,R1,R4; SW R3,4(R2)'],
        '在 LW 后插入独立运算，能否消除气泡？',
        'OR 不读取 R1，把 ADD 的 EX 推迟到第 5 拍。完整旁路下 4 条指令只用 8 拍，M[104] = 12。',
      ],
      [
        'SW 写数据',
        ['LW R1,0(R2); SW R1,4(R2); LW R3,4(R2)'],
        '加载值是要存入的内容，必须停吗？',
        'SW 第 4 拍算地址只用 R2，第 5 拍 MEM 才需要 R1。完整旁路下不停，读回 9；仅 EX 旁路需多等一拍。',
      ],
      [
        'SW 算地址',
        ['LW R1,0(R2); SW R4,0(R1)', 'R2=100 R4=3 M[100]=12'],
        '把同一个 R1 用作基址会怎样？',
        'SW 在 EX 就要读到地址 12，因此暂停 1 拍，总计 7 拍。最终 M[12] = 3。',
      ],
      [
        '分支误判',
        ['BEQ R4,R6,hit; ADDI R7,R0,99; SW R4,0(R2); hit: ADD R3,R4,R6', 'R2=100 R4=3 R6=3 M[100]=9'],
        '预测不跳但实际跳转时，哪两条错误指令会被取消？',
        '第 3 拍 EX 判等，清空 ID 的 ADDI 和 IF 的 SW。下一拍从字节地址 12 取 ADD。只有 2 条有效指令，共 8 拍，R7 和内存保持不变。改为 ID 判定只损失 1 拍。',
      ],
      [
        '预测跳转落空',
        ['BNE R4,R4,skip; ADDI R1,R0,7; skip: OR R3,R1,R4', null, null, '静态跳转'],
        '若预测跳转、实际不跳，目标行是否还会出现？',
        '比较同一个 R4，BNE 不成立。错误路径中的 OR 被清掉，在 ADDI 后重新取 OR，最终 R3 = 7。',
      ],
      [
        '循环与 2 位预测',
        ['ADDI R1,R0,4; loop: ADDI R1,R1,-1; BNE R1,R0,loop; ADD R3,R1,R4', null, null, '2 位饱和计数器'],
        '循环分支实际为跳、跳、跳、不跳，计数器如何变化？',
        '各静态分支独立，2 位初态 01，达到 10 才预测跳。状态依次为 10、11、11、10，方向命中 2/4。10 条有效指令加填排空 4 拍、两次误判各 2 拍，共 18 拍。',
      ],
      [
        'LW 后分支',
        ['LW R1,0(R2); BEQ R1,R4,yes; ADDI R5,R0,1; yes: NOP', 'R2=100 R4=9 M[100]=9', null, null, 'ID'],
        '把比较器提前到 ID，为什么数据暂停反而增加？',
        'ID 第 3 拍读不到加载值，需等到第 5 拍才可比较，数据暂停 2 拍。误判清空后续 ADDI，目标 NOP 第 6 拍取指。',
      ],
      [
        'J 跳转',
        ['J dst; ADDI R1,R0,7; SW R4,0(R2); dst: ADDI R1,R0,2'],
        '无条件跳转一定零代价吗？',
        '顺序取指、EX 末判定时丢弃两条指令，总计 8 拍。若取指即知目标，直接从 PC=12 继续，共 6 拍。',
      ],
      [
        'JAL 和 JR',
        [
          'JAL func; J done; func: ADDI R1,R0,8; JR R31; done: ADD R3,R1,R4',
          null,
          null,
          null,
          null,
          null,
          '目标已知',
        ],
        '返回地址在哪里，JR 返回后执行哪条指令？',
        'JAL 将下一条地址 4 写入 R31。JR 返回 PC=4，J 再到 PC=16。忽略延迟槽，R3 最终为 8 + 3 = 11。',
      ],
      [
        '单端口冲突',
        ['LW R1,0(R2); ADD R8,R4,R6; OR R9,R4,R6; SUB R7,R8,R4; NOP', null, null, null, null, '统一单端口'],
        '没有紧邻的加载依赖，为何取指仍空一拍？',
        '第 4 拍 LW 读取数据，IF 与 MEM 争用同一端口。第 4 条指令推迟至第 5 拍取指，合计 10 拍。',
      ],
    ],
  );
  for (const c of get('pipeline').lesson.cases) c.values[0] = c.values[0].replace(/;\s*/g, '\n');
  get('cpu').summary = '比较指令混合、主频与局部优化对执行时间的影响。';
  expand(
    'cpu',
    [
      ['各类指令条数比', '1 2 1'],
      ['各类 CPI', '1 2 3'],
      ['计算口径', '指定 CPI', ['指定 CPI', '加权 CPI']],
      ['可优化耗时占比（%）', 60, 0, 100],
      ['局部加速倍数', 3, 1, 100],
    ],
    (emit, n, c, f, mix, cost, mode, percent, speed) => {
      if (mode === '加权 CPI') {
        const a = integers(mix, 10000, 8),
          b = integers(cost, 1000, 8),
          sum = a.reduce((s, x) => s + x, 0),
          weighted = a.map((x, i) => x * b[i]);
        check(a.length === b.length && sum && b.every(Boolean), '比例与 CPI 等长，总权重和各 CPI 须为正。');
        c = weighted.reduce((s, x) => s + x, 0) / sum;
        emit(
          '加权 CPI',
          'Σ(比例 × CPI) / Σ比例 = (' + weighted.join(' + ') + ') / ' + sum + ' ≈ ' + round(c) + '。',
          cells(row('比例', a), row('每类 CPI', b), row('权重乘积', weighted)),
        );
      }
      const t = (n * c) / f,
        ratio = 1 - percent / 100 + percent / 100 / speed;
      emit(
        '时钟与吞吐',
        '每周期 ' + round(1000 / f) + ' ns，平均每秒 ' + round(f / c) + ' 百万条指令。',
        cells(row('百万周期', [round(n * c)]), row('MIPS', [round(f / c)])),
        '频率单位 MHz，百万指令数与百万周期的单位前缀会抵消。',
      );
      emit(
        'CPU 时间',
        n + ' × ' + round(c) + ' / ' + f + ' ≈ ' + round(t) + ' 秒。',
        cells(row('原时间 / s', [round(t)]), row('可优化 / s', [round((t * percent) / 100)])),
      );
      emit(
        '整体加速 ' + round(1 / ratio) + ' 倍',
        '新时间为 ' +
          round(t * ratio) +
          ' 秒，速度比 = 1 / (' +
          round(1 - percent / 100) +
          ' + ' +
          percent / 100 +
          ' / ' +
          speed +
          ')。',
        { type: 'meters', labels: ['原耗时 / s', '优化后 / s'], values: [round(t), round(t * ratio)], i: 1 },
        '固定部分耗时 ' + round(t * (1 - percent / 100)) + ' 秒。占比按原始执行时间计算。',
      );
    },
  );
  lesson(
    'cpu',
    '时钟周期是频率的倒数。先求动态指令的加权 CPI，再用 T = IC × CPI / f。局部优化按 Amdahl 定律，加速比 = 1 / (1−p+p/s)。',
    '指令占比不能直接代替时间占比。MIPS 高也可能要执行更多指令，比较同一任务的实际时间。',
    [
      [
        '混合指令',
        [100, 1, 1000, '2 1 1', '1 2 4', '加权 CPI'],
        '三类指令条数比 2∶1∶1，平均 CPI 是多少？',
        '(2×1+1×2+1×4)/4 = 2。1 亿条共用 2 亿拍，1 GHz 下耗时 0.2 秒。',
      ],
      [
        '局部加速',
        [500, 2, 1000, null, null, null, 75, 3],
        '75% 的时间提速三倍，整体呢？',
        '原耗时 1 秒，优化后 0.25+0.75/3=0.5 秒，整体 2 倍。',
      ],
      [
        '瓶颈不变',
        [100, 4, 2000, null, null, null, 0, 100],
        '未覆盖实际负载的优化有用吗？',
        '100×4/2000=0.2 秒。可优化部分为 0%，所以仍需 0.2 秒。',
      ],
    ],
  );
  const bits = (v, n) => [...(v >>> 0).toString(2).padStart(n, '0').slice(-n)];
  const plus = get('add');
  plus.name = '补码加减法';
  plus.summary = '逐位观察进位、借位与 CF、OF、ZF、SF，切换机器字长。';
  plus.fields = plus.fields.map(([label, v]) => [label, v, -32768, 65535]);
  expand(
    'add',
    [
      ['运算', '加法', ['加法', '减法']],
      ['位宽', '8', ['8', '16']],
      ['输入解释', '有符号', ['有符号', '无符号']],
    ],
    (emit, x, y, op, width, mode) => {
      const n = +width,
        mod = 2 ** n,
        sub = op === '减法',
        signed = mode === '有符号',
        lo = signed ? -mod / 2 : 0,
        hi = lo + mod - 1;
      check(
        [x, y].every((v) => v >= lo && v <= hi),
        '该模式允许 ' + lo + ' 至 ' + hi + '，请修改操作数。',
      );
      const a = bits(x, n),
        b = bits(sub ? ~y : y, n),
        z = Array(n).fill('·');
      let carry = +sub,
        v = 0;
      emit(
        '形成运算数',
        sub
          ? 'A − B = A + 按位取反的 B + 1。最低位进位初始化为 1。'
          : '两个操作数按固定位宽编码，最低位初始进位为 0。',
        cells(row('A', a), row('B', bits(y, n)), row(sub ? '取反 B' : '加数', b)),
      );
      for (let j = n - 1; j >= 0; j--) {
        const cin = carry,
          total = +a[j] + +b[j] + carry;
        z[j] = total & 1;
        carry = total >> 1;
        v = cin ^ carry;
        emit(
          '位 ' + (n - 1 - j) + ' · ' + (j === 0 ? '符号位置' : '从低到高'),
          a[j] + ' + ' + b[j] + ' + ' + cin + ' = ' + total + '，写入 ' + z[j] + '，向高位进 ' + carry + '。',
          cells(row('A', a, [j]), row(sub ? '取反 B' : 'B', b, [j]), row('结果', z.slice(), [j])),
          j
            ? '当前进位作为下一位的输入。'
            : '最高位输入进位与输出进位异或，OF = ' + cin + ' ⊕ ' + carry + ' = ' + v + '。',
        );
      }
      const u = parseInt(z.join(''), 2),
        s = u >= mod / 2 ? u - mod : u,
        cf = carry ^ Number(sub);
      emit(
        '结果 ' + (signed ? s : u),
        'CF = ' + cf + '，OF = ' + v + '，ZF = ' + Number(!u) + '，SF = ' + z[0] + '。',
        cells(row('机器结果', z, [0]), row('CF / OF / ZF / SF', [cf, v, +!u, z[0]])),
        '精确值 ' + (sub ? x - y : x + y) + '。同一位串按无符号读作 ' + u + '，按补码读作 ' + s + '。',
        sub ? '这里 CF 表示借位，等于最高位输出进位取反。' : '加法 CF 是最高位输出进位。',
        mode + '运算应看 ' + (signed ? 'OF' : 'CF') + '，本次' + ((signed ? v : cf) ? '越界。' : '未越界。'),
      );
    },
  );
  lesson(
    'add',
    '先定字长，再写补码。求差把减数逐位取反并令最低位进位为 1。保留低 n 位，最高位进位与次高位进位异或得 OF。',
    '有符号加法只会在同号加出异号时溢出，减法则看异号相减。无符号减法这里采用 CF=1 表示借位的约定。',
    [
      [
        '正溢出',
        [127, 1],
        '127 + 1 会产生进位吗？',
        '01111111 + 1 得 10000000，CF=0、OF=1，按补码读作 −128。',
      ],
      [
        '无符号借位',
        [2, 5, '减法', '8', '无符号'],
        '2 − 5 在字节中如何表示？',
        '舍去高位后为 253，CF=1 表示借位，按有符号读为 −3。',
      ],
      ['最小负数', [-128, 1, '减法'], '−128 再减 1 呢？', '精确值 −129 超下界。保留 8 位得到 127，OF=1。'],
      ['进位归零', [255, 1, '加法', '8', '无符号'], '255 + 1 的零标志？', '低八位全零，CF=1，ZF=1，OF=0。'],
    ],
  );
  get('float').fields[0][0] = '十进制数或 0x 位型';
  get('float').summary = '从十进制或十六进制位型辨认正规数、非正规数、零与特殊值。';
  expand(
    'float',
    [
      ['运算', '解码', ['解码', '加法', '减法']],
      ['第二个数（十进制）', '0.5'],
    ],
    (emit, t, op, b) => {
      const dv = new DataView(new ArrayBuffer(4));
      const show = (x) => (Object.is(x, -0) ? '-0' : String(x));
      const dec = (x) => {
        check(
          /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(x),
          '请输入十进制数或用 0x 开头的 8 位十六进制串。',
        );
        return Math.fround(+x);
      };
      if (/^0x/i.test(t)) {
        check(/^(0x)?[\da-f]{8}$/i.test(t), '位型需恰好 8 个十六进制数字。');
        dv.setUint32(0, parseInt(t, 16));
      } else dv.setFloat32(0, dec(t));
      function decode() {
        const x = dv.getUint32(0),
          s = x >>> 31,
          e = (x >>> 23) & 255,
          f = x & 8388607,
          value = dv.getFloat32(0);
        const kind = e === 255 ? (f ? 'NaN' : '无穷大') : e ? '正规数' : f ? '非正规数' : '零';
        const draw = (k) =>
          cells(
            row('符号', [s], k === 0 ? [0] : []),
            row('阶码', bits(e, 8), k === 1 ? [0, 1, 2, 3, 4, 5, 6, 7] : []),
            row('小数高 11 位', bits(f, 23).slice(0, 11)),
            row('小数低 12 位', bits(f, 23).slice(11)),
          );
        emit(
          '位型 0x' + x.toString(16).padStart(8, '0').toUpperCase(),
          '符号位 ' + s + '，阶码 ' + e + '，小数域 ' + f + '。',
          draw(0),
        );
        emit(
          kind,
          e === 255
            ? '阶码全 1，检查小数域是否为零。'
            : e
              ? '阶码减 127 得 ' + (e - 127) + '，有效数有隐藏的 1。'
              : '阶码为零，使用指数 −126，隐藏位为 0。',
          draw(1),
        );
        emit(
          kind + ' · ' + show(value),
          '存储值 ' + show(value) + '，尾数字段的整数值为 ' + f + '。',
          draw(2),
          e < 255
            ? '(−1)^' + s + ' × (' + (e ? 1 : 0) + ' + ' + f + '/2²³) × 2^' + (e ? e - 127 : -126) + '。'
            : '特殊值不代入正规数公式。',
        );
        return value;
      }
      const a = decode();
      if (op !== '解码') {
        const y = dec(b),
          exp = (v) => {
            dv.setFloat32(0, v);
            return Math.max(1, (dv.getUint32(0) >>> 23) & 255) - 127;
          };
        const x = exp(a),
          z = exp(y),
          raw = op === '加法' ? a + y : a - y;
        emit(
          '对阶与舍入',
          Number.isFinite(a) && Number.isFinite(y)
            ? '有效指数差 ' + Math.abs(x - z) + '。向较大的指数对齐，较小阶一侧的有效数右移。'
            : '含特殊值，按浮点特殊值规则处理。',
          cells(row('输入 A', [show(a)]), row('输入 B', [show(y)]), row('舍入前近似值', [show(raw)])),
          '两个操作数先转为单精度，计算后按最近值、相同距离取偶数舍入到单精度。',
        );
        dv.setFloat32(0, raw);
        decode();
      }
    },
  );
  lesson(
    'float',
    '先拆出 1、8、23 位三段。一般阶码 E 的实际指数为 E−127；E=0 时用 −126 且隐藏位为 0。全 1 阶码另作分类。',
    '加减操作数先量化到 binary32。结果展示对阶差和舍入后的位型，舍入前的数字是宿主浮点近似。NaN 运算的载荷位可能随平台变化。',
    [
      [
        '最小非正规数',
        ['0x00000001'],
        '为什么数值不是 2⁻¹²⁷？',
        '隐藏位为 0，唯一的 1 在小数第 23 位，结果为 2⁻¹²⁶ × 2⁻²³ = 2⁻¹⁴⁹。',
      ],
      ['负零', ['0x80000000'], '符号位为 1，其余全零表示什么？', '这是 −0。它和 +0 数值相等，位型不同。'],
      ['无穷大', ['0x7F800000'], '阶码全 1、小数全零呢？', '符号为正，表示正无穷。把末位改为 1 将得到 NaN。'],
      [
        '舍入到偶数',
        ['16777216', '加法', '1'],
        '2²⁴ 加 1 会增大吗？',
        '此处相邻单精度值间距为 2，精确和位于中点。偶数舍入取回 16777216。',
      ],
      [
        '抵消',
        ['1.5', '减法', '1.25'],
        '减法后如何规格化？',
        '1.1₂ − 1.01₂ = 0.01₂ = 1.0₂ × 2⁻²，得到 0.25。',
      ],
    ],
  );
  const cache = get('cache');
  cache.fields[0][0] = '字节地址 · W 前缀表示写';
  cache.summary = '拆分地址，比较映射、替换、写入策略与平均访问时间。';
  expand(
    'cache',
    [
      ['行数', '4', ['4', '8', '16']],
      ['块长（B）', '16', ['4', '8', '16', '32', '64']],
      ['替换策略', 'LRU', ['LRU', 'FIFO']],
      ['写命中', '写回', ['写回', '直写']],
      ['写缺失', '写分配', ['写分配', '非写分配']],
      ['命中代价（ns）', 2, 1, 9999],
      ['主存事务（ns）', 40, 1, 9999],
    ],
    (emit, t, mapping, size, bytes, policy, write, allocate, hitCost, penalty) => {
      const n = +size,
        b = +bytes,
        ways = mapping === '全相联' ? n : mapping === '直接映射' ? 1 : 2,
        g = n / ways;
      const sequence = t.toUpperCase().split(/[\s,，]+/);
      check(
        sequence.length <= 48 &&
          sequence.every((x) => /^[RW]?\d+$/.test(x) && +x.replace(/^[RW]/, '') < 65536),
        '最多 48 次读写，示例 0 R16 W32，地址 0 至 65535。',
      );
      const lines = Array.from({ length: n }, () => ({ block: -1, last: -1, dirty: false, enter: -1 }));
      const seen = new Set(),
        shadow = [];
      let hits = 0,
        reads = 0,
        writes = 0;
      sequence.forEach((v, i) => {
        const addr = +v.replace(/^[RW]/, ''),
          store = v[0] === 'W',
          block = Math.floor(addr / b),
          off = addr % b,
          group = block % g,
          tag = Math.floor(block / g);
        const choices = Array.from({ length: ways }, (_, j) => j + group * ways);
        let j = choices.find((k) => lines[k].block === block);
        const hit = j != null,
          skip = !hit && store && allocate === '非写分配',
          initial = !seen.has(block);
        let effect = '';
        if (hit) hits++;
        else if (skip) {
          writes++;
          effect = '非写分配，绕过 Cache 直接写主存。';
        } else {
          j = choices.find((k) => lines[k].block === -1);
          if (j == null) {
            const field = policy === 'LRU' ? 'last' : 'enter';
            j = choices.reduce((a, c) => (lines[a][field] <= lines[c][field] ? a : c));
            effect = policy + ' 淘汰块 ' + lines[j].block + '。';
            if (lines[j].dirty) {
              writes++;
              effect += '脏块先写回。';
            }
          }
          lines[j] = { block, dirty: false, enter: i };
          reads++;
          effect += '调入块 ' + block + '。';
        }
        if (!skip) {
          lines[j].last = i;
          if (store) {
            if (write === '写回') {
              lines[j].dirty = true;
              effect += '置脏位。';
            } else {
              writes++;
              effect += '同步写主存。';
            }
          }
        }
        const why = hit
          ? '有效位和标记均匹配。'
          : initial
            ? '首次引用此块。'
            : allocate === '写分配' && policy === 'LRU'
              ? shadow.includes(block)
                ? '同容量全相联 LRU 仍可命中，属于冲突缺失。'
                : '同容量全相联 LRU 也会缺失，属于容量缺失。'
              : '当前组无匹配的有效行。';
        seen.add(block);
        if (shadow.includes(block)) shadow.splice(shadow.indexOf(block), 1);
        shadow.unshift(block);
        shadow.length = Math.min(shadow.length, n);
        const avg = round(hitCost + ((reads + writes) * penalty) / (i + 1));
        emit(
          (store ? '写' : '读') + addr + ' · ' + (hit ? '命中' : '缺失'),
          '块号 ' + block + '，组 ' + group + '，Tag ' + tag + '，偏移 ' + off + '。' + why + effect,
          {
            ...table(
              ['行', '组', 'V', '块', 'Tag', '脏', '最近访问'],
              lines.map((l, k) => [
                k,
                Math.floor(k / ways),
                +(l.block >= 0),
                l.block < 0 ? '—' : l.block,
                l.block < 0 ? '—' : Math.floor(l.block / g),
                +l.dirty,
                l.last + 1 || '—',
              ]),
              skip ? [] : [j],
            ),
            metric: '命中 ' + hits + '/' + (i + 1),
            hits,
            reads,
            writes,
            avg,
          },
          '16 位地址 = 标记 ' +
            (16 - Math.log2(g * b)) +
            ' 位 + 组号 ' +
            Math.log2(g) +
            ' 位 + 块内偏移 ' +
            Math.log2(b) +
            ' 位。',
          '累计读主存 ' +
            reads +
            ' 次，写 ' +
            writes +
            ' 次。每次访问先查 Cache，平均 ' +
            hitCost +
            ' + (' +
            reads +
            ' + ' +
            writes +
            ') × ' +
            penalty +
            ' / ' +
            (i + 1) +
            ' ≈ ' +
            avg +
            ' ns。',
        );
      });
    },
  );
  lesson(
    'cache',
    '字节地址先整除块长，再将块号对组数取余。只有有效位为 1 且标记相同才命中。组满先决定牺牲行，检查脏位，再装入新块。',
    '冷启动，16 位地址，主存各事务等时串行，写分配先读块，末尾不强制刷脏。全相联 LRU 影子表只在 LRU 写分配时用于区分冲突和容量缺失。',
    [
      [
        '直接映射冲突',
        ['0 64 0 64'],
        '四次都访问第 0 组，命中多少次？',
        '块 0 和块 4 相互覆盖，命中 0/4。换两路组相联则后两次命中。',
      ],
      [
        '脏块写回',
        ['W0 4 64'],
        '有几次额外主存操作？',
        '写 0 取块并置脏，4 命中，64 先写回脏块再读新块。2 读 1 写，平均 42 ns。',
      ],
      [
        '非写分配',
        ['W0 W0 0 4', null, null, null, null, '直写', '非写分配'],
        '第二次写 0 会命中吗？',
        '两次写都绕过 Cache，读 0 才装入，读 4 命中。共命中 1/4。',
      ],
      [
        'LRU 与 FIFO',
        ['0 32 0 64 0', '两路组相联'],
        '第三次访问刷新了哪种替换顺序？',
        '块 0、2、4 同组。LRU 淘汰块 2，最后命中，合计 2/5；FIFO 淘汰块 0，仅命中 1/5。',
      ],
    ],
  );
  const address = get('address');
  address.fields[0][2].push('立即寻址', '寄存器寻址', '间接寻址', '寄存器间接', '基址加变址');
  address.summary = '算有效地址与操作数，区分寻址次数、位移缩放、对齐与端序。';
  expand(
    'address',
    [
      ['间接指针值', 2048, 0, 65535],
      ['变址寄存器', 3, 0, 9999],
      ['位移倍率', '1', ['1', '2', '4']],
      ['内存示例值', 4660, 0, 65535],
      ['端序', '小端', ['小端', '大端']],
    ],
    (emit, m, d, b, p, index, scale, value, endian) => {
      const direct = m === '立即寻址' || m === '寄存器寻址',
        ind = m === '间接寻址';
      const result = m === '寄存器寻址' ? b : d;
      if (direct) {
        emit('读取指令字段', m + '不需要额外数据访存。', cells(row('字段', [d]), row('寄存器', [b])));
        emit('取得操作数', '操作数为 ' + result + '。', cells(row('操作数', [result])));
        return;
      }
      const relative = m === '相对寻址',
        reg = m === '寄存器间接';
      const addr = ind
        ? p
        : reg
          ? b
          : m === '直接寻址'
            ? d
            : b + d * (relative ? +scale : 1) + (m === '基址加变址' ? index : 0);
      check(
        addr >= 0 && addr <= 65534 && (!ind || (d >= 0 && d <= 65534)),
        '本题读两个字节，起始地址应在 0 至 65534。',
      );
      emit(
        '确定地址来源',
        ind
          ? '先访问 M[' + d + '] 得到指针 ' + p + '。'
          : relative
            ? '基准是下一条指令 PC。位移先乘 ' + scale + '。'
            : reg
              ? '寄存器中存放的是地址。'
              : '从指令和寄存器确定地址。',
        cells(row('指令字段', [d]), row('基准寄存器', [b])),
      );
      const formula = reg
        ? String(b)
        : ind
          ? 'M[' + d + ']'
          : m === '直接寻址'
            ? String(d)
            : b +
              ' + (' +
              d +
              ')' +
              (relative ? ' × ' + scale : '') +
              (m === '基址加变址' ? ' + ' + index : '');
      emit(
        'EA = ' + addr,
        formula +
          ' = ' +
          addr +
          '。' +
          (addr % 2 ? '跨越两个对齐的字，若硬件允许非对齐访问可能需要拆分。' : '按 2 字节对齐。'),
        cells(row('有效地址', [addr])),
      );
      const parts = [value >> 8, value & 255].map((x) => x.toString(16).toUpperCase().padStart(2, '0'));
      if (endian === '小端') parts.reverse();
      emit(
        '操作数 ' + value,
        '按' + endian + '存放。取指之外需 ' + (ind ? 2 : 1) + ' 次逻辑读内存。',
        cells(row('低地址 → 高地址', [addr, addr + 1]), row('字节（十六进制）', parts)),
        '示例数据为 16 位无符号字。端序只改变字节布局，不改变数值。',
      );
    },
  );
  lesson(
    'address',
    '先判定给的是立即数、寄存器值还是地址。相对地址用下一条 PC 加有符号位移乘题设倍率。间接寻址先读出指针，再以指针访存。',
    '不把取指算进操作数访存次数。本例 16 位字节地址，不做回绕。指针值和内存字由题目分别给出。',
    [
      ['相对回跳', [null, -4, 1024, null, null, '4'], '位移按字计，目标字节地址？', '1024 + (−4)×4 = 1008。'],
      [
        '间接指针',
        ['间接寻址', 48],
        'M[48]=2048，还要访问哪里？',
        '先读指针，再访问 M[2048]，共两次数据访存。',
      ],
      [
        '非对齐大端',
        ['基址加变址', 0, 1000, 2048, 3, '1', 4660, '大端'],
        '0x1234 从哪个字节开始存？',
        'EA=1000+0+3=1003，低地址先存 12，高地址存 34，跨越两个对齐字。',
      ],
    ],
  );
  get('bus').summary = '对比突发与逐字传输，计入等待、握手、双沿和总线利用率。';
  expand(
    'bus',
    [
      ['方式', '突发', ['突发', '逐字']],
      ['每次寻址开销（周期）', 1, 1, 8],
      ['每次等待（周期）', 0, 0, 8],
      ['数据沿', '单沿', ['单沿', '双沿']],
    ],
    (emit, w, n, f, mode, a, delay, edge) => {
      const rate = edge === '单沿' ? 1 : 2,
        burst = mode === '突发',
        peak = ((f * w) / 8) * rate;
      let cycles = 0;
      for (let i = 0; i < n; i++) {
        if (!i || !burst) {
          cycles += a + delay;
          emit(
            '寻址与等待',
            '地址 ' + a + ' 拍，等待 ' + delay + ' 拍，累计 ' + cycles + ' 拍。',
            cells(row('已传数据份数', [i]), row('总周期', [cycles])),
          );
        }
        if (!burst || i % rate === 0) cycles++;
        const bandwidth = ((i + 1) * w * f) / 8 / cycles;
        emit(
          '传输 D' + i,
          '已传 ' +
            ((i + 1) * w) / 8 +
            ' B，耗时 ' +
            round((cycles * 1000) / f) +
            ' ns，实际带宽 ' +
            round(bandwidth) +
            ' MB/s。',
          cells(
            row(
              '数据拍',
              Array.from({ length: n }, (_, k) => 'D' + k),
              [i],
            ),
            row('周期 / 利用率', [cycles, round((bandwidth / peak) * 100) + '%']),
          ),
          '理论峰值 ' + peak + ' MB/s。双沿只加速数据阶段，非整周期向上取整。',
        );
      }
    },
  );
  lesson(
    'bus',
    '传输量 = 数据份数 × 位宽 / 8。突发共用一次地址和等待时间；逐字模式每个字都重新寻址。带宽 = 传输量 / 总时间。',
    '区分时钟周期与数据拍。这里每字占一个数据拍，双沿每周期最多两拍，单独的地址阶段和等待阶段各按整周期占用。',
    [
      [
        '突发传输',
        ['32', 8, 100],
        '32 位总线发 8 份数据，寻址 1 拍，带宽多少？',
        '32 B / 90 ns ≈ 355.56 MB/s。',
      ],
      [
        '逐字等待',
        ['32', 8, 100, '逐字', 1, 2],
        '每字额外等待两周期呢？',
        '每字 1+2+1=4 拍，8 字 32 拍，实际 100 MB/s。',
      ],
      [
        '双沿奇数拍',
        ['64', 5, 100, '突发', 1, 0, '双沿'],
        '5 个数据拍需几个时钟周期？',
        '数据 3 周期，地址 1 周期。40 B / 40 ns = 1000 MB/s。',
      ],
    ],
  );
}
if (typeof module !== 'undefined') module.exports = extendArchitecture;
