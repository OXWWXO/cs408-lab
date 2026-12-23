'use strict';
const experiments = (() => {
  const core = typeof module === 'undefined' ? Lab408 : require('./core.js');
  const list = [];
  function lab(id, chapter, name, summary, fields, simulate) {
    list.push({
      id,
      chapter,
      name,
      summary,
      fields,
      run(input = fields.map((f) => f[1])) {
        const vals = fields.map(([label, , limit, max], i) => {
          const v = String(input[i] ?? '').trim();
          if (!v || v.length > 500) throw Error('请检查「' + label + '」的长度。');
          if (Array.isArray(limit) && !limit.includes(v)) throw Error('请选择有效选项。');
          if (typeof limit !== 'number') return v;
          if (!/^-?\d+$/.test(v) || +v < limit || +v > max)
            throw Error(label + ' 请输入 ' + limit + ' 到 ' + max + ' 的整数。');
          return +v;
        });
        const frames = [];
        const emit = (title, note, view) => frames.push({ title, note, ...view });
        simulate(emit, ...vals);
        return frames;
      },
    });
  }
  const arr = (t, min = 0, max = 99, n = 15) => core.numbers(t, '序列', min, max, n);
  const row = (label, values, hot = [], mark = []) => ({ label, values: [...values], hot, mark });
  const cells = (...rows) => ({ type: 'cells', rows });
  const bars = (a, hot = [], mark = []) => ({ type: 'bars', ...row('', a, hot, mark) });
  const flow = (emit, stages, notes, extra = []) =>
    stages.forEach((s, i) => emit(s, notes[i], { type: 'flow', stages, i, rows: extra[i] || [] }));
  const table = (head, rows, hot = [], mark = []) => ({ type: 'table', head, rows, hot, mark });
  const indices = (n) => Array.from({ length: n }, (_, i) => i);
  const seq = ['输入序列', '38 16 47 12 65 29 54 83 41 73 20 36 92 68 57'];
  lab(
    'growth',
    0,
    '算法增长速度',
    '逐轮增加输入规模，观察操作次数的差距。',
    [
      ['输入规模 n', 16, 2, 64],
      ['对照算法', '平方循环', ['平方循环', '逐项遍历', '反复折半']],
    ],
    (emit, n, mode) => {
      for (let i = 1; i <= n; i++) {
        const counts = [Math.floor(Math.log2(i)) + 1, i, i * i],
          j = ['反复折半', '逐项遍历', '平方循环'].indexOf(mode);
        emit(
          '规模 n = ' + i,
          mode + '需要 ' + counts[j] + ' 次操作。折半模型从正整数开始，整除 2 直到归零。',
          { type: 'meters', labels: ['折半', '线性', '平方'], values: counts, i: j },
        );
      }
    },
  );
  lab(
    'insert',
    1,
    '顺序表插入',
    '从尾部往前腾出空位，避免覆盖尚未移动的元素。',
    [
      ['原表', '12 24 36 48 60'],
      ['插入下标（从 0 起）', 2, 0, 14],
      ['新元素', 30, 0, 99],
    ],
    (emit, t, k, x) => {
      const a = arr(t, 0, 99, 14);
      if (k > a.length) throw Error('插入下标不能超过表长 ' + a.length);
      a.push('·');
      emit('预留空间', '尾部多开一个空位。', cells(row('顺序表', a, [k], [a.length - 1])));
      for (let i = a.length - 1; i > k; i--) {
        a[i] = a[i - 1];
        a[i - 1] = '·';
        emit(
          '后移 ' + a[i],
          '把下标 ' + (i - 1) + ' 的元素移到 ' + i + '。',
          cells(row('顺序表', a, [i], [i - 1])),
        );
      }
      a[k] = x;
      emit('插入完成', '共移动 ' + (a.length - 1 - k) + ' 个元素。', cells(row('顺序表', a, [k])));
    },
  );
  lab(
    'queue',
    2,
    '栈与队列',
    '比较相同操作在栈和队列中取出的元素。',
    [
      ['操作序列（−1 表示取出）', '3 5 7 -1 9 -1 -1 4'],
      ['结构', '队列', ['队列', '栈']],
    ],
    (emit, t, mode) => {
      const a = [],
        out = [],
        ops = arr(t, -1, 99),
        queue = mode === '队列';
      ops.forEach((x, i) => {
        let note;
        if (x === -1) {
          note = a.length ? '取出 ' + (queue ? a.shift() : a.pop()) + '。' : '结构为空，无法取出。';
          if (note.startsWith('取出')) out.push(+note.slice(3, -1));
        } else {
          a.push(x);
          note = '从右端加入 ' + x + '。';
        }
        emit(
          x === -1 ? '取出元素' : '加入元素',
          note + (queue ? '左端为队头，先进先出。' : '右端为栈顶，后进先出。'),
          cells(
            row('操作', ops, [i]),
            row(mode, a.length ? a : ['空'], [queue ? 0 : a.length - 1]),
            row('已取出', out.length ? out : ['—']),
          ),
        );
      });
    },
  );
  lab('heap', 3, '大顶堆建堆', '从最后一个非叶结点开始，逐层向上调整为大顶堆。', [seq], (emit, t) => {
    const a = arr(t, -999, 999, 31),
      p = Math.floor(a.length / 2) - 1;
    core.heap(a).forEach((s, k) => {
      const i = k === 0 ? p : s.hot[0],
        j =
          s.hot[1] ??
          (i >= 0 && 2 * i + 1 < a.length
            ? 2 * i + 2 < a.length && s.array[2 * i + 2] > s.array[2 * i + 1]
              ? 2 * i + 2
              : 2 * i + 1
            : -1);
      emit(
        s.kind,
        k === 0 && p >= 0
          ? '最后一个非叶结点的下标为 ⌊' + a.length + '/2⌋ − 1 = ' + p + '，先检查值为 ' + a[p] + ' 的子树。'
          : s.note,
        { type: 'tree', ...row('', s.array, [i], [j]), metric: '交换 ' + s.swaps + ' 次' },
      );
    });
  });
  lab(
    'tree',
    3,
    '二叉树遍历',
    '沿树的边访问结点，比较根结点在输出中的位置。',
    [
      ['层序数组', '8 4 12 2 6 10 14 1 3'],
      ['遍历方式', '中序', ['先序', '中序', '后序', '层序']],
    ],
    (emit, t, m) => {
      const a = arr(t),
        order = [];
      function visit(i) {
        if (i >= a.length) return;
        if (m === '先序') order.push(i);
        visit(2 * i + 1);
        if (m === '中序') order.push(i);
        visit(2 * i + 2);
        if (m === '后序') order.push(i);
      }
      if (m === '层序') order.push(...indices(a.length));
      else visit(0);
      order.forEach((x, i) =>
        emit('访问 ' + a[x], m + '序列中第 ' + (i + 1) + ' 个结点的数组下标为 ' + x + '。', {
          type: 'tree',
          ...row('', a, [x], order.slice(0, i)),
          output: order.slice(0, i + 1).map((k) => a[k]),
        }),
      );
    },
  );
  lab(
    'huffman',
    3,
    '哈夫曼合并',
    '反复合并最小的两个权值，计算带权路径长度。',
    [['叶子权值', '5 9 12 13 16 45']],
    (emit, t) => {
      const a = arr(t, 1).sort((x, y) => x - y);
      let cost = 0;
      while (a.length > 1) {
        const [x, y] = a.splice(0, 2);
        cost += x + y;
        emit(
          '合并 ' + x + ' 和 ' + y,
          '新权值 ' + (x + y) + '，累计代价 ' + cost + '。',
          cells(row('有序权值', [x, y, ...a], [0, 1]), row('合并结果', [x + y, ...a], [0])),
        );
        a.push(x + y);
        a.sort((x, y) => x - y);
      }
      emit(
        'WPL = ' + cost,
        '所有内部结点权值之和等于叶子带权路径长度。',
        cells(row('根权值', a, [0]), row('WPL', [cost])),
      );
    },
  );
  lab(
    'graph',
    4,
    '图遍历与最短路',
    '在同一张无向图上切换 BFS、DFS、Dijkstra 和 Prim。',
    [
      ['算法', 'Dijkstra', ['Dijkstra', 'BFS', 'DFS', 'Prim']],
      ['起点', 'A', [...'ABCDEF']],
      ['边权 AB AC BC BD CE DE DF EF', '4 2 1 5 8 2 6 3'],
    ],
    (emit, m, start, t) => {
      const weights = arr(t, 1, 99, 8);
      if (weights.length !== 8) throw Error('需要 8 条边的权值。');
      const edges = [
        [0, 1],
        [0, 2],
        [1, 2],
        [1, 3],
        [2, 4],
        [3, 4],
        [3, 5],
        [4, 5],
      ].map(([x, y], i) => [x, y, weights[i]]);
      const names = 'ABCDEF',
        s = names.indexOf(start),
        dist = Array(6).fill(Infinity),
        prev = Array(6).fill(-1),
        seen = [],
        q = [s];
      dist[s] = 0;
      const neighbors = (u) =>
        edges
          .filter(([a, b]) => a === u || b === u)
          .map(([a, b, w]) => [u === a ? b : a, w])
          .sort((a, b) => a[0] - b[0]);
      function show(u) {
        seen.push(u);
        emit(
          '选中顶点 ' + names[u],
          '访问顺序 ' +
            seen.map((k) => names[k]).join(' → ') +
            (m === 'Prim'
              ? '，树权重合计 ' + seen.reduce((x, k) => x + dist[k], 0)
              : m === 'Dijkstra'
                ? '，更新从起点出发的暂定距离。'
                : '，遍历时忽略边权。'),
          {
            type: 'graph',
            edges,
            seen: [...seen],
            prev: [...prev],
            rows: [
              row(
                m === 'Prim' ? '接入代价' : m === 'Dijkstra' ? '最短路估计' : '树深度',
                dist.map((d) => (isFinite(d) ? d : '∞')),
                [u],
                seen.slice(0, -1),
              ),
            ],
          },
        );
      }
      function dfs(u) {
        show(u);
        for (const [v] of neighbors(u))
          if (!seen.includes(v)) {
            prev[v] = u;
            dist[v] = dist[u] + 1;
            dfs(v);
          }
      }
      if (m === 'DFS') return dfs(s);
      while (seen.length < 6) {
        const u =
          m === 'BFS'
            ? q.shift()
            : indices(6)
                .filter((i) => !seen.includes(i))
                .sort((i, j) => dist[i] - dist[j])[0];
        for (const [v, w] of neighbors(u)) {
          if (seen.includes(v)) continue;
          const d = m === 'Prim' ? w : dist[u] + (m === 'BFS' ? 1 : w);
          if (d < dist[v]) {
            dist[v] = d;
            prev[v] = u;
            if (m === 'BFS') q.push(v);
          }
        }
        show(u);
      }
    },
  );
  lab(
    'binary',
    5,
    '折半查找',
    '在有序区间内比较中点，每轮排除约一半元素。',
    [
      ['升序数组', '3 7 12 18 25 39 46 52 68 77 89'],
      ['目标值', 52, -999, 999],
    ],
    (emit, t, x) => {
      const a = arr(t, -999, 999);
      if (a.some((v, i) => v < a[i - 1])) throw Error('请按升序输入。');
      let l = 0,
        r = a.length - 1;
      while (l <= r) {
        const mid = (l + r) >> 1;
        emit(
          a[mid] === x ? '命中下标 ' + mid : '区间 [' + l + ', ' + r + ']',
          '中点 ' +
            a[mid] +
            (a[mid] === x ? ' 等于目标值。' : a[mid] < x ? ' 偏小，向右查找。' : ' 偏大，向左查找。'),
          cells(row('有序数组', a, [mid], [l, r])),
        );
        if (a[mid] === x) return;
        if (a[mid] < x) l = mid + 1;
        else r = mid - 1;
      }
      emit('未找到', '左右边界交错，搜索区间已空。', cells(row('有序数组', a)));
    },
  );
  lab(
    'hash',
    5,
    '散列与线性探测',
    '取模定位起点，遇到冲突时沿表循环寻找空位。',
    [
      ['关键字（互异）', '21 32 43 14 26 17'],
      ['表长', 11, 2, 16],
    ],
    (emit, t, n) => {
      const a = Array(n).fill('·'),
        xs = arr(t, 0, 999, 16);
      if (xs.length > n || new Set(xs).size < xs.length) throw Error('关键字需互异且数量不超过表长。');
      xs.forEach((x, k) => {
        let j = x % n;
        const show = (title) =>
          emit(
            title,
            x + ' mod ' + n + ' = ' + (x % n) + '，当前探测下标 ' + j + '。',
            cells(row('关键字', xs, [k]), row('散列表', a, [j])),
          );
        while (a[j] !== '·') {
          show('发生冲突');
          j = (j + 1) % n;
        }
        a[j] = x;
        show('写入 ' + x);
      });
    },
  );
  lab(
    'kmp',
    5,
    'KMP 模式匹配',
    '失配时沿前缀表回退模式串，主串位置保持不变。',
    [
      ['主串', 'ABABABCABAB'],
      ['模式串', 'ABABC'],
    ],
    (emit, s, p) => {
      if (!/^[a-zA-Z0-9]{1,20}$/.test(s) || !/^[a-zA-Z0-9]{1,12}$/.test(p))
        throw Error('主串最多 20 位，模式串最多 12 位，仅限英文和数字。');
      const pi = Array(p.length).fill(0);
      for (let i = 1, j = 0; i < p.length; i++) {
        while (j && p[i] !== p[j]) j = pi[j - 1];
        if (p[i] === p[j]) j++;
        pi[i] = j;
      }
      let i = 0,
        j = 0;
      function show(title, note) {
        emit(
          title,
          note,
          cells(
            row('主串', s, [i]),
            row('模式串', [...Array(i - j).fill(''), ...p], [i]),
            row('前缀表', pi, [j - 1]),
          ),
        );
      }
      while (i < s.length && j < p.length) {
        if (s[i] === p[j]) {
          show('字符匹配', '两个游标同时前进。');
          i++;
          j++;
        } else if (j) {
          show('模式串回退', '已匹配 ' + j + ' 位，回退到长度 ' + pi[j - 1] + ' 的公共前后缀。');
          j = pi[j - 1];
        } else {
          show('首字符失配', '主串游标前进一位。');
          i++;
        }
      }
      emit(
        j === p.length ? '匹配成功' : '未找到',
        j === p.length ? '起始下标为 ' + (i - j) + '。' : '主串已读完。',
        cells(row('主串', s, j === p.length ? indices(j).map((k) => i - j + k) : []), row('前缀表', pi)),
      );
    },
  );
  lab(
    'sort',
    6,
    '排序算法对比',
    '观察每一轮比较、交换或归并后的变化。',
    [
      ['数组', '48 31 86 54 17 62 27 73 39'],
      [
        '算法',
        '快速排序',
        [
          '快速排序',
          '冒泡排序',
          '简单选择',
          '直接插入',
          '二路归并',
          '堆排序',
          '希尔排序',
          '折半插入',
          '基数排序',
        ],
      ],
    ],
    (emit, t, m) => {
      const a = arr(t, 0, 99, 16),
        n = a.length;
      const draw = (title, note, ...hot) => emit(title, note, bars(a, hot));
      function swap(i, j) {
        if (i === j) return;
        [a[i], a[j]] = [a[j], a[i]];
        draw('交换元素', '交换下标 ' + i + ' 与 ' + j + '。', i, j);
      }
      draw('初始数组', '按非递减顺序进行' + m + '。');
      function split(l, r) {
        if (l >= r) return;
        if (m === '快速排序') {
          const pivot = a[r];
          let k = l;
          draw('选择枢轴', '将小于 ' + pivot + ' 的项移到左侧。', r);
          for (let j = l; j < r; j++) if (a[j] < pivot) swap(k++, j);
          swap(k, r);
          draw('枢轴归位', '下标 ' + k + ' 已确定。', k);
          split(l, k - 1);
          split(k + 1, r);
        } else {
          const mid = (l + r) >> 1;
          split(l, mid);
          split(mid + 1, r);
          const x = a.slice(l, mid + 1),
            y = a.slice(mid + 1, r + 1);
          for (let i = l; i <= r; i++) a[i] = !y.length || (x.length && x[0] <= y[0]) ? x.shift() : y.shift();
          draw('合并有序段', '区间 ' + l + ' 至 ' + r + ' 有序。', ...indices(r - l + 1).map((i) => i + l));
        }
      }
      function sink(i, k) {
        while (i * 2 + 1 < k) {
          let c = 2 * i + 1;
          if (c + 1 < k && a[c + 1] > a[c]) c++;
          if (a[i] >= a[c]) break;
          swap(i, c);
          i = c;
        }
      }
      if (m === '快速排序' || m === '二路归并') split(0, n - 1);
      else if (m === '堆排序') {
        for (let i = (n >> 1) - 1; i >= 0; i--) sink(i, n);
        for (let i = n - 1; i > 0; i--) {
          swap(0, i);
          sink(0, i);
        }
      } else if (m === '冒泡排序') {
        for (let i = n - 1; i > 0; i--) {
          let moved = false;
          for (let j = 0; j < i; j++)
            if (a[j] > a[j + 1]) {
              swap(j, j + 1);
              moved = true;
            }
          draw('一趟结束', moved ? '最大未排定项已就位。' : '未发生交换，可提前结束。', i);
          if (!moved) break;
        }
      } else if (m === '简单选择') {
        for (let i = 0; i < n; i++) {
          let k = i;
          for (let j = i + 1; j < n; j++) if (a[j] < a[k]) k = j;
          draw('选出最小值', '当前最小值为 ' + a[k] + '。', k);
          swap(i, k);
        }
      } else if (m === '基数排序') {
        for (const d of [1, 10]) {
          const buckets = indices(10).map(() => []);
          a.forEach((x) => buckets[Math.floor(x / d) % 10].push(x));
          a.splice(0, n, ...buckets.flat());
          draw('按' + (d === 1 ? '个' : '十') + '位收集', '从 0 号桶到 9 号桶依次取回，桶内维持原次序。');
        }
      } else if (m === '折半插入') {
        for (let i = 1; i < n; i++) {
          let l = 0,
            r = i;
          while (l < r) {
            const j = (l + r) >> 1;
            draw('折半定位', '将 ' + a[i] + ' 与 ' + a[j] + ' 比较。', i, j);
            if (a[j] <= a[i]) l = j + 1;
            else r = j;
          }
          a.splice(l, 0, a.splice(i, 1)[0]);
          draw('插入', '插入到下标 ' + l + '。', l);
        }
      } else
        for (let gap = m === '希尔排序' ? n >> 1 : 1; gap; gap >>= 1)
          for (let i = gap; i < n; i++) {
            draw('增量 ' + gap, '将当前元素向前插入本组有序区。', i);
            for (let j = i; j >= gap && a[j] < a[j - gap]; j -= gap) swap(j, j - gap);
          }
      draw('排序完成', '序列已按从小到大排列。');
    },
  );
  lab(
    'cpu',
    7,
    'CPU 执行时间',
    '把指令数和平均周期数换算为实际执行时间。',
    [
      ['指令数（百万条）', 150, 1, 9999],
      ['平均 CPI', 4, 1, 99],
      ['主频（MHz）', 3000, 1, 99999],
    ],
    (emit, n, c, f) =>
      flow(
        emit,
        ['指令数', '时钟周期数', '执行时间'],
        [
          '共 ' + n + ' 百万条指令。',
          n + ' × ' + c + ' = ' + n * c + ' 百万个周期。',
          n * c + ' / ' + f + ' ≈ ' + Number(((n * c) / f).toPrecision(6)) + ' 秒。',
        ],
        [
          [row('百万条', [n])],
          [row('百万周期', [n * c])],
          [row('秒', [Number(((n * c) / f).toPrecision(6))])],
        ],
      ),
  );
  const bits = (x, n) => [...(x >>> 0).toString(2).padStart(n, '0').slice(-n)];
  lab(
    'add',
    8,
    '补码加法',
    '从最低位逐位相加，对比最高位进位和有符号溢出。',
    [
      ['操作数 A', 87, -128, 127],
      ['操作数 B', 56, -128, 127],
    ],
    (emit, x, y) => {
      const a = bits(x, 8),
        b = bits(y, 8),
        result = Array(8).fill('·');
      let carry = 0;
      for (let i = 7; i >= 0; i--) {
        const z = +a[i] + +b[i] + carry;
        result[i] = z % 2;
        const last = carry;
        carry = z >> 1;
        emit(
          '计算第 ' + (7 - i) + ' 位',
          a[i] + ' + ' + b[i] + ' + ' + last + ' = ' + z + '，写入 ' + result[i] + '，进位 ' + carry + '。',
          cells(row('A', a, [i]), row('B', b, [i]), row('结果', result, [i])),
        );
      }
      emit(
        '结果 ' + (((x + y) << 24) >> 24),
        'CF = ' +
          carry +
          '，OF = ' +
          Number(x + y > 127 || x + y < -128) +
          '。数学结果为 ' +
          (x + y) +
          '，8 位补码范围为 −128 到 127。',
        cells(row('A', a), row('B', b), row('结果', result, [0])),
      );
    },
  );
  lab(
    'float',
    8,
    'IEEE 754 单精度',
    '拆开 32 位浮点数，观察符号、阶码和尾数。',
    [['十进制数', '-13.625']],
    (emit, t) => {
      if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(t) || !isFinite(+t))
        throw Error('请输入有限十进制数。');
      const view = new DataView(new ArrayBuffer(4));
      view.setFloat32(0, +t);
      const x = view.getUint32(0),
        exp = (x >>> 23) & 255,
        frac = x & 8388607;
      const parts = [bits(x >>> 31, 1), bits(exp, 8), bits(frac, 23)];
      ['符号位', '阶码', '尾数'].forEach((s, i) =>
        emit(
          s,
          [
            parts[0][0] === '1' ? '符号为负。' : '符号为正。',
            exp === 255
              ? '结果溢出到无穷。'
              : exp
                ? '实际指数 ' + (exp - 127) + '。'
                : '阶码全零，指数按 −126，隐含位为 0。',
            '存储值 ' + view.getFloat32(0) + '，尾数字段的整数值为 ' + frac + '。',
          ][i],
          cells(
            ...parts.map((a, k) => row(['符号', '阶码', '小数'][k], a, i === k ? indices(a.length) : [])),
          ),
        ),
      );
    },
  );
  lab(
    'cache',
    9,
    'Cache 映射',
    '固定 4 行、每块 16 字节，按 LRU 替换并统计命中。',
    [
      ['字节地址', '0 16 64 8 32 72 24 128 12'],
      ['映射方式', '直接映射', ['直接映射', '两路组相联', '全相联']],
    ],
    (emit, t, m) => {
      const addresses = arr(t, 0, 65535, 24),
        ways = { 直接映射: 1, 两路组相联: 2, 全相联: 4 }[m],
        groups = 4 / ways;
      const lines = indices(4).map(() => ({ block: -1, time: -1 }));
      let hits = 0;
      addresses.forEach((addr, i) => {
        const b = addr >> 4,
          g = b % groups,
          choices = indices(ways).map((w) => w + g * ways);
        let j = choices.find((j) => lines[j].block === b);
        const hit = j != null;
        if (hit) hits++;
        else j = choices.sort((a, b) => lines[a].time - lines[b].time)[0];
        lines[j] = { block: b, time: i };
        emit(
          (hit ? '命中' : '未命中') + ' · 块 ' + b,
          '地址 ' +
            addr +
            ' → 组 ' +
            g +
            '，块内偏移 ' +
            (addr % 16) +
            '。累计命中 ' +
            hits +
            '/' +
            (i + 1) +
            '。',
          {
            ...table(
              ['行', '组', '块号', 'Tag', '最近访问'],
              lines.map(({ block, time }, k) => [
                k,
                Math.floor(k / ways),
                block < 0 ? '—' : block,
                block < 0 ? '—' : Math.floor(block / groups),
                time + 1 || '—',
              ]),
              [j],
            ),
            metric: '命中 ' + hits + ' 次',
            hits,
          },
        );
      });
    },
  );
  lab(
    'address',
    10,
    '有效地址计算',
    '比较指令地址字段在不同寻址方式下的含义。',
    [
      ['寻址方式', '相对寻址', ['直接寻址', '相对寻址', '基址寻址', '变址寻址']],
      ['地址字段 / 位移', 48, -999, 65535],
      ['下一条 PC 或寄存器值', 1024, 0, 65535],
    ],
    (emit, m, d, b) => {
      const base = m === '直接寻址' ? 0 : b;
      if (base + d < 0 || base + d > 65535) throw Error('有效地址超出本例的 16 位范围。');
      flow(
        emit,
        ['读出字段', '确定基准', '有效地址'],
        [
          '指令给出的字段为 ' + d + '。',
          m + '使用基准值 ' + base + '。',
          base + ' + (' + d + ') = ' + (base + d) + '，还需访问此地址取得操作数。',
        ],
        [[row('字段', [d])], [row('基准', [base])], [row('EA', [base + d])]],
      );
    },
  );
  lab(
    'pipeline',
    11,
    '五级指令流水线',
    '逐拍观察取指、译码、执行、访存与写回的重叠。',
    [
      ['指令数', 5, 2, 8],
      ['相关情况', '加载后立即使用', ['无相关', '加载后立即使用']],
    ],
    (emit, n, m) => {
      const stall = Number(m !== '无相关'),
        len = n + 4 + stall,
        stages = ['IF', 'ID', 'EX', 'MEM', 'WB'];
      for (let c = 0; c < len; c++) {
        const rows = indices(n).map((i) => [
          'I' + (i + 1),
          ...indices(len).map((j) =>
            j > c
              ? ''
              : stall && i > 0 && j === 3
                ? i < 3
                  ? '停'
                  : ''
                : stages[j - i - (stall && i > 0 && j >= 4 ? 1 : 0)] || '',
          ),
        ]);
        emit(
          '周期 ' + (c + 1),
          stall && c === 3
            ? 'I₂ 等待 I₁ 访存取数，冻结前端，执行级插入气泡。'
            : '五级等长，支持旁路。总周期数 = ' + n + ' + 4 + ' + stall + ' = ' + len + '。',
          { ...table(['指令', ...indices(len).map((i) => i + 1)], rows), column: c + 1 },
        );
      }
    },
  );
  lab(
    'bus',
    12,
    '总线突发传输',
    '看地址阶段如何被多个连续的数据拍分摊。',
    [
      ['总线位宽', '64', ['8', '16', '32', '64', '128']],
      ['数据拍数', 6, 1, 12],
      ['时钟频率（MHz）', 100, 1, 9999],
    ],
    (emit, w, n, f) => {
      const ops = ['地址', ...indices(n).map((i) => 'D' + i)];
      ops.forEach((op, i) =>
        emit(
          '第 ' + (i + 1) + ' 拍',
          i
            ? '传输 ' +
                (i * w) / 8 +
                ' 字节，计入地址拍后的平均带宽为 ' +
                ((i * w * f) / 8 / (i + 1)).toFixed(2) +
                ' MB/s。'
            : '假设地址占一拍，之后每周期传一份数据，无额外等待。',
          cells(row('总线事务', ops, [i]), row('累计字节', [(i * w) / 8])),
        ),
      );
    },
  );
  lab(
    'syscall',
    13,
    '系统调用路径',
    '跟踪一次 read 请求从用户态进入内核再返回的过程。',
    [['读取场景', '需等待设备', ['需等待设备', '缓存命中']]],
    (emit, m) => {
      const wait = m === '需等待设备';
      flow(
        emit,
        ['发起 read', '陷入内核', '查找缓存', ...(wait ? ['等待 I/O', '中断唤醒'] : []), '返回用户态'],
        [
          '用户态准备参数和系统调用号。',
          '执行陷入指令，保存返回位置并切换特权级。',
          '内核检查文件描述符和缓存。',
          ...(wait
            ? [
                '未命中，当前线程阻塞，调度器可运行其他线程。',
                '设备完成触发中断，线程回到就绪队列，等待再次被调度。',
              ]
            : []),
          '复制数据并恢复用户上下文，read 返回读取的字节数。',
        ],
      );
    },
  );
  lab(
    'schedule',
    14,
    'CPU 调度',
    '比较到达时间、运行时间与平均周转时间。',
    [
      ['到达时刻', '0 1 2 3'],
      ['服务时长', '7 4 1 3'],
      ['调度策略', 'RR', ['FCFS', 'SJF', 'RR', 'HRRN']],
      ['时间片（RR）', 2, 1, 20],
    ],
    (emit, t, u, m, q) => {
      const a = arr(t, 0, 50, 8),
        b = arr(u, 1, 20, 8),
        left = [...b],
        done = a.map(() => null);
      if (a.length !== b.length) throw Error('到达时刻和服务时长需一一对应。');
      const pending = indices(a.length).sort((i, j) => a[i] - a[j]),
        ready = [],
        segments = [];
      let now = 0;
      function enqueue() {
        while (pending.length && a[pending[0]] <= now) ready.push(pending.shift());
      }
      while (pending.length || ready.length) {
        if (!ready.length && a[pending[0]] > now) {
          segments.push(['空闲', now, a[pending[0]]]);
          now = a[pending[0]];
        }
        enqueue();
        if (m === 'SJF') ready.sort((i, j) => b[i] - b[j]);
        if (m === 'HRRN') ready.sort((i, j) => (now - a[j]) / b[j] - (now - a[i]) / b[i]);
        const i = ready.shift(),
          d = m === 'RR' ? Math.min(q, left[i]) : left[i];
        segments.push(['P' + i, now, now + d]);
        now += d;
        left[i] -= d;
        enqueue();
        if (left[i]) ready.push(i);
        else done[i] = now;
        const final = done.every((x) => x != null);
        emit(
          'P' + i + ' 运行 ' + d + ' 个单位',
          final
            ? '平均周转时间 ' + (done.reduce((s, v, i) => s + v - a[i], 0) / a.length).toFixed(2) + '。'
            : '当前时刻 ' + now + '，就绪队列 ' + (ready.map((i) => 'P' + i).join(' → ') || '为空') + '。',
          {
            ...table(
              ['进程', '到达', '服务', '剩余', '完成', '周转'],
              a.map((x, j) => [
                'P' + j,
                x,
                b[j],
                left[j],
                done[j] ?? '—',
                done[j] == null ? '—' : done[j] - x,
              ]),
              [i],
            ),
            segments: [...segments],
            done: [...done],
          },
        );
      }
    },
  );
  lab(
    'bank',
    14,
    '银行家安全性',
    '比较 Need 与 Work，点击可用进程，自选一条安全序列。',
    [
      ['可用资源 Available', '3 3 2'],
      ['分配 Allocation', '0 1 0\n2 0 0\n3 0 2\n2 1 1\n0 0 2', 'matrix'],
      ['最大需求 Max', '7 5 3\n3 2 2\n9 0 2\n2 2 2\n4 3 3', 'matrix'],
      ['优先序列（进程编号）', '自动'],
    ],
    (emit, t, u, v, order) => {
      const matrix = (x) => x.split(/\n/).map((r) => arr(r, 0, 999, 5));
      const a = arr(t, 0, 999, 5),
        alloc = matrix(u),
        max = matrix(v),
        seq = [],
        path = order === '自动' ? [] : arr(order, 0, 7, 8);
      while (true) {
        const s = core.bank(a, alloc, max, seq);
        const title = s.complete
          ? '安全序列'
          : s.unsafe
            ? '不安全状态'
            : 'Work = [' + s.work.join(', ') + ']';
        const note = s.complete
          ? '全部完成，Work = [' + s.work.join(', ') + ']。'
          : s.unsafe
            ? '没有可完成的进程，不能保证安全。'
            : '选择蓝色进程可改变后续顺序。完成后只归还原有分配量。';
        emit(title, note, {
          ...table(
            ['进程', 'Need', 'Allocation', '状态'],
            alloc.map((r, i) => [
              'P' + i,
              s.need[i].join(' '),
              r.join(' '),
              seq.includes(i) ? '已完成' : s.eligible.includes(i) ? '选择 P' + i : '等待',
            ]),
            s.eligible,
          ),
          seq: [...seq],
          work: s.work,
        });
        if (!s.eligible.length) break;
        seq.push(path[seq.length] ?? s.eligible[0]);
      }
      if (path.length > seq.length) throw Error('序列超出可完成的进程数。');
    },
  );
  lab(
    'buffer',
    14,
    '生产者与消费者',
    '按给定顺序尝试生产和消费，观察空位与产品信号量。',
    [
      ['操作序列（P 生产，C 消费）', 'PPPCPCCCCP'],
      ['缓冲容量', 3, 1, 9],
    ],
    (emit, t, n) => {
      if (!/^[PC]{1,32}$/i.test(t)) throw Error('请输入 1 至 32 个 P 或 C。');
      const a = [];
      let id = 0;
      [...t.toUpperCase()].forEach((x, i) => {
        const ok = x === 'P' ? a.length < n : a.length > 0;
        if (ok) x === 'P' ? a.push(++id) : a.shift();
        emit(
          (x === 'P' ? '生产' : '消费') + (ok ? '成功' : '受阻'),
          ok
            ? '一次操作完整执行，退出临界区后 mutex = 1。'
            : '本步条件未满足，按非阻塞尝试处理，不保留等待请求。',
          cells(
            row('操作', t, [i]),
            row('缓冲区', [...a, ...Array(n - a.length).fill('·')], indices(a.length)),
            row('empty / full', [n - a.length, a.length]),
          ),
        );
      });
    },
  );
  lab(
    'page',
    15,
    '页面置换',
    '比较 FIFO、LRU、OPT 和 Clock 的淘汰选择与缺页次数。',
    [
      ['页面访问序列', '7 0 1 2 0 3 0 4 2 3 0 3 2'],
      ['页框数', 3, 1, 8],
      ['置换策略', 'LRU', ['FIFO', 'LRU', 'OPT', 'Clock']],
    ],
    (emit, t, n, m) => {
      const xs = arr(t, 0, 99, 32),
        frames = Array(n).fill('·'),
        last = Array(n).fill(-1),
        ref = Array(n).fill(0),
        history = [];
      let hand = 0,
        faults = 0;
      xs.forEach((x, i) => {
        let k = frames.indexOf(x);
        const miss = k === -1;
        let old;
        if (miss) {
          faults++;
          k = frames.indexOf('·');
          if (k < 0) {
            if (m === 'LRU') k = last.indexOf(Math.min(...last));
            if (m === 'OPT') {
              const next = frames.map((y) => {
                const j = xs.indexOf(y, i + 1);
                return j < 0 ? Infinity : j;
              });
              k = next.indexOf(Math.max(...next));
            }
            if (m === 'Clock') {
              while (ref[hand]) {
                ref[hand] = 0;
                hand = (hand + 1) % n;
              }
            }
            if (m === 'Clock' || m === 'FIFO') k = hand;
          }
          old = frames[k];
          frames[k] = x;
          hand = (k + 1) % n;
        }
        ref[k] = 1;
        last[k] = i;
        history.push([...frames, miss ? '缺' : '中']);
        emit(
          (miss ? '缺页' : '命中') + ' · 页 ' + x,
          (miss ? (old === '·' ? '装入空闲页框。' : '淘汰页 ' + old + '。') : '无需置换。') +
            (m === 'Clock' ? ' 访问位 ' + ref.join('') + '，指针指向框 ' + hand + '。' : '') +
            ' 累计缺页 ' +
            faults +
            ' 次。',
          {
            ...table(
              ['访问', ...xs],
              [
                ...indices(n).map((j) => ['框 ' + j, ...history.map((h) => h[j])]),
                ['结果', ...history.map((h) => h[n])],
              ],
            ),
            column: i + 1,
            metric: '缺页 ' + faults + ' 次',
            faults,
          },
        );
      });
    },
  );
  lab(
    'inode',
    16,
    '索引文件寻址',
    '定位直接、一级和二级间接索引所指向的文件块。',
    [
      ['逻辑块号（零基）', 1040, 0, 9999999],
      ['直接指针数', 12, 1, 32],
      ['块大小（KiB）', 4, 1, 16],
    ],
    (emit, k, n, b) => {
      const p = b * 256,
        x = k - n;
      if (x >= p + p * p) throw Error('该块号超过本例的二级索引范围。');
      const path =
        x < 0
          ? ['直接指针 ' + k]
          : x < p
            ? ['一级间接', '表项 ' + x]
            : ['二级间接', '外层 ' + Math.floor((x - p) / p), '内层 ' + ((x - p) % p)];
      const steps = ['inode', ...path, '数据块 ' + k];
      flow(emit, steps, [
        '每个地址 4 字节，每块容纳 ' + p + ' 个地址。',
        ...path.map((z) => '沿 ' + z + ' 定位下一层，编号从 0 开始。'),
        '假定 inode 已在内存、其余未缓存，需读盘 ' + path.length + ' 次。',
      ]);
    },
  );
  lab(
    'disk',
    17,
    '磁盘调度',
    '追踪磁头移动方向和累计寻道距离。',
    [
      ['请求磁道（0–199）', '98 183 37 122 14 124 65 67'],
      ['初始磁道', 53, 0, 199],
      ['策略（先递增）', 'LOOK', ['FCFS', 'SSTF', 'SCAN', 'LOOK', 'C-SCAN']],
    ],
    (emit, t, s, m) => {
      const a = arr(t, 0, 199, 16),
        queue = [],
        path = [s];
      let distance = 0;
      if (m === 'SSTF') {
        let head = s;
        while (a.length) {
          a.sort((x, y) => Math.abs(head - x) - Math.abs(head - y));
          head = a.shift();
          queue.push(head);
        }
      } else if (m === 'FCFS') queue.push(...a);
      else {
        a.sort((a, b) => a - b);
        const left = a.filter((x) => x < s);
        queue.push(...a.filter((x) => x >= s));
        if (left.length) {
          if (m !== 'LOOK' && queue.at(-1) !== 199) queue.push(199);
          if (m === 'C-SCAN') {
            if (left[0] !== 0) queue.push(0);
            queue.push(...left);
          } else queue.push(...left.reverse());
        }
      }
      queue.forEach((x) => {
        distance += Math.abs(x - path.at(-1));
        path.push(x);
        emit('移动到磁道 ' + x, '累计移动 ' + distance + ' 个磁道，端点移动和回卷也计入距离。', {
          type: 'disk',
          path: [...path],
          count: queue.length,
          distance,
        });
      });
    },
  );
  lab(
    'delay',
    18,
    '分组交换时延',
    '逐跳拆开发送与传播时间，采用整包存储转发。',
    [
      ['分组长度（字节）', 1500, 1, 65535],
      ['链路速率（Mbps）', 10, 1, 9999],
      ['每跳距离（km）', 100, 1, 5000],
      ['链路数', 3, 1, 6],
    ],
    (emit, l, r, d, n) => {
      const tx = (l * 8) / r / 1000,
        prop = d / 200,
        segments = [];
      let sum = 0;
      for (let i = 1; i <= n; i++)
        for (const [op, time] of [
          ['发送', tx],
          ['传播', prop],
        ]) {
          segments.push([op, sum, sum + time]);
          sum += time;
          emit(
            '第 ' + i + ' 跳 · ' + op,
            op +
              '耗时 ' +
              Number(time.toPrecision(5)) +
              ' ms，累计 ' +
              Number(sum.toPrecision(6)) +
              ' ms。假定传播速率 2×10⁸ m/s，忽略排队和处理。',
            {
              type: 'flow',
              stages: indices(n + 1).map((j) => (j === 0 ? '源主机' : j === n ? '目的主机' : 'R' + j)),
              i: op === '发送' ? i - 1 : i,
              segments: [...segments],
            },
          );
        }
    },
  );
  lab(
    'channel',
    19,
    '信道容量',
    '对照带宽、码元种类与信噪比给出的两种速率上限。',
    [
      ['带宽（Hz）', 3000, 1, 1000000],
      ['码元种类', '16', ['2', '4', '8', '16', '32', '64', '256']],
      ['信噪比（dB）', 20, -30, 90],
    ],
    (emit, b, m, s) => {
      const a = 2 * b * Math.log2(+m),
        c = b * Math.log2(1 + 10 ** (s / 10));
      ['奈奎斯特上限', '香农容量', '取较小上限'].forEach((title, i) =>
        emit(
          title,
          [
            '理想低通信道 2 × ' + b + ' × log₂ ' + m + ' = ' + a + ' bit/s。',
            '先将分贝转为功率比，再代入 W log₂(1 + S/N)。',
            '同时受两个条件约束时，上界约为 ' + Math.min(a, c).toFixed(2) + ' bit/s，并非实际吞吐量。',
          ][i],
          {
            type: 'meters',
            labels: ['奈奎斯特', '香农', '共同约束'],
            values: [a, +c.toFixed(3), +Math.min(a, c).toFixed(3)],
            i,
          },
        ),
      );
    },
  );
  lab(
    'window',
    20,
    '滑动窗口重传',
    '观察一批帧中有一帧丢失时，接收端如何处理后续帧。',
    [
      ['协议', 'GBN', ['GBN', 'SR']],
      ['窗口大小', 6, 2, 10],
      ['丢失帧编号（从 0 起）', 2, 0, 9],
    ],
    (emit, m, n, l) => {
      if (l >= n) throw Error('丢失帧必须位于窗口内。');
      const frames = indices(n),
        recv = Array(n).fill('·');
      function send(x, retry) {
        const lost = x === l && !retry,
          drop = m === 'GBN' && x > l && !retry;
        if (!lost && !drop) recv[x] = x;
        emit(
          (retry ? '重传' : '发送') + '帧 ' + x,
          lost
            ? '该帧丢失，接收方仍期待 ' + x + '。'
            : drop
              ? 'GBN 丢弃失序帧，重复确认已连续收到的部分。'
              : !retry && x > l
                ? 'SR 缓存该帧并单独确认。'
                : '接收成功。假定确认不丢失，重传均成功。',
          cells(row('发送窗口', frames, [x]), row('接收记录', recv, [], [x])),
        );
      }
      frames.forEach((x) => send(x, false));
      (m === 'GBN' ? frames.slice(l) : [l]).forEach((x) => send(x, true));
    },
  );
  lab(
    'cidr',
    21,
    'CIDR 子网划分',
    '将 IPv4 地址与掩码按位相与，确定地址范围。',
    [
      ['IPv4 地址', '192.168.42.137'],
      ['前缀长度', 26, 0, 32],
    ],
    (emit, t, n) => {
      const a = t.split('.');
      if (a.length !== 4 || a.some((x) => !/^\d{1,3}$/.test(x) || +x > 255))
        throw Error('请填写四段 0 到 255 的十进制地址。');
      const masks = a.map((_, i) => 256 - 2 ** (8 - Math.max(0, Math.min(8, n - 8 * i)))),
        net = a.map((v, i) => v & masks[i]),
        end = net.map((v, i) => v + 255 - masks[i]);
      const rows = [a.map(Number), masks, net, end];
      ['IP 地址', '子网掩码', '网络地址', '地址上界'].forEach((label, i) =>
        emit(
          label,
          rows[i].join('.') +
            '。' +
            [
              '前 ' + n + ' 位为网络前缀。',
              '前缀全为 1，其余为 0。',
              '对 IP 与掩码做逐位 AND。',
              n < 31
                ? '主机位全 1 为广播地址，传统可用主机数 ' + (2 ** (32 - n) - 2) + '。'
                : n === 31
                  ? '点到点 /31 可使用两端地址。'
                  : '/32 只标识一个地址。',
            ][i],
          cells(
            ...rows.slice(0, i + 1).map((r, k) =>
              row(
                ['地址', '掩码', '网络', '上界'][k],
                r.map((x) => bits(x, 8).join('')),
                i === k ? [Math.min(3, n >> 3)] : [],
              ),
            ),
          ),
        ),
      );
    },
  );
  lab(
    'ip',
    21,
    'IPv4 分片',
    '在 MTU 限制下拆分数据，观察原始字节范围与片偏移。',
    [
      ['输入载荷（字节）', 4000, 1, 65535],
      ['MTU', 1500, 68, 65535],
      ['首部长度', 20, 20, 60],
      ['原片偏移', 0, 0, 8191],
      ['MF', '0', ['0', '1']],
      ['DF', '0', ['0', '1']],
    ],
    (emit, p, m, h, b, mf, df) => {
      const r = core.fragment(p, m, h, b, mf === '1', df === '1');
      if (r.blocked)
        return emit(
          '禁止分片',
          '总长大于 MTU，DF=1，无法转发。',
          cells(row('报文总长 / MTU', [p + h, m], [0])),
        );
      const rows = r.rows.map((x, i) => [i + 1, x.start + '–' + x.end, x.size, x.length, x.offset, +x.mf]);
      const groups = Math.min(48, rows.length);
      for (let k = 1; k <= groups; k++) {
        const n = Math.ceil((rows.length * k) / groups),
          x = r.rows[n - 1];
        emit(
          '分片 ' + n + ' / ' + rows.length,
          '第 ' +
            n +
            ' 片的偏移 = ' +
            x.start +
            ' / 8 = ' +
            x.offset +
            '。' +
            (rows.length === 1 ? '无需再分片。' : '非末片最大载荷 ' + r.stride + ' 字节。'),
          {
            ...table(['片', '字节范围', '载荷', '总长', '偏移', 'MF'], rows.slice(0, n), [n - 1]),
            fraction: (x.end + 1 - b * 8) / p,
          },
        );
      }
    },
  );
  lab(
    'tcp',
    22,
    'TCP 握手与挥手',
    '按报文顺序跟踪双方序号与确认号的变化。',
    [
      ['客户端初始序号', 100, 0, 99999],
      ['服务端初始序号', 700, 0, 99999],
      ['客户端发送字节数', 120, 1, 65535],
    ],
    (emit, x, y, n) => {
      const a = x + 1,
        b = y + 1,
        c = a + n;
      const msgs = [
        ['SYN', x, null],
        ['SYN + ACK', y, a],
        ['ACK', a, b],
        ['DATA × ' + n, a, b],
        ['ACK', b, c],
        ['FIN + ACK', c, b],
        ['ACK', b, c + 1],
        ['FIN + ACK', b, c + 1],
        ['ACK', c + 1, b + 1],
      ];
      const notes = [
        '客户端主动打开，SYN 占一个序号。',
        '服务端确认客户端的 SYN，并发送自己的 SYN。',
        '确认服务端的 SYN，纯 ACK 不占序号。',
        '按字节编号，假定数据连续发送且无丢包。',
        '服务端返回下一个期望字节的序号。',
        '客户端主动关闭发送方向，FIN 占一个序号。',
        '服务端确认，仍可发送数据。',
        '服务端也关闭发送方向。',
        '客户端发送最后确认，进入 TIME_WAIT。',
      ];
      msgs.forEach(([title], i) =>
        emit(title, notes[i], {
          type: 'messages',
          left: '客户端',
          right: '服务端',
          messages: msgs
            .slice(0, i + 1)
            .map(([op, s, k], j) => [
              [1, 4, 6, 7].includes(j),
              op + '   seq=' + s + (k === null ? '' : '   ack=' + k),
            ]),
        }),
      );
    },
  );
  lab(
    'congestion',
    22,
    'TCP 拥塞窗口',
    '以 RTT 为单位比较慢开始、拥塞避免与丢包恢复。',
    [
      ['初始阈值（MSS）', 16, 2, 64],
      ['丢包轮次', 9, 2, 16],
      ['反馈', '三次重复 ACK', ['三次重复 ACK', '超时']],
    ],
    (emit, s, l, m) => {
      const a = [];
      let w = 1;
      for (let i = 1; i <= l + 5; i++) {
        const lost = i === l,
          mode = lost ? m : w < s ? '慢开始' : '拥塞避免';
        a.push(w);
        if (lost) {
          s = Math.max(2, Math.floor(w / 2));
          w = m === '超时' ? 1 : s;
        } else w = w < s ? Math.min(2 * w, s) : w + 1;
        emit(
          '轮次 ' + i + ' · ' + mode,
          '本轮 cwnd = ' +
            a.at(-1) +
            '，阈值 ' +
            s +
            '，下一轮窗口 ' +
            w +
            ' MSS。简化 Reno 模型，重复确认后略过短暂的窗口膨胀。',
          bars(a, [i - 1]),
        );
      }
    },
  );
  lab(
    'dns',
    23,
    'DNS 解析与缓存',
    '跟踪递归请求和本地解析器发出的迭代查询。',
    [
      ['示例域名', 'www.example.com'],
      ['本地解析器缓存', '未命中', ['未命中', '命中']],
    ],
    (emit, domain, cache) => {
      if (!/^[a-z0-9-]{1,14}\.[a-z0-9-]{1,14}\.[a-z]{2,8}$/i.test(domain))
        throw Error('示例请使用三级英文域名，如 www.example.com。');
      const [, name, tld] = domain.split('.'),
        hit = cache === '命中';
      flow(
        emit,
        ['客户端', '本地 DNS', ...(hit ? [] : ['根服务器', '顶级域', '权威服务器']), '返回地址'],
        [
          '请求解析 ' + domain + '。',
          hit ? '有效期内，直接复用本地缓存。' : '缓存未命中，开始迭代查询。',
          ...(hit
            ? []
            : [
                '根服务器给出 .' + tld + ' 的委派信息。',
                '顶级域给出 ' + name + '.' + tld + ' 的权威服务器。',
                '权威服务器返回示例 A 记录与 TTL。',
              ]),
          '本地解析器返回 192.0.2.8。仅作离线示意，未访问网络。',
        ],
      );
    },
  );
  return list;
})();
if (typeof module !== 'undefined') module.exports = experiments;
