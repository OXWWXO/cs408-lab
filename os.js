'use strict';
function extendOS(labs) {
  const core = typeof module === 'undefined' ? Lab408 : require('./core.js');
  const pick = (id) => labs.find((l) => l.id === id);
  if (pick('syscall').lesson) return;
  const list = (text, min = 0, max = 999, n = 8) => core.numbers(text, '序列', min, max, n);
  const indices = (n) => Array.from({ length: n }, (_, i) => i);
  const col = (label, values, hot = []) => ({ label, values: [...values], hot, mark: [] });
  const table = (head, rows, hot = []) => ({ type: 'table', head, rows, hot, mark: [] });
  const option = (label, ...choices) => [label, choices[0], choices];
  const fmt = (a) => '[' + a.join(', ') + ']';
  const seq = (a) => a.map((i) => 'P' + i).join(' → ') || '空';
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  function install(id, summary, extra, method, pitfall, cases, simulate) {
    const lab = pick(id);
    lab.summary = summary;
    lab.fields.push(...extra);
    const params = (a = []) => lab.fields.map((f, i) => a[i] ?? f[1]);
    lab.lesson = {
      method,
      pitfall,
      cases: cases.map(([name, values, question, solution]) => ({
        name,
        values: params(values),
        question,
        solution,
      })),
    };
    lab.run = (input) => {
      const values = params(input).map((v, i) => {
        const [label, , spec, max] = lab.fields[i];
        const s = String(v).trim();
        check(s && s.length <= 500, '请检查参数「' + label + '」。');
        if (Array.isArray(spec)) check(spec.includes(s), '请选择有效的' + label + '。');
        if (typeof spec !== 'number') return s;
        check(/^\d+$/.test(s) && +s >= spec && +s <= max, label + ' 需在 ' + spec + ' 到 ' + max + ' 之间。');
        return +s;
      });
      const result = [];
      const emit = (title, note, view, ...detail) => result.push({ title, note, ...view, detail });
      simulate(emit, ...values);
      return result;
    };
  }

  pick('syscall').fields[0][2].push('非阻塞管道为空', '文件描述符无效', '到达文件末尾');
  install(
    'syscall',
    '从 read(fd, buf, count) 追踪 CPU 特权级、线程状态、设备中断与实际返回值。',
    [
      ['请求字节数', 1024, 1, 65536],
      ['可读字节（普通文件）', 600, 1, 65536],
      option('等待时调度', '切换到线程 B', '运行空闲线程'),
    ],
    '先验文件描述符，再判断是否有数据。普通文件本次读出 min(请求量, 剩余量)，返回实际字节数。阻塞时保存 A 的上下文，设备通知完成后 A 先转就绪，调度选中后才继续执行。这里按 POSIX 风格的用户态 read 接口讲解，忽略信号打断和预读。',
    '陷入内核会改变特权级，只有调度改换执行线程才计上下文切换。设备完成中断可以打断 B。读到 EOF 返回 0，非阻塞管道仍有写端但无数据时返回 −1 并设置 EAGAIN。',
    [
      [
        '命中与短读',
        ['缓存命中', 1024, 600],
        '只剩 600 B 时 read 会因为请求 1024 B 阻塞吗？',
        '读出 600 B 并返回 600，文件偏移前移 600。题设无缺页且发生缓存命中，无阻塞和线程切换。',
      ],
      [
        '中断唤醒',
        ['需等待设备', 4096, 8192],
        '设备等待期间调度 B，回到 A 一共切换几次？',
        'A→B、B→A 共 2 次。设备完成将 A 置为就绪，A 再次获得 CPU 后返回 4096 B。',
      ],
      [
        '非阻塞管道',
        ['非阻塞管道为空'],
        '写端仍打开，读空管道是 EOF 吗？',
        '不会读出字节，read 返回 −1，errno 为 EAGAIN，不进入阻塞队列。若所有写端都关闭且已读空，才返回 0。',
      ],
      [
        '错误路径',
        ['文件描述符无效'],
        'fd 无效会启动磁盘吗？',
        '描述符检查失败，read 返回 −1，errno 为 EBADF。没有设备 I/O，线程切换次数为 0。',
      ],
      [
        'EOF',
        ['到达文件末尾'],
        '文件没有剩余字节时会等待后续写入吗？',
        '本例读取的是普通文件，已处于 EOF，正数长度请求直接返回 0。',
      ],
    ],
    (emit, mode, count, available, when) => {
      const other = when === '切换到线程 B' ? 'B' : 'idle',
        wait = mode === '需等待设备',
        n = Math.min(count, available);
      const error = mode === '非阻塞管道为空' ? 'EAGAIN' : mode === '文件描述符无效' ? 'EBADF' : '';
      const result = error ? '-1 / ' + error : mode === '到达文件末尾' ? '0' : String(n);
      const steps = [];
      function add(title, note, detail, actor = 'A', state = '运行', sw = 0, level = '内核') {
        steps.push({ title, note, detail, actor, state, sw, level });
      }
      add(
        '准备参数',
        '线程 A 请求读取 ' + count + ' B，准备文件描述符、用户缓冲区和长度。',
        '此时仍在用户态，不允许直接编程设备控制器。',
        'A',
        '运行',
        0,
        '用户',
      );
      add(
        '系统调用陷入',
        '执行系统调用指令，保存返回位置与状态，转入内核入口。',
        '系统调用是同步的控制转移。CPU 仍在执行 A 对应的内核代码。',
      );
      add(
        '检查请求',
        error === 'EBADF'
          ? 'fd 不指向有效的打开文件，拒绝请求。'
          : '按 fd 查打开文件，核验读权限与用户缓冲区。',
        '从进程文件描述符表取得打开文件对象，非法 fd 无须进入设备层。',
      );
      if (error === 'EAGAIN')
        add(
          '立即返回',
          '管道暂无数据，写端仍打开。非阻塞模式不把 A 放入等待队列。',
          'EAGAIN 表示可以稍后重试。仅判断缓冲区为空无法判断管道已结束。',
        );
      else if (mode === '到达文件末尾')
        add('检查偏移', '普通文件偏移已到末尾，本次无需读盘。', '返回值为 0，数据和文件偏移保持不变。');
      else if (!error) {
        add(
          '查询页缓存',
          wait ? '目标数据尚未驻留，向设备提交请求。' : '数据已在内存，省去设备访问和唤醒。',
          '假设用户页在内存，内核无资源竞争，设备以 DMA 传输。',
        );
        if (wait) {
          add(
            '阻塞与调度',
            'A 等待 I/O，线程 ' + other + ' 获得 CPU。',
            'A 的内核执行现场被保存，A 不在就绪队列中。DMA 可以与 CPU 执行重叠。',
            other,
            '阻塞',
            1,
            other === 'B' ? '用户' : '内核',
          );
          add(
            '中断唤醒',
            '设备完成，处理程序确认中断并将 A 从阻塞队列移入就绪队列。',
            '此处只改变 A 的可调度性。中断到达时被打断的是 ' + other + '。',
            other,
            '就绪',
            1,
          );
          add(
            '调度返回',
            '调度器切回 A，继续此前中断的内核读路径。',
            '假设完成后即选中 A，累计 2 次线程上下文切换。',
            'A',
            '运行',
            2,
          );
        }
        add(
          '复制与更新',
          '复制 min(' + count + ', ' + available + ') = ' + n + ' B，文件偏移增加 ' + n + '。',
          n < count ? '读到文件尾形成短读，成功不要求填满缓冲区。' : '本次请求得到满足。',
          'A',
          '运行',
          wait ? 2 : 0,
        );
      }
      add(
        '回到用户态',
        '恢复现场，用户接口返回 ' + result + '。',
        '最终线程切换 ' +
          (wait ? 2 : 0) +
          ' 次。' +
          (error ? '用户态封装将错误映射到 errno。' : '调用方按实际返回量处理数据。'),
        'A',
        '运行',
        wait ? 2 : 0,
        '用户',
      );
      steps.forEach((s, i) =>
        emit(
          s.title,
          s.note,
          {
            type: 'flow',
            stages: steps.map((s) => s.title),
            i,
            rows: [col('当前线程 / 特权级 / A 状态', [s.actor, s.level, s.state], [2])],
            metric: '切换 ' + s.sw + ' 次',
            switches: s.sw,
            result: i === steps.length - 1 ? result : null,
          },
          s.detail,
          '线程 A：' + s.state + '，CPU 正执行 ' + s.actor + '，当前' + s.level + '态。',
        ),
      );
    },
  );

  const strategies = pick('schedule').fields[2][2];
  strategies.push('SRTF', '非抢占优先级', '抢占优先级', '三级反馈队列');
  install(
    'schedule',
    '按到达事件切分甘特图，分析抢占、响应、等待、周转与带权周转。',
    [['优先级（小数值优先）', '自动']],
    'A 为到达，B 为服务，S 为首次运行，F 为完成。响应 = S−A，周转 T = F−A，等待 = T−B，带权周转 = T/B。HRRN 按 (等待+B)/B 取最大。SRTF 按剩余时长抢占。三级反馈采用 q、2q 和 FCFS，高层新任务可抢占低层，被抢占者保留本层剩余时间片。',
    '单 CPU、每进程一个 CPU 区间，不计调度开销。时间片末的新到达者先入队，再把未完成者放回队尾。SRTF 和优先级只有严格更优才抢占。相同条件按到达先后和编号选择，自动优先级按编号递增。',
    [
      [
        '短任务抢占',
        ['0 1 2', '8 4 2', 'SRTF'],
        'P2 到达时谁先完成？',
        'P0 在 [0,1) 运行，P1 在 [1,2) 运行，P2 连续运行到 4。P1、P0 分别到 7、14 完成。周转为 14、6、2，均值 7.33。',
      ],
      [
        '时间片边界',
        ['0 2', '4 1', 'RR', 2],
        '时间 2 到达的 P1 应排在谁前面？',
        '先入队 P1，再重排 P0，故 P1 在 3 完成，P0 在 5 完成。两者首次运行时均未等待，平均响应 0。',
      ],
      [
        '抢占优先级',
        ['0 1 2', '5 3 1', '抢占优先级', 2, '3 1 2'],
        'P2 能否抢占 P1？',
        'P1 的数值 1 更小，P2 不能抢占。P1、P2、P0 的完成时间依次为 4、5、9。',
      ],
      [
        '三级反馈',
        ['0 3', '7 1', '三级反馈队列', 2],
        'P0 降级后遇到新任务，原时间片重置吗？',
        'P0 在第一层用 2 个单位，在第二层用 1 个单位后遇到 P1。P1 运行到 4，P0 继续剩余 3 个单位，再到第三层运行至 8。',
      ],
      [
        '响应比反转',
        ['0 1 5', '6 5 2', 'HRRN'],
        '在时刻 6 必定先运行更短的 P2 吗？',
        'P1 响应比 (5+5)/5 = 2，P2 为 (1+2)/2 = 1.5。P1 先运行到 11，P2 后运行到 13。',
      ],
    ],
    (emit, t, u, mode, q, pr) => {
      const a = list(t, 0, 50),
        b = list(u, 1, 20),
        n = a.length;
      check(n === b.length, '到达时刻和服务时长需一一对应。');
      const priority = mode.includes('优先级'),
        feedback = mode === '三级反馈队列',
        rr = mode === 'RR';
      const ps = !priority || pr === '自动' ? indices(n) : list(pr);
      check(ps.length === n, '请为每个进程填写一个优先级，或输入「自动」。');
      const left = [...b],
        start = Array(n).fill(null),
        done = Array(n).fill(null),
        level = Array(n).fill(0),
        budget = Array(n).fill(q);
      const ready = [],
        pending = indices(n).sort((i, j) => a[i] - a[j]),
        segments = [];
      let now = 0,
        previous = null;
      const enqueue = () => {
        while (pending.length && a[pending[0]] <= now) ready.push(pending.shift());
      };
      const ratio = (i) => (now - a[i] + b[i]) / b[i];
      const score = (i) =>
        mode === 'HRRN'
          ? -ratio(i)
          : mode === 'SJF'
            ? b[i]
            : mode === 'SRTF'
              ? left[i]
              : priority
                ? ps[i]
                : feedback
                  ? level[i]
                  : 0;
      const mean = (arr) => (arr.reduce((x, y) => x + y, 0) / n).toFixed(2);
      while (pending.length || ready.length) {
        const idle = !ready.length && a[pending[0]] > now;
        if (idle) {
          segments.push(['空闲', now, a[pending[0]]]);
          now = a[pending[0]];
          previous = null;
        }
        enqueue();
        if (!rr)
          ready.sort(
            (i, j) =>
              score(i) - score(j) ||
              (feedback ? 0 : i === previous ? -1 : j === previous ? 1 : a[i] - a[j] || i - j),
          );
        const before = ready
          .map(
            (i) =>
              'P' +
              i +
              (mode === 'HRRN'
                ? ' 比值 ' + ratio(i).toFixed(2)
                : priority
                  ? ' 优先级 ' + ps[i]
                  : feedback
                    ? ' 第 ' + (level[i] + 1) + ' 层'
                    : ' 余 ' + left[i]),
          )
          .join('、');
        const i = ready.shift(),
          from = now;
        start[i] ??= now;
        const available = feedback ? budget[i] : rr ? q : Infinity;
        let d = Math.min(available, left[i]);
        const nextArrival = pending.length ? a[pending[0]] : Infinity;
        if (mode === 'SRTF' || mode === '抢占优先级' || (feedback && level[i] > 0))
          d = Math.min(d, nextArrival - now);
        now += d;
        left[i] -= d;
        if (feedback) budget[i] -= d;
        segments.push(['P' + i, from, now]);
        enqueue();
        let reason;
        if (!left[i]) {
          done[i] = now;
          reason = '服务完成，周转 ' + now + '−' + a[i] + ' = ' + (now - a[i]);
        } else if (feedback && budget[i] === 0) {
          level[i]++;
          budget[i] = level[i] === 1 ? 2 * q : Infinity;
          ready.push(i);
          reason = '用完时间片，降到第 ' + (level[i] + 1) + ' 层';
        } else if (rr) {
          ready.push(i);
          reason = '时间片耗尽，回到就绪队尾';
        } else {
          ready.unshift(i);
          reason = '有新到达，在 ' + now + ' 重新选择';
        }
        previous = i;
        const final = done.every((v) => v !== null),
          turn = done.map((v, j) => (v === null ? null : v - a[j])),
          wait = turn.map((v, j) => (v === null ? null : v - b[j])),
          response = start.map((v, j) => (v === null ? null : v - a[j])),
          weighted = turn.map((v, j) => (v === null ? null : v / b[j]));
        const detail = [
          '时刻 ' + from + ' 候选：' + before + '。',
          'P' + i + ' 从 ' + from + ' 执行至 ' + now + '，' + reason + '。',
          '首次运行 ' + start[i] + '，响应 ' + start[i] + '−' + a[i] + ' = ' + response[i] + '。',
        ];
        if (idle) detail.unshift('到达之前 CPU 无就绪进程，甘特图留出空闲区间。');
        if (final)
          detail.push(
            '平均响应 ' +
              mean(response) +
              '，平均等待 ' +
              mean(wait) +
              '，平均周转 ' +
              mean(turn) +
              '，平均带权周转 ' +
              mean(weighted) +
              '。',
          );
        const state = table(
          ['进程', '到达', '服务', '剩余', '完成', '周转', '等待', '响应', '带权'],
          indices(n).map((j) => [
            'P' + j,
            a[j],
            b[j],
            left[j],
            done[j] ?? '—',
            turn[j] ?? '—',
            wait[j] ?? '—',
            response[j] ?? '—',
            weighted[j]?.toFixed(2) ?? '—',
          ]),
          [i],
        );
        emit(
          'P' + i + ' · [' + from + ', ' + now + ')',
          final ? detail.at(-1) : reason + '。',
          {
            ...state,
            done: [...done],
            segments: [...segments],
            response,
            wait,
            turn,
            weighted,
            metric: mode,
          },
          ...detail,
        );
      }
    },
  );

  const bankExample = pick('bank').fields.map((f) => f[1]);
  install(
    'bank',
    '检验请求上限、可用量与试分配后的安全性，在可行分支中自选进程。',
    [['追加申请（如 P1:1 0 2）', '无']],
    'Need = Max − Allocation。先查 Request ≤ Need，再查 Request ≤ Available。若都满足，则暂扣 Available、增加所分配额度、减少 Need，再从 Work = Available 开始安全性检查。完成某进程只需把该行 Allocation 加回 Work。这里同时按不同进程编号枚举安全序列数。',
    '按列逐项比较，即使总数足够也可能卡在某一列。超出声明是非法请求，暂不可用需要等待，试分配后不安全则回滚。模拟完成时资源归还仅为证明安全，实际批准请求后不会立刻收回全部资源。',
    [
      [
        '可批准请求',
        [...bankExample, 'P1:1 0 2'],
        'P1 申请 [1,0,2] 能立刻批准吗？',
        '试分配后可用 [2,3,0]，P1 的 Need 为 [0,2,0]。P1 完成后 Work = [5,3,2]，可依次让 P3、P0、P2、P4 完成，批准。',
      ],
      [
        '不安全回滚',
        [...bankExample, 'P4:3 3 0'],
        'P4 的请求没超额，为什么还要等待？',
        '试分配后的 Work = [0,0,2]。所有进程仍至少需要第 1 类或第 2 类资源，无法选出第一个完成者。撤销试分配并恢复 [3,3,2]。',
      ],
      [
        '可用量不足',
        [...bankExample, 'P0:0 4 0'],
        '第二类申请 4 个，何时检查安全性？',
        '申请未超过 Need，但 4 > Available 的 3。直接等待，尚未试分配。',
      ],
      [
        '超出声明',
        [...bankExample, 'P1:2 0 0'],
        '第一类可用 3 个，P1 能再要 2 个吗？',
        'P1 第一类 Need = 3−2 = 1，请求 2 超出其最大声明，立即拒绝。',
      ],
      [
        '两条路径',
        ['1', '1\n1', '2\n2', '自动', '无'],
        '安全序列是否唯一？',
        '两者都只差 1 个资源，P0 或 P1 均可先完成，共 2 条安全序列，最终 Work = 3。',
      ],
    ],
    (emit, t, u, v, order, request) => {
      const matrix = (text) => text.split(/\r?\n/).map((r) => list(r, 0, 999, 5));
      const origin = list(t, 0, 999, 5),
        original = matrix(u),
        max = matrix(v),
        n = original.length,
        sequence = [];
      const path = order === '自动' ? [] : list(order, 0, 7);
      let available = origin,
        alloc = original;
      const before = core.bank(origin, original, max);
      const details = [];
      const state = (s, status, hot = s.eligible) => ({
        ...table(
          ['进程', 'Need', 'Allocation', '状态'],
          alloc.map((r, i) => [
            'P' + i,
            s.need[i].join(' '),
            r.join(' '),
            sequence.includes(i) ? '已完成' : hot.includes(i) ? '选择 P' + i : '等待',
          ]),
          hot,
        ),
        seq: [...sequence],
        work: s.work,
        available: [...available],
        allocation: alloc,
        metric: status,
        status,
      });
      if (request !== '无') {
        const match = request.match(/^P?(\d+)\s*[:：]\s*(.+)$/i);
        check(match && +match[1] < n, '申请格式为 P进程编号:资源向量，例如 P1:1 0 2。');
        const i = +match[1],
          r = list(match[2], 0, 999, 5);
        check(r.length === origin.length, '请求向量列数必须和可用资源一致。');
        details.push(
          'P' +
            i +
            ' 申请 ' +
            fmt(r) +
            '，原 Need ' +
            fmt(before.need[i]) +
            '，原 Available ' +
            fmt(origin) +
            '。',
        );
        const excess = r.findIndex((x, j) => x > before.need[i][j]),
          shortage = r.findIndex((x, j) => x > origin[j]);
        if (excess !== -1 || shortage !== -1) {
          const j = excess !== -1 ? excess : shortage,
            limit = excess !== -1 ? before.need[i][j] : origin[j],
            status = excess !== -1 ? '超出声明' : '等待资源';
          return emit(
            status,
            '第 ' +
              (j + 1) +
              ' 类请求 ' +
              r[j] +
              ' > ' +
              (excess !== -1 ? 'Need ' : 'Available ') +
              limit +
              '，保留原分配。',
            state(before, status, []),
            ...details,
            '未试分配，当前状态仍为原始矩阵。',
          );
        }
        available = origin.map((x, j) => x - r[j]);
        alloc = original.map((row, k) => (k === i ? row.map((x, j) => x + r[j]) : row));
        details.push(
          '两道检查均通过。试分配后 Available = ' +
            fmt(available) +
            '，P' +
            i +
            ' 的 Allocation = ' +
            fmt(alloc[i]) +
            '。',
        );
      }
      // The finished set uniquely determines Work. Memoising its bit mask avoids re-enumerating each suffix.
      const memo = new Map();
      function count(prefix, mask) {
        if (memo.has(mask)) return memo.get(mask);
        const s = core.bank(available, alloc, max, prefix);
        const k = s.complete
          ? 1
          : s.eligible.reduce((sum, i) => sum + count([...prefix, i], mask | (1 << i)), 0);
        memo.set(mask, k);
        return k;
      }
      const total = count([], 0);
      const frames = [];
      while (true) {
        const s = core.bank(available, alloc, max, sequence);
        const remaining = count(
          sequence,
          sequence.reduce((mask, i) => mask | (1 << i), 0),
        );
        const reason = [...details];
        if (sequence.length) {
          const i = sequence.at(-1),
            prev = s.work.map((x, j) => x - alloc[i][j]);
          reason.push(
            'P' +
              i +
              ' 完成前 Need ' +
              fmt(s.need[i]) +
              ' ≤ ' +
              fmt(prev) +
              '。Work = ' +
              fmt(prev) +
              ' + ' +
              fmt(alloc[i]) +
              ' = ' +
              fmt(s.work) +
              '。',
          );
        }
        if (!s.complete) {
          reason.push(
            '当前可选 ' +
              s.eligible
                .map((i) => 'P' + i)
                .join('、')
                .concat(s.eligible.length ? '' : '无') +
              '。按当前前缀可完成的安全序列有 ' +
              remaining +
              ' 条。',
          );
          for (const [i, r] of s.need.entries()) {
            if (sequence.includes(i)) continue;
            const j = r.findIndex((x, j) => x > s.work[j]);
            if (j !== -1)
              reason.push(
                'P' + i + ' 第 ' + (j + 1) + ' 类尚需 ' + r[j] + ' > ' + s.work[j] + '，不能完成。',
              );
          }
        } else reason.push('全体进程可以依次完成。Work 恰好等于系统资源总量 ' + fmt(s.total) + '。');
        const status = request === '无' ? '安全序列 ' + total + ' 条' : s.complete ? '批准请求' : '试分配';
        const title = s.complete ? '安全序列' : s.unsafe ? '不安全状态' : 'Work = ' + fmt(s.work);
        const note = s.complete
          ? '安全顺序 ' + seq(sequence) + '。' + (request === '无' ? '' : '同意此次申请。')
          : s.unsafe
            ? '没有可完成的进程。'
            : '可选 ' +
              s.eligible.map((i) => 'P' + i).join('、') +
              '，当前前缀下共 ' +
              remaining +
              ' 条可行序列。';
        frames.push({ title, note, view: { ...state(s, status), total, remaining }, reason });
        if (!s.eligible.length) break;
        sequence.push(path[sequence.length] ?? s.eligible[0]);
      }
      if (path.length > sequence.length) throw Error('优先序列多于可完成的进程数。');
      for (const f of frames) emit(f.title, f.note, f.view, ...f.reason);
      if (request !== '无' && !total) {
        available = origin;
        alloc = original;
        sequence.length = 0;
        emit(
          '回滚试分配',
          '安全检查失败，撤销请求，可用资源恢复为 ' + fmt(origin) + '。',
          state(before, '回滚', []),
          '没有完整安全序列，只能让请求者等待。原始分配矩阵与 Available 一同恢复。',
        );
      }
    },
  );

  install(
    'buffer',
    '对照立即失败、排队阻塞和反向加锁，跟踪信号量与等待者。',
    [option('同步方式', '非阻塞尝试', '阻塞并唤醒', '错误：先锁后等')],
    '生产者先 P(empty)，再 P(mutex)，写入后 V(mutex)、V(full)。消费者先 P(full)，再 P(mutex)，读出后 V(mutex)、V(empty)。每个字母是一个独立线程的请求，等待队列先进先出。阻塞模式按记录型信号量显示有符号计数，负数的绝对值为等待线程数。',
    '缓冲区实物数可能与 full 的数值不同，例如唤醒时产品已预留给旧消费者。阻塞模式下每个请求执行至完成或等待，唤醒线程立即续跑。错误示例让线程持有 mutex 等待资源，形成循环依赖。',
    [
      [
        '先消费后生产',
        ['CCPP', 1, '阻塞并唤醒'],
        '前两个消费者都能继续吗？',
        '开始 full 从 0 减为 −2，两次生产各唤醒一个消费者。最终空位 1、产品 0、无人等待。',
      ],
      [
        '满时排队',
        ['PPPC', 2, '阻塞并唤醒'],
        '最后一次消费会让缓冲区只剩一件吗？',
        'P3 在满时等待，C4 取走 1 号产品并唤醒 P3。P3 立即补入 3 号产品，最终存有 2、3。',
      ],
      [
        '反向加锁',
        ['CP', 1, '错误：先锁后等'],
        '容量为 1，为什么同样一对生产消费会停住？',
        'C1 持有 mutex 再等待 full，P2 要先取得 mutex 才可生产。两者互等，无法唤醒。',
      ],
      [
        '丢弃失败请求',
        ['CCPP', 1, '非阻塞尝试'],
        '不保留失败请求会发生什么？',
        '前两次消费立即失败，P3 成功，P4 遇满失败。共完成 1 次，最终 full = 1。',
      ],
    ],
    (emit, t, n, mode) => {
      const ops = t.toUpperCase();
      check(/^[PC]{1,32}$/.test(ops), '请输入 1 至 32 个 P 或 C。');
      const waiting = { P: [], C: [] },
        items = [];
      let product = 0,
        completed = 0,
        owner = null,
        lockQueue = 0;
      function show(i, x, title, note, why, reserved = false) {
        const empty = n - items.length - waiting.P.length - Number(reserved && x === 'C'),
          full = items.length - waiting.C.length - Number(reserved && x === 'P');
        const mutex = owner ? 0 - lockQueue : 1;
        const queued = [...waiting.P.map((i) => 'P' + (i + 1)), ...waiting.C.map((i) => 'C' + (i + 1))];
        if (lockQueue) queued.push('锁等待 ' + lockQueue);
        emit(
          title,
          note,
          {
            type: 'cells',
            rows: [
              col('请求', ops, [i]),
              col('缓冲区', [...items, ...Array(n - items.length).fill('·')], indices(items.length)),
              col('empty / full / mutex', [empty, full, mutex]),
              col('等待线程', queued.length ? queued : ['—']),
            ],
            metric: '完成 ' + completed + ' 次',
            empty,
            full,
            mutex,
            completed,
            items: [...items],
            deadlocked: !!owner && lockQueue > 0,
          },
          why,
          '缓冲区实存 ' +
            items.length +
            ' 件，empty = ' +
            empty +
            '，full = ' +
            full +
            '，mutex = ' +
            mutex +
            '。',
        );
      }
      function execute(x, i, resumed = false) {
        const who = x + (i + 1),
          producing = x === 'P',
          other = producing ? 'C' : 'P',
          sem = producing ? 'empty' : 'full',
          verb = producing ? '生产' : '消费';
        if (owner) {
          lockQueue++;
          show(
            i,
            x,
            '锁等待',
            who + ' 等待 ' + owner + ' 占有的 mutex。',
            owner + ' 在等待资源，持有 mutex 使后续线程无法改变缓冲区。',
          );
          return;
        }
        if (!resumed && (producing ? items.length === n : !items.length)) {
          if (mode === '非阻塞尝试') {
            show(
              i,
              x,
              verb + '失败',
              who + ' 无法立即取得 ' + sem + '，本次请求结束。',
              '非阻塞尝试不排队，信号量不变。',
            );
            return;
          }
          waiting[x].push(i);
          if (mode === '错误：先锁后等') owner = who;
          show(
            i,
            x,
            verb + '阻塞',
            who + ' 等待 ' + sem + '。',
            owner
              ? '错误顺序：先 P(mutex) 再等待资源。此时 mutex 保持 0。'
              : 'P(' + sem + ') 使计数变负，线程进入等待队列，尚未取得 mutex。',
          );
          return;
        }
        const value = producing ? ++product : items.shift();
        if (producing) items.push(value);
        completed++;
        const next = waiting[other].shift();
        show(
          i,
          x,
          who + (resumed ? ' 被唤醒' : ' 完成'),
          verb + '产品 ' + value + '。' + (next != null ? '唤醒 ' + other + (next + 1) + '。' : ''),
          (resumed ? '等待条件已满足，无须再次 P(' + sem + ')。' : '已取得 ' + sem + '。') +
            '持锁' +
            (producing ? '放入' : '取出') +
            '产品，释放 mutex 后执行 V(' +
            (producing ? 'full' : 'empty') +
            ')。' +
            (next != null ? '资源已预留给被唤醒者。' : ''),
          next != null,
        );
        if (next != null) execute(other, next, true);
      }
      [...ops].forEach((x, i) => execute(x, i));
    },
  );

  pick('page').fields[2][2].push('改进 Clock');
  install(
    'page',
    '逐次检查命中、缺页、脏页写回与 Clock 指针，比较不同置换策略。',
    [
      ['写操作位置（从 1 起）', '无'],
      ['预装页号（由旧到新）', '无'],
    ],
    'FIFO 看装入先后，LRU 看上次使用，OPT 淘汰未来最晚再访问的页。Clock 从指针起扫描，遇访问位 1 则清零跳过。改进 Clock 先找 (访问,修改)=(0,0)，再找 (0,1) 并清除扫描过的访问位，如有必要重复两轮。',
    '预装页按输入顺序从框 0 起放置，FIFO 按装入时间、LRU 按上次访问时间由旧到新排列。预装页的访问位和修改位初始均为 0，不计入本次缺页和 I/O。访问不在内存的页即使有空框也计缺页。写入会置脏位，淘汰脏页才计一次额外写回。按需调页且无预取，忽略结束时刷盘。页框增加时 FIFO 的缺页数可能反而增加，LRU 和 OPT 不会。OPT 需要预知将来。',
    [
      [
        'FIFO 三框',
        ['1 2 3 4 1 2 5 1 2 3 4 5', 3, 'FIFO'],
        '给定经典访问串，三个页框有几次缺页？',
        '前七次都缺页，第 8、9 次命中，第 10、11 次缺页，第 12 次命中。共 9 次。',
      ],
      [
        'Belady 异常',
        ['1 2 3 4 1 2 5 1 2 3 4 5', 4, 'FIFO'],
        '增加一个页框能减少多少次缺页？',
        '增加到 4 框反而有 10 次缺页。相较 3 框多 1 次，说明 FIFO 不具有栈包含性质。',
      ],
      [
        '脏页写回',
        ['1 2 3 1', 2, 'FIFO', '1'],
        '第 1 次访问写入，4 次访问共多少次磁盘 I/O？',
        '4 次缺页读入，加上淘汰页 1 的 1 次脏页写回，总计 5 次。',
      ],
      [
        '改进 Clock',
        ['1 2 3 1', 2, '改进 Clock', '1'],
        '需要淘汰时两个访问位均为 1，谁先离开？',
        '先扫描清访问位，下一轮优先淘汰干净页 2。页 1 保留，末次命中。缺页 3 次，写回 0 次。',
      ],
    ],
    (emit, t, n, mode, writes, preload) => {
      const xs = list(t, 0, 99, 32),
        written = new Set(writes === '无' ? [] : list(writes, 1, xs.length, 32)),
        initial = preload === '无' ? [] : core.numbers(preload, '预装页号', 0, 99, n);
      check(new Set(initial).size === initial.length, '预装页号不能重复。');
      const pages = Array(n).fill('·'),
        ref = Array(n).fill(0),
        dirty = Array(n).fill(0),
        last = Array(n).fill(-1),
        history = [];
      initial.forEach((v, j) => {
        pages[j] = v;
        last[j] = j + 1 - initial.length;
      });
      if (initial.length) history.push([...pages, '—']);
      const lruOrder = () => indices(n)
        .filter((j) => pages[j] !== '·')
        .sort((a, b) => last[a] - last[b])
        .map((j) => pages[j])
        .join(' → ');
      let hand = initial.length % n,
        faults = 0,
        backs = 0;
      xs.forEach((x, i) => {
        let k = pages.indexOf(x);
        const miss = k < 0,
          write = written.has(i + 1),
          detail = [];
        if (i === 0 && initial.length)
          detail.push(
            '访问前已装入页 ' + fmt(initial) + '，访问位和修改位均为 0，不计缺页或 I/O。' +
              (mode.includes('Clock') ? '指针从框 ' + hand + ' 开始。' : ''),
          );
        const scan = (wantDirty) => {
          for (let j = 0; j < n; j++) {
            const z = (hand + j) % n;
            if (!ref[z] && dirty[z] === wantDirty) return z;
            if (wantDirty) ref[z] = 0;
          }
          return -1;
        };
        let old;
        if (miss) {
          faults++;
          k = pages.indexOf('·');
          if (k < 0) {
            if (mode === 'FIFO') {
              k = hand;
              detail.push('按装入顺序选框 ' + k + '。命中不会改变 FIFO 指针。');
            }
            if (mode === 'LRU') {
              k = last.indexOf(Math.min(...last));
              detail.push('置换前由旧到新为 ' + lruOrder() + '，淘汰最久未使用的页 ' + pages[k] + '。');
            }
            if (mode === 'OPT') {
              const next = pages.map((v) => {
                const z = xs.indexOf(v, i + 1);
                return z < 0 ? Infinity : z + 1;
              });
              k = next.indexOf(Math.max(...next));
              detail.push(
                '各框下次出现位置 ' +
                  fmt(next.map((x) => (x === Infinity ? '∞' : x))) +
                  '，最晚使用的框 ' +
                  k +
                  ' 被替换。相同则取较小框号。',
              );
            }
            if (mode === 'Clock') {
              const cleared = [];
              while (ref[hand]) {
                cleared.push(hand);
                ref[hand] = 0;
                hand = (hand + 1) % n;
              }
              k = hand;
              detail.push(
                (cleared.length ? '清除框 ' + fmt(cleared) + ' 的访问位，' : '') +
                  '选择首个访问位为 0 的框 ' + k + '。',
              );
            }
            if (mode === '改进 Clock') {
              detail.push(
                '从框 ' +
                  hand +
                  ' 开始，扫描前的 (访问,修改) 为 ' +
                  pages.map((_, j) => '(' + ref[j] + ',' + dirty[j] + ')').join(' ') +
                  '。',
              );
              for (let pass = 0; pass < 4 && k === -1; pass++) {
                k = scan(pass % 2);
                detail.push(
                  '第 ' +
                    (pass + 1) +
                    ' 轮找 (0,' +
                    (pass % 2) +
                    ')，' +
                    (k >= 0 ? '选择框 ' + k : '未找到') +
                    (pass % 2 ? '，清除本轮跳过项的访问位。' : '。'),
                );
              }
            }
          }
          old = pages[k];
          if (dirty[k]) {
            backs++;
            detail.push('页 ' + old + ' 为脏页，淘汰前写回磁盘。');
          }
          pages[k] = x;
          dirty[k] = 0;
          hand = (k + 1) % n;
        } else detail.push('在框 ' + k + ' 命中，更新访问位和最近使用次序。');
        ref[k] = 1;
        if (write) dirty[k] = 1;
        last[k] = i + 1;
        if (mode === 'LRU') detail.push('本次访问后由旧到新为 ' + lruOrder() + '。');
        if (mode.includes('Clock'))
          detail.push('操作后访问位 ' + ref.join('') + '，下一指针为 ' + hand + '。');
        detail.push(
          '缺页率 ' +
            faults +
            '/' +
            (i + 1) +
            ' = ' +
            ((100 * faults) / (i + 1)).toFixed(1) +
            '%，读入 ' +
            faults +
            ' 次，写回 ' +
            backs +
            ' 次，共 ' +
            (faults + backs) +
            ' 次 I/O。星号标记脏页。',
        );
        history.push([...pages.map((v, j) => v + (dirty[j] ? '*' : '')), miss ? '缺' : '中']);
        const view = table(
          ['访问', ...(initial.length ? ['初态'] : []), ...xs.map((v, j) => v + (written.has(j + 1) ? '写' : ''))],
          [
            ...indices(n).map((j) => ['框 ' + j, ...history.map((h) => h[j])]),
            ['结果', ...history.map((h) => h[n])],
          ],
        );
        emit(
          (write ? '写' : '读') + '页 ' + x + (miss ? ' · 缺页' : ' · 命中'),
          (miss ? (old === '·' ? '使用空框 ' + k : '框 ' + k + ' 淘汰页 ' + old) : '框 ' + k + ' 命中') +
            '，共 ' +
            (faults + backs) +
            ' 次磁盘访问。',
          {
            ...view,
            column: history.length,
            faults,
            backs,
            pages: [...pages],
            metric: '缺页 ' + faults + ' · 写回 ' + backs,
          },
          ...detail,
        );
      });
    },
  );

  pick('inode').fields[0] = ['逻辑块号或字节偏移', 1040, 0, Number.MAX_SAFE_INTEGER];
  install(
    'inode',
    '从字节偏移或逻辑块号定位直接及一至三级间接索引，统计实际读盘次数。',
    [
      option('地址宽度（字节）', '4', '8', '2'),
      option('输入单位（零基）', '逻辑块号', '字节偏移'),
      option('缓存状态', '仅 inode 在内存', '全部冷启动', '索引全部命中', '数据也命中'),
    ],
    '设块大小 B、指针宽度 d，每个索引块有 p = B/d 项。直接区、各一级、二级、三级入口依次覆盖 n、p、p²、p³ 个数据块。逐段扣除，剩余编号转成 p 进制，各位从高到低即各层索引。',
    '每种间接级别各一个入口。只计算单次读取一个已有数据块，文件已定位，不计目录路径。冷启动含一次 inode 读取。地址宽度只用于计算扇出，模型不额外限制文件系统的物理盘容量。若字节偏移恰是块大小的倍数，已进入下一块。',
    [
      [
        '直接区末尾',
        [11, 12, 4],
        '第 11 号逻辑块需要经过索引块吗？',
        '12 个直接指针覆盖块 0 到 11，inode 已在内存，只读 1 次数据块。',
      ],
      [
        '跨入二级',
        [1036, 12, 4],
        '首个二级间接块的逻辑编号是多少？',
        'p = 4096/4 = 1024。块 12 至 1035 使用一级，1036 恰进二级，索引 [0,0]，共读 3 次。',
      ],
      [
        '三级与偏移',
        [67384449, 12, 1, '4', '字节偏移', '全部冷启动'],
        '在三级间接区内，块内偏移和读盘次数各多少？',
        '块长 1024，逻辑块 65805，块内偏移 129。三级起点 12+256+65536 = 65804，索引 [0,0,1]。冷启动共 1+3+1 = 5 次。',
      ],
      [
        '索引命中',
        [1040, 12, 4, '4', '逻辑块号', '索引全部命中'],
        '越过一级后索引为多少，还要读几次盘？',
        '1040−12−1024 = 4，二级索引 [0,4]。索引均已缓存，只需读数据块 1 次。',
      ],
    ],
    (emit, address, n, b, width, unit, cache) => {
      const size = b * 1024,
        p = size / +width,
        bytes = unit === '字节偏移',
        k = bytes ? Math.floor(address / size) : address,
        offset = bytes ? address % size : 0;
      const caps = [n, p, p * p, p ** 3],
        limit = caps.reduce((a, b) => a + b);
      check(k < limit, '逻辑块号超出范围，最大为 ' + (limit - 1) + '。');
      let r = k,
        depth = 0;
      const detail = [
        'B = ' + size + ' 字节，每个指针 ' + width + ' 字节，扇出 p = ' + p + '。',
        bytes
          ? address + ' = ' + k + ' × ' + size + ' + ' + offset + '。'
          : '逻辑块号 ' + k + ' 从 0 开始计数。',
        '各级覆盖块数 ' + fmt(caps) + '，总计 ' + limit + ' 个逻辑块。',
      ];
      while (r >= caps[depth]) {
        detail.push('扣除 ' + caps[depth] + ' 块后剩 ' + (r - caps[depth]) + '。');
        r -= caps[depth++];
      }
      const digits = indices(depth).map((j) => Math.floor(r / p ** (depth - j - 1)) % p);
      const visits = [['inode', cache === '全部冷启动', '根据逻辑编号定位 inode 中的入口。']];
      if (!depth) visits.push(['直接指针 ' + r, false, '直接指针保存在 inode 内，本步没有额外索引块开销。']);
      digits.forEach((v, i) =>
        visits.push([
          '索引 ' + v,
          ['仅 inode 在内存', '全部冷启动'].includes(cache),
          '第 ' +
            (i + 1) +
            ' 层下标 = ⌊' +
            r +
            ' / ' +
            p +
            '^' +
            (depth - i - 1) +
            '⌋ mod ' +
            p +
            ' = ' +
            v +
            '。',
        ]),
      );
      visits.push(['块 ' + k, cache !== '数据也命中', '在数据块内偏移 ' + offset + ' 字节处读取。']);
      let reads = 0;
      visits.forEach(([title, miss, reason], i) => {
        reads += +miss;
        emit(
          title,
          reason + (miss ? '读盘 1 次。' : '无需读盘。'),
          {
            type: 'flow',
            stages: visits.map((v) => v[0]),
            i,
            rows: [col('索引路径', depth ? digits : [r], [i - 1]), col('逻辑块 / 块内偏移', [k, offset])],
            reads,
            depth,
            digits,
            k,
            offset,
            metric: '读盘 ' + reads + ' 次',
          },
          ...detail,
          '已累计读盘 ' + reads + ' 次。',
        );
      });
    },
  );

  const disk = pick('disk');
  disk.fields[2][0] = '调度策略';
  disk.fields[2][2].push('C-LOOK');
  install(
    'disk',
    '分辨请求点、物理端点和循环回卷，计算总磁头移动量和平均寻道距离。',
    [option('初始方向', '递增', '递减'), option('回卷计费', '计入回卷', '忽略回卷')],
    '所有请求同时到达。FCFS 按原顺序，SSTF 每次选最近者，平局按请求先后。SCAN 到物理边界再反向，LOOK 只到本向最后一个请求。循环算法沿同一方向服务，C-SCAN 回到对端边界，C-LOOK 回到对侧最远请求。',
    '磁道 0 到 199。最后一条请求完成即结束。平均寻道距离以请求总数为分母，不把端点移动当成请求。忽略回卷只改变计费，不改变轨迹。FCFS 与 SSTF 不使用初始方向。计算总访问时间还需加上旋转等待和传输时间。',
    [
      [
        '端点与折返',
        ['20 70 90', 50, 'SCAN'],
        '递增方向为什么不能在 90 掉头？',
        'SCAN 的轨迹 50→70→90→199→20，计 20+20+109+179 = 328。相同输入 LOOK 仅为 110。',
      ],
      [
        '循环回卷',
        ['20 70 90', 50, 'C-LOOK'],
        '循环 LOOK 是否需要走到 199？',
        '依次移动 20、20、70 个磁道，总计 110。若忽略 90 到 20 的回卷，则只计 40。',
      ],
      [
        '递减扫描',
        ['20 70 90', 50, 'C-SCAN', '递减'],
        '先递减并计回卷时总距离多少？',
        '50→20→0→199→90→70。总计 30+20+199+109+20 = 378 个磁道。',
      ],
      [
        '相等与重复',
        ['50 60 40 40', 50, 'SSTF'],
        '相等距离和重复请求如何处理？',
        '先原地完成 50，再从同距的 60 与 40 中选先到的 60。两个 40 都服务，总计 30，平均 7.5。',
      ],
    ],
    (emit, t, s, m, dir, billing) => {
      const a = list(t, 0, 199, 16),
        n = a.length,
        path = [s],
        plan = [],
        sign = dir === '递增' ? 1 : -1;
      const move = (x, label = '服务请求', wrap = false) => plan.push({ x, label, wrap });
      if (m === 'SSTF') {
        let head = s;
        while (a.length) {
          const diff = a.map((x) => Math.abs(x - head)),
            j = diff.indexOf(Math.min(...diff));
          head = a.splice(j, 1)[0];
          move(head, '最近请求');
        }
      } else if (m === 'FCFS') a.forEach((x) => move(x));
      else {
        a.sort((x, y) => sign * (x - y));
        const ahead = a.filter((x) => (x - s) * sign >= 0),
          behind = a.filter((x) => (x - s) * sign < 0);
        ahead.forEach((x) => move(x));
        if (behind.length) {
          const edge = sign > 0 ? 199 : 0;
          if (m.endsWith('SCAN') && (ahead.at(-1) ?? s) !== edge) move(edge, '到达端点');
          if (m === 'C-SCAN') {
            if (behind[0] === 199 - edge) move(behind.shift(), '回卷并服务', true);
            else move(199 - edge, '回卷至端点', true);
          } else if (m === 'C-LOOK') move(behind.shift(), '回卷并服务', true);
          else behind.reverse();
          behind.forEach((x) => move(x));
        }
      }
      let distance = 0,
        physical = 0;
      plan.forEach(({ x, label, wrap }, j) => {
        const from = path.at(-1),
          d = Math.abs(x - from),
          bill = wrap && billing === '忽略回卷' ? 0 : d;
        distance += bill;
        physical += d;
        path.push(x);
        emit(
          label + ' ' + x,
          '|' + x + ' − ' + from + '| = ' + d + '，计入 ' + bill + '，累计 ' + distance + '。',
          {
            type: 'disk',
            path: [...path],
            count: plan.length,
            distance,
            physical,
            metric: '累计 ' + distance + ' 磁道',
          },
          '磁头轨迹 ' + path.join(' → ') + '。',
          '物理移动 ' +
            physical +
            '，计费距离 ' +
            distance +
            '。' +
            (j === plan.length - 1
              ? '平均寻道距离 ' + distance + ' / ' + n + ' = ' + (distance / n).toFixed(2) + '。'
              : ''),
        );
      });
    },
  );
}
if (typeof module !== 'undefined') module.exports = extendOS;
