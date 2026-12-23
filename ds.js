'use strict';
function extendDS(labs) {
  if (labs.find((l) => l.id === 'heap').lesson) return;
  const core = typeof module === 'undefined' ? Lab408 : require('./core.js');
  const ints = (s, min = 0, max = 99, n = 15) => core.numbers(s, '序列', min, max, n);
  const indices = (n) => Array.from({ length: n }, (_, i) => i);
  const row = (label, values, hot = [], mark = []) => ({ label, values: [...values], hot, mark });
  const cells = (...rows) => ({ type: 'cells', rows });
  const grid = (head, rows, hot = []) => ({ type: 'table', head, rows, hot, mark: [] });
  const choose = (title, ...xs) => [title, xs[0], xs];
  function teach(id, summary, extra, method, pitfall, examples, simulate) {
    const l = labs.find((o) => o.id === id);

    l.fields = [...l.fields.map((f) => f.slice()), ...extra];
    l.summary = summary;
    l.lesson = {
      method,
      pitfall,
      cases: examples.map(([name, values, question, solution]) => ({ name, values, question, solution })),
    };
    l.run = (input = []) => {
      const args = l.fields.map(([name, fallback, type, max], i) => {
        const v = String(input[i] ?? fallback).trim();
        if (!v || v.length > 500) throw Error('请检查输入长度：' + name);
        if (typeof type === 'number') {
          if (!/^-?\d+$/.test(v) || +v < type || +v > max)
            throw Error(name + ' 应为 ' + type + ' 至 ' + max + ' 的整数。');
          return +v;
        }
        if (Array.isArray(type) && !type.includes(v)) throw Error('请选择有效的' + name);
        return v;
      });
      const frames = [];
      const emit = (title, note, view, ...detail) =>
        frames.push({ title, note, ...view, detail: [note, ...detail] });
      return simulate(emit, ...args) ?? frames;
    };
    return l;
  }
  const growth = teach(
    'growth',
    '修改循环上界，比较精确执行次数、增长阶与额外栈空间。',
    [],
    '先把一次基本操作定义清楚。内层若执行 i 次，就对 i 从 1 到 n 求和。若每轮 i 整除 2，列出到 0 前的正整数序列，求项数，再区分顺序调用与嵌套调用。',
    '反复整除到零与翻倍直到大于等于 n 的边界不同。复杂度相同并不代表精确次数相同。递归树的结点总量用于时间，最大深度才与同时占用的栈空间相关。',
    [
      [
        '整除边界',
        [16, '反复折半'],
        '16 连续整除 2 到零，要执行几次？',
        '依次处理 16、8、4、2、1，共 5 次。换成 15 后，首轮直接变成 7，总共只有 4 次。',
      ],
      [
        '三角循环',
        [10, '三角循环'],
        '第 i 轮内层从 1 数到 i，合计多少次？',
        '1+2+…+10 = 10×11/2 = 55，增长阶仍为 Θ(n²)。',
      ],
      [
        '嵌套折半',
        [8, '逐项再折半'],
        '外层 8 轮，每次从 8 整除到零呢？',
        '每轮访问 8、4、2、1，合计 8×4 = 32 次，时间 Θ(n log n)。',
      ],
      [
        '递归分治',
        [8, '二路递归'],
        '每次对半分，到单元素返回，递归调用几次？',
        '8 个叶子与 7 个内部结点共 15 次调用。最长活动路径只有 4 层。',
      ],
    ],
    (emit, n, mode) => {
      for (let k = 1; k <= n; k++) {
        const seq = [];
        for (let v = k; v; v >>= 1) seq.push(v);
        const h = seq.length;
        const formulas = {
          平方循环: [k * k, k + ' × ' + k, 'Θ(n²)'],
          三角循环: [(k * (k + 1)) / 2, k + ' × ' + (k + 1) + ' / 2', 'Θ(n²)'],
          反复折半: [h, '⌊log₂ ' + k + '⌋ + 1', 'Θ(log n)'],
          逐项遍历: [k, '' + k, 'Θ(n)'],
          逐项再折半: [k * h, k + ' × ' + h, 'Θ(n log n)'],
          二路递归: [2 * k - 1, '2 × ' + k + ' − 1', 'Θ(n) 次调用'],
        };
        const [count, expr, big] = formulas[mode];
        const extra =
          mode === '二路递归'
            ? '按 ⌊n/2⌋ 和 ⌈n/2⌉ 分成两个非空子问题，叶子 ' +
              k +
              ' 个。最大栈深 ' +
              (Math.ceil(Math.log2(k)) + 1) +
              ' 层，不含合并元素成本。'
            : '在 n = ' +
              k +
              ' 时反复整除的序列为 ' +
              seq.join(' → ') +
              '，共 ' +
              h +
              ' 轮。循环实现仅需常数额外空间。';
        emit(
          '规模 n = ' + k,
          mode + '执行 ' + count + ' 次，' + expr + ' = ' + count + '。',
          {
            type: 'meters',
            labels: ['折半', '线性', '平方', mode + '（所选）'],
            values: [h, k, k * k, count],
            i: 3,
            metric: big,
          },
          extra,
        );
      }
    },
  );
  growth.fields[1][2] = [...growth.fields[1][2], '三角循环', '逐项再折半', '二路递归'];
  teach(
    'insert',
    '在同一组数据上比较顺序表的搬移和单链表的指针改写。',
    [choose('操作', '顺序插入', '顺序删除', '链表插入', '链表删除')],
    '下标 k 从 0 开始。表长 n 时，插入需从 n−1 向 k 逆序后移，移动 n−k 次。删除需从 k+1 起往前覆盖，移动 n−1−k 次。链表从头结点出发走 k 步找到前驱。',
    '头结点不存数据。已知前驱时改链只需常数时间，按下标查找前驱仍可能走完整条链。删除时先保存被删指针，再绕过并释放它。删除模式忽略新元素。',
    [
      [
        '头插',
        ['2 4 6 8', 0, 1, '顺序插入'],
        '在表头放入 1，谁先移动？',
        '先将 8 搬至下标 4，最后再搬 2，共 4 次。若从头往后搬会覆盖下一个元素。',
      ],
      ['尾删', ['2 4 6 8', 3, 0, '顺序删除'], '删除最后一个元素要搬移几次？', '4−1−3 = 0，只需表长减一。'],
      [
        '带头结点插入',
        ['2 4 8', 2, 6, '链表插入'],
        '怎样避免丢失后继 8？',
        '从头结点前进 2 步到 4。先令新结点指向 8，再令 4 指向新结点。',
      ],
      [
        '删除唯一结点',
        ['7', 0, 0, '链表删除'],
        '删除后头结点去哪里？',
        '保留头结点，令其 next 指向空。只释放 7 所在的结点。',
      ],
    ],
    (emit, t, k, x, op) => {
      const a = ints(t, 0, 99, 14),
        n = a.length,
        insert = op.endsWith('插入');
      if (k > n || (!insert && k === n))
        throw Error('该操作的下标范围为 0 到 ' + (insert ? n : n - 1) + '。');
      if (op === '顺序插入') {
        a.push('·');
        emit('预留空间', '从尾端开始移动，保留未读取的元素。', cells(row('顺序表', a, [k], [n])));
        for (let j = n; j > k; j--) {
          a[j] = a[j - 1];
          a[j - 1] = '·';
          emit(
            '后移 ' + a[j],
            '把下标 ' + (j - 1) + ' 的元素移到 ' + j + '。',
            cells(row('顺序表', a, [j], [j - 1])),
            '还需后移 ' + (j - 1 - k) + ' 项。',
          );
        }
        a[k] = x;
        emit(
          '插入完成',
          '移动次数 n − k = ' + n + ' − ' + k + ' = ' + (n - k) + '。',
          cells(row('顺序表', a, [k])),
          '表长从 ' + n + ' 增加到 ' + (n + 1) + '。尾插时移动次数为 0。',
        );
        return;
      }
      if (op === '顺序删除') {
        const y = a[k];
        a[k] = '·';
        emit('删除 ' + y, '原位置空出，后继元素依次向左补位。', cells(row('顺序表', a, [k])));
        for (let j = k; j < n - 1; j++) {
          a[j] = a[j + 1];
          a[j + 1] = '·';
          emit(
            '前移 ' + a[j],
            '把下标 ' + (j + 1) + ' 的值写入下标 ' + j + '。',
            cells(row('顺序表', a, [j], [j + 1])),
          );
        }
        a.pop();
        emit(
          '删除完成',
          '移动次数 ' + n + ' − 1 − ' + k + ' = ' + (n - 1 - k) + '。',
          cells(row('顺序表', a.length ? a : ['空'])),
        );
        return;
      }
      const v = ['头', ...a],
        next = v.map((_, i) => (i < n ? i + 1 : '∅')),
        name = (i) => (i === '∅' ? '∅' : i ? 'N' + i : 'H');
      const draw = (title, note, j) =>
        emit(
          title,
          note,
          grid(
            ['地址', '值', 'next'],
            v.map((x, i) => [name(i), x, name(next[i])]),
            [j],
          ),
          '按 next 遍历，表格的物理行号不代表结点的逻辑位置。',
        );
      for (let i = 0; i <= k; i++) draw('定位前驱 ' + name(i), '从 H 出发前进 ' + i + ' / ' + k + ' 步。', i);
      if (insert) {
        v.push(x);
        next.push(next[k]);
        draw('s.next = p.next', '先保存原后继 ' + name(next[k]) + '。', n + 1);
        next[k] = n + 1;
        a.splice(k, 0, x);
        draw('p.next = s', '将前驱指向新结点。', k);
      } else {
        next[k] = next[k + 1];
        draw('p.next = q.next', '令前驱绕过 ' + name(k + 1) + '。', k);
        v[k + 1] = '已释放';
        next[k + 1] = '∅';
        a.splice(k, 1);
        draw('释放 q', '旧指针不能继续解引用。', k + 1);
      }
      draw('逻辑顺序', 'H → ' + [...a, '∅'].join(' → ') + '。访问前驱花 ' + k + ' 步。', k);
    },
  );
  const queue = teach(
    'queue',
    '试验上溢、下溢、回绕和不同的循环队列判满约定。',
    [['存储单元数 m', 8, 2, 16]],
    '操作 −1 表示取出。栈顶下标等于元素个数减一。循环队列 front 指向队首，rear 指向下次写入处。牺牲一格时长度为 (rear − front + m) mod m，保留计数器时全部 m 格都能使用。',
    '使用计数器时 front = rear 可能为空，也可能为满。必须同时看 count。空取或满写被拒绝，所有指针保持不变。',
    [
      [
        '队列回绕',
        ['1 2 3 -1 4 -1 5', '循环队列（留空位）', 4],
        '最后队头、队尾和长度分别是多少？',
        '写入 5 时 rear 从 0 到 1，front = 2，长度 (1−2+4) mod 4 = 3。队列逻辑次序为 3、4、5。',
      ],
      [
        '满空同址',
        ['1 2 3 4 5', '循环队列（计数）', 4],
        '写入 4 之后 front = rear，是否为空？',
        '计数器为 4，队列已满，不能再写入 5。',
      ],
      [
        '栈下溢',
        ['-1 4 8 9 -1 -1', '栈', 2],
        '哪些操作失败？出栈顺序呢？',
        '第一次取出时为空，压入 9 时已满。随后依次弹出 8、4。',
      ],
    ],
    (emit, t, mode, m) => {
      const a = Array(m).fill('·'),
        ops = ints(t, -1, 99, 30),
        out = [],
        stack = mode === '栈',
        linear = mode === '队列',
        cap = mode === '循环队列（留空位）' ? m - 1 : m;
      let f = 0,
        r = 0,
        count = 0;
      ops.forEach((v, i) => {
        let msg,
          at = -1;
        if (v === -1) {
          if (!count) msg = '下溢，拒绝取出';
          else {
            at = stack ? count - 1 : f;
            out.push(a[at]);
            msg = '从位置 ' + at + ' 取出 ' + a[at];
            a[at] = '·';
            count--;
            if (stack) r--;
            else if (linear) {
              a.shift();
              a.push('·');
              r--;
            } else f = (f + 1) % m;
          }
        } else if (count === cap) msg = '已满，拒绝写入 ' + v;
        else {
          at = r;
          a[at] = v;
          count++;
          r = linear || stack ? r + 1 : (r + 1) % m;
          msg = '向位置 ' + at + ' 写入 ' + v;
        }
        const status = stack
          ? 'top = ' + (count - 1)
          : linear
            ? '队首在左侧，出队后其余元素前移'
            : 'front = ' + f + '，rear = ' + r;
        const seq = indices(count).map((j) => a[(f + j) % m]);
        emit(
          '操作 ' + (i + 1) + ' · ' + (v === -1 ? '取出' : '写入'),
          msg + '。' + status + '。',
          {
            ...cells(
              row('操作', ops, [i]),
              row(mode.startsWith('循环') ? '物理槽位' : mode, a, [at], [stack ? count - 1 : f]),
              row('已取出', out.length ? out : ['—']),
            ),
            metric: count + ' / ' + cap,
          },
          '逻辑顺序（' + (stack ? '栈底到栈顶' : '队首到队尾') + '）为 ' + (seq.join(' → ') || '空') + '。',
          cap < m
            ? '当前长度 (' +
                r +
                ' − ' +
                f +
                ' + ' +
                m +
                ') mod ' +
                m +
                ' = ' +
                count +
                '，满条件为 (rear + 1) mod m = front。'
            : '元素个数为 ' + count + '，容量为 ' + m + '。',
        );
      });
    },
  );
  queue.fields[1][2] = ['队列', '栈', '循环队列（留空位）', '循环队列（计数）'];
  teach(
    'heap',
    '切换堆序，比较自底向下调整、逐项上浮和删除堆顶。',
    [choose('堆序', '大顶堆', '小顶堆'), choose('操作', '自底向上建堆', '逐个插入', '建堆后删除堆顶')],
    '零基下标 i 的孩子是 2i+1 和 2i+2，父结点是 ⌊(i−1)/2⌋。下沉先从两个孩子中选优，再与父比较。上浮只与自己的父结点比较。删除时用尾元素补到根，再下沉。',
    '自底向上建堆时间 Θ(n)，逐项插入最坏 Θ(n log n)。两种方法不保证得到相同的堆。相等时本例优先左孩子，父子相等无需交换。交换次数和关键字比较次数要分别计数。',
    [
      [
        '完全二叉树',
        ['1 2 3 4 5 6 7 8', '大顶堆', '自底向上建堆'],
        '最后一个非叶结点在哪里，共交换多少次？',
        '从下标 3 起，依次调整 3、2、1、0 号子树，交换 1+1+2+2 = 6 次。',
      ],
      [
        '逐项上浮',
        ['1 2 3 4 5 6 7 8', '大顶堆', '逐个插入'],
        '相同输入改成逐项插入呢？',
        '每个新元素都大于已有元素，一直升到根，共交换 0+1+1+2+2+2+2+3 = 13 次。',
      ],
      [
        '删除堆顶',
        ['2 4 3 8 7', '小顶堆', '建堆后删除堆顶'],
        '删除 2 后，补到根的 7 要和谁交换？',
        '左右孩子是 4 和 3，应与较小的 3 交换，最终数组为 3、4、7、8。',
      ],
      [
        '重复关键字',
        ['5 5 5 5', '大顶堆', '自底向上建堆'],
        '相等的父子需要交换吗？',
        '0 次交换即可满足堆序，但仍需比较 3 次。',
      ],
    ],
    (emit, t, order, mode) => {
      const xs = ints(t, -999, 999, 31),
        a = mode === '逐个插入' ? [] : [...xs],
        better = (x, y) => (order === '大顶堆' ? x > y : x < y);
      let swaps = 0,
        comparisons = 0;
      function show(title, note, i = -1, j = -1) {
        emit(
          title,
          note,
          { type: 'tree', ...row('', a, [i], [j]), metric: '交换 ' + swaps + ' 次', comparisons, swaps },
          '累计关键字比较 ' + comparisons + ' 次，交换 ' + swaps + ' 次。只统计调整堆序的交换。',
        );
      }
      function swap(i, j) {
        [a[i], a[j]] = [a[j], a[i]];
        swaps++;
        show('交换', '下标 ' + i + ' 和 ' + j + ' 的值互换。', i, j);
      }
      function sink(i) {
        while (2 * i + 1 < a.length) {
          let c = 2 * i + 1;
          if (c + 1 < a.length) {
            comparisons++;
            if (better(a[c + 1], a[c])) c++;
          }
          comparisons++;
          show(
            '比较父子',
            '下标 ' +
              i +
              ' 的' +
              (2 * i + 2 < a.length ? '两个孩子中选出' : '唯一孩子是') +
              a[c] +
              '，与父值 ' +
              a[i] +
              ' 比较。',
            i,
            c,
          );
          if (!better(a[c], a[i])) {
            show('无需交换', '满足' + order + '关系，该子树调整结束。', i, c);
            break;
          }
          swap(i, c);
          i = c;
        }
      }
      if (mode === '逐个插入')
        for (const x of xs) {
          let j = a.length;
          a.push(x);
          show('追加 ' + x, '插入数组尾部的下标 ' + j + '，然后沿父结点方向检查。', j);
          while (j) {
            const p = (j - 1) >> 1;
            comparisons++;
            show(
              '检查父结点',
              '父下标 ⌊(' + j + '−1)/2⌋ = ' + p + '，比较 ' + a[j] + ' 与 ' + a[p] + '。',
              p,
              j,
            );
            if (!better(a[j], a[p])) break;
            swap(p, j);
            j = p;
          }
        }
      else {
        const p = (a.length >> 1) - 1;
        const c = 2 * p + 1;
        show(
          '初始数组',
          p < 0 ? '单个结点已经满足堆序。' : '最后一个非叶结点为 ⌊' + a.length + '/2⌋ − 1 = ' + p + '。',
          p,
          c + 1 < a.length && better(a[c + 1], a[c]) ? c + 1 : c,
        );
        for (let i = p; i >= 0; i--) sink(i);
      }
      show('建堆完成', '根为 ' + a[0] + '。各子树均符合' + order + '关系。', 0);
      if (mode === '建堆后删除堆顶') {
        const removed = a[0],
          tail = a.pop();
        if (!a.length) {
          emit('空堆', '删除唯一元素 ' + removed + ' 后堆为空。', cells(row('堆', ['空'])));
          return;
        }
        a[0] = tail;
        show('删除 ' + removed, '将尾元素 ' + tail + ' 放到根，有效堆长减一。', 0);
        sink(0);
        show('调整完成', '新堆顶为 ' + a[0] + '，当前堆长 ' + a.length + '。', 0);
      }
    },
  );
  const tree = teach(
    'tree',
    '用 # 表示缺失的下标，观察访问路径、前驱后继和层序队列。',
    [],
    '数组按完全二叉树位置编号，空位也占下标。先序按根左右，中序按左根右，后序按左右根。层序先出队一个结点，再把存在的左右孩子依次入队。',
    '空指针不是值为 0 的结点。中序线索化仅在左、右孩子为空时才改接中序前驱、后继，不能覆盖真的孩子。值重复时仍按原始下标区分结点。',
    [
      [
        '缺右子树',
        ['7 3 # 1 5', '中序'],
        '空位是否参与输出？',
        '下标 2 为空。访问 3 的左孩子 1，再访问 3、5，最后访问根 7。',
      ],
      [
        '层序队列',
        ['1 2 3 # 5 6 #', '层序'],
        '访问 3 后队列是什么？',
        '2 出队后队列为 3、5，3 出队后将 6 加入，得到 5、6。',
      ],
      [
        '中序线索',
        ['4 2 6 1 3 5 7', '中序线索'],
        '值为 3 的叶子左右线索指向谁？',
        '中序序列为 1 到 7。3 的两个孩子均为空，其线索分别指向 2 和 4。',
      ],
      ['后序根位置', ['9 8 7 6', '后序'], '根结点何时输出？', '先访问 6、8，再访问 7，最后输出 9。'],
    ],
    (emit, t, m) => {
      const a = t.split(/[\s,，]+/).map((x) => (/^[#·]$/.test(x) ? '·' : ints(x, -99, 99, 1)[0]));
      const has = (i) => i < a.length && a[i] !== '·';
      if (!has(0) || a.length > 31 || a.some((v, i) => i && has(i) && !has((i - 1) >> 1)))
        throw Error('根必须存在，最多 31 个位置。空结点不能有孩子。');
      const order = [],
        waiting = [];
      if (m === '层序') {
        const q = [0];
        while (q.length) {
          const u = q.shift();
          order.push(u);
          q.push(...[2 * u + 1, 2 * u + 2].filter(has));
          waiting.push(q.map((i) => a[i]));
        }
      } else {
        function walk(i) {
          if (!has(i)) return;
          if (m === '先序') order.push(i);
          walk(2 * i + 1);
          if (m.startsWith('中序')) order.push(i);
          walk(2 * i + 2);
          if (m === '后序') order.push(i);
        }
        walk(0);
      }
      const desc = (i) => (i == null ? '空' : a[i] + '（下标 ' + i + '）');
      order.forEach((u, j) => {
        const path = [u];
        while (path[0]) path.unshift((path[0] - 1) >> 1);
        const line =
          m === '层序'
            ? '出队并加入孩子后，队列为 ' + (waiting[j].join(' → ') || '空') + '。'
            : m === '中序线索'
              ? (has(2 * u + 1) ? '左孩子保留' : '左线索指向 ' + desc(order[j - 1])) +
                '，' +
                (has(2 * u + 2) ? '右孩子保留' : '右线索指向 ' + desc(order[j + 1])) +
                '。'
              : m + '遍历的前驱为 ' + desc(order[j - 1]) + '，后继为 ' + desc(order[j + 1]) + '。';
        emit(
          '访问 ' + a[u],
          line,
          {
            type: 'tree',
            ...row('', a, [u], order.slice(0, j)),
            output: order.slice(0, j + 1).map((i) => a[i]),
          },
          '从根到当前结点的路径为 ' + path.map((i) => a[i]).join(' → ') + '，位于第 ' + path.length + ' 层。',
        );
      });
    },
  );
  tree.fields[1][2] = [...tree.fields[1][2], '中序线索'];
  tree.fields[0][0] = '按数组下标输入（# 为空）';
  teach(
    'huffman',
    '从权值合并到前缀编码，逐项核对 WPL 和平均码长。',
    [choose('分支标记', '左 0 右 1', '左 1 右 0')],
    '每次合并最轻的两棵子树，合并权重相加得到 WPL。等价地，从根按左右标记读出每个叶子的编码，计算 Σ 权重 × 码长。平均码长 = WPL / 权重之和。',
    '相同权值可能导致多棵最优树。本例同权按入队先后选取。交换左右标记只改码字，不改码长。仅有一个符号时按树根深度 0 计算，实际通信可以另约定一位编码。',
    [
      [
        '经典六符号',
        ['5 9 12 13 16 45', '左 0 右 1'],
        '每个符号平均用几位？',
        '合并代价 14+25+30+55+100 = 224，权重和为 100，平均 2.24 位。',
      ],
      [
        '同权值',
        ['2 2 2 2', '左 1 右 0'],
        '交换左右 0、1 会改变压缩率吗？',
        '每个叶子深度均为 2，WPL = 4×2×2 = 16。交换标记后平均仍为 2 位。',
      ],
      [
        '单叶边界',
        ['9', '左 0 右 1'],
        '根本身就是叶子，WPL 为多少？',
        '树中没有边，根到叶子长度为 0，故 WPL = 0。',
      ],
    ],
    (emit, t, mode) => {
      const weights = ints(t, 1),
        nodes = weights.map((w, i) => ({ w, i, id: String.fromCharCode(65 + i) })),
        codes = [];
      let cost = 0;
      while (nodes.length > 1) {
        nodes.sort((a, b) => a.w - b.w);
        const before = nodes.map((n) => n.w),
          [l, r] = nodes.splice(0, 2),
          w = l.w + r.w;
        cost += w;
        nodes.push({ w, l, r, id: '(' + l.id + r.id + ')' });
        nodes.sort((a, b) => a.w - b.w);
        emit(
          '合并 ' + l.w + ' 和 ' + r.w,
          '得到权值 ' + w + '，合并代价累计 ' + cost + '。',
          cells(
            row('取最小两项', before, [0, 1]),
            row(
              '重新入队',
              nodes.map((n) => n.w),
            ),
          ),
          l.id + ' 与 ' + r.id + ' 合并，各自包含的叶子深度均增加 1。',
        );
      }
      const left = mode === '左 0 右 1' ? 0 : 1;
      function encode(node, prefix) {
        if (node.i != null) {
          codes[node.i] = prefix;
          return;
        }
        encode(node.l, prefix + left);
        encode(node.r, prefix + (1 - left));
      }
      encode(nodes[0], '');
      const data = weights.map((w, i) => [
        String.fromCharCode(65 + i),
        w,
        codes[i] || '空串',
        codes[i].length,
        w * codes[i].length,
      ]);
      emit(
        'WPL = ' + cost,
        '平均码长 ' + cost + ' / ' + nodes[0].w + ' ≈ ' + Number((cost / nodes[0].w).toFixed(4)) + ' 位。',
        { ...grid(['符号', '权重', '编码', '码长', '贡献'], data), codes },
        '叶子贡献之和 ' + data.map((r) => r[4]).join(' + ') + ' = ' + cost + '。',
      );
    },
  );
  const weights = '4 2 1 5 8 2 6 3';
  const graph = teach(
    'graph',
    '比较遍历、最短路、生成树和有向图。边权按给定顺序输入，x 表示无边，r2 表示反向且权为 2。',
    [],
    'Dijkstra 以到源点的累计距离为键，Prim 以跨割的单边代价为键。Kruskal 按边权升序，用并查集排除环。拓扑排序每次删入度为 0 的点，关键路径按拓扑序取最长到达时间 ve，再逆序求最迟时刻 vl。',
    '拓扑排序和关键路径把 AB 解释为 A→B，r 前缀反转方向，其他模式视为无向。允许 0 权，不接受负权。BFS 的最短性仅指边数。AOE 模式若有多个源点或汇点，视为连接零工期的虚拟源点和汇点。按字母顺序打破顶点并列。',
    [
      [
        '最短路径',
        ['Dijkstra', 'A', weights],
        '从 A 到 F 的最短距离是多少？',
        'A→C→B→D 的代价为 8，D 到 F 直接走还需 6，经 E 只需 2+3。最短距离 8+2+3 = 13，经 A→C→E→F 也可得到 13。',
      ],
      [
        '最小生成树',
        ['Kruskal', 'A', weights],
        '哪五条边能连接全部顶点且代价最小？',
        '按顺序接受 BC、AC、DE、EF，AB 形成环被舍弃，再用 BD 连接两部分。总权 1+2+2+3+5 = 13。',
      ],
      [
        '不可达',
        ['BFS', 'A', '1 1 1 x x 1 1 1'],
        '图中两部分是否连通？',
        '去掉 BD、CE 后，A 只可达 B、C。D、E、F 的层数保持无穷大。',
      ],
      [
        '拓扑判环',
        ['拓扑排序', 'A', '1 r2 1 5 8 2 6 3'],
        'A→B→C→A 会怎样？',
        '六个顶点的入度均非零，初始就没有可删除的点。拓扑排序失败，剩余点也可能只是受环影响。',
      ],
      [
        '关键路径',
        ['关键路径', 'A', weights],
        '如果边权表示工期，最快何时完成？',
        '在 E 处取来自 C 与 D 的到达时间最大值，max(5+8,9+2) = 13。最长路径 A→B→C→E→F，工期 4+1+8+3 = 16。',
      ],
    ],
    (emit, m, start, t) => {
      const N = 'ABCDEF',
        vs = indices(6),
        s = N.indexOf(start),
        directed = ['拓扑排序', '关键路径'].includes(m);
      const entries = t.split(/[\s,，]+/);
      if (entries.length !== 8) throw Error('请按 AB AC BC BD CE DE DF EF 提供 8 个权值或 x。');
      const edges = [];
      'AB AC BC BD CE DE DF EF'.split(' ').forEach((e, k) => {
        const v = entries[k].toLowerCase();
        if (v === 'x') return;
        if (!/^r?\d{1,2}$/.test(v)) throw Error('权值必须为 0 至 99，可用 x 省略边，r 表示反向。');
        const [i, j] = [...e].map((x) => N.indexOf(x));
        edges.push(v[0] === 'r' ? [j, i, +v.slice(1)] : [i, j, +v]);
      });
      const prev = vs.map(() => -1),
        seen = [],
        vals = vs.map(() => Infinity);
      const adj = (u) =>
        edges
          .flatMap(([i, j, w]) => (i === u ? [[j, w]] : !directed && j === u ? [[i, w]] : []))
          .sort((a, b) => a[0] - b[0]);
      const fmt = (a) => a.map((i) => N[i]).join(' → ') || '空';
      function show(title, note, label, values, extra, meta = {}) {
        emit(
          title,
          note,
          {
            type: 'graph',
            edges,
            directed,
            seen: [...seen],
            prev: [...prev],
            rows: [
              row(
                label,
                values.map((x) => (x === Infinity ? '∞' : x)),
                [seen.at(-1)],
                seen.slice(0, -1),
              ),
            ],
            ...meta,
          },
          extra,
        );
      }
      if (directed) {
        const deg = vs.map((i) => edges.filter(([a, b]) => b === i).length),
          ve = vs.map(() => 0);
        const zeros = () => vs.filter((i) => deg[i] === 0 && !seen.includes(i));
        show(
          '初始化入度',
          '可选顶点 ' + fmt(zeros()) + '。',
          '入度',
          deg,
          '有向模式不使用起点参数。按入边条数统计初始入度。',
        );
        while (zeros().length) {
          const u = zeros()[0];
          seen.push(u);
          const changes = [];
          for (const [v, w] of adj(u)) {
            deg[v]--;
            changes.push(N[v] + ' 入度减至 ' + deg[v]);
            if (ve[u] + w > ve[v]) {
              ve[v] = ve[u] + w;
              prev[v] = u;
            }
          }
          show(
            '移除 ' + N[u],
            '拓扑序 ' + fmt(seen) + '，剩余可选 ' + fmt(zeros()) + '。',
            '入度',
            deg,
            changes.join('，') || '该顶点没有出边。',
          );
        }
        if (seen.length < 6) {
          show(
            '存在有向环',
            '仍有 ' + (6 - seen.length) + ' 个顶点，已无零入度顶点。',
            '余入度',
            deg,
            '剩余顶点包含环，不能继续计算关键路径。',
            { cycle: true },
          );
          return;
        }
        if (m === '拓扑排序') return;
        const duration = Math.max(...ve),
          vl = vs.map(() => duration);
        show(
          '最早完成时间',
          've(v) = max{ve(u) + w(u,v)}，工期 ' + duration + '。',
          '最早 ve',
          ve,
          '按拓扑序递推。只有所有前置事件结束后，目标事件才能发生。',
        );
        const order = [...seen].reverse();
        seen.length = 0;
        for (const u of order) {
          seen.push(u);
          const candidates = adj(u).map(([v, w]) => vl[v] - w);
          if (candidates.length) vl[u] = Math.min(...candidates);
          show(
            '逆推 ' + N[u],
            candidates.length
              ? '最迟时刻 = min(' + candidates.join(', ') + ') = ' + vl[u] + '。'
              : '汇点最迟时刻取总工期 ' + duration + '。',
            '最迟 vl',
            vl,
            '最迟时刻取所有后继允许的开工时间中的最小值。',
          );
        }
        const rows = edges.map(([u, v, w]) => [N[u] + '→' + N[v], w, ve[u], vl[v] - w, vl[v] - w - ve[u]]);
        const hot = indices(rows.length).filter((i) => !rows[i][4]);
        emit(
          '总工期 ' + duration,
          '关键活动 ' + (hot.map((i) => rows[i][0]).join('、') || '无') + '。',
          { ...grid(['活动', '工期', '最早开始', '最迟开始', '时差'], rows, hot), duration },
          '活动最早开始为起点 ve，最迟开始为终点 vl 减去工期。时差为 0 的活动不能推迟。',
        );
        return;
      }
      if (m === 'Kruskal') {
        const parent = [...vs],
          tree = vs.map(() => []);
        const root = (i) => (parent[i] === i ? i : (parent[i] = root(parent[i])));
        const orient = (u, p) => {
          prev[u] = p;
          for (const v of tree[u]) if (v !== p) orient(v, u);
        };
        let cost = 0,
          selected = 0;
        for (const [u, v, w] of [...edges].sort((a, b) => a[2] - b[2])) {
          const a = root(u),
            b = root(v),
            take = a !== b;
          if (take) {
            parent[b] = a;
            cost += w;
            selected++;
            tree[u].push(v);
            tree[v].push(u);
            orient(u, -1);
          }
          seen.splice(0, seen.length, ...vs.filter((i) => tree[i].length && i !== v), v);
          show(
            (take ? '选择 ' : '舍弃 ') + N[u] + N[v],
            (take ? '合并不同连通分量' : '两端已连通，加入会形成环') + '，当前总权 ' + cost + '。',
            '集合代表',
            vs.map((i) => N[root(i)]),
            '边权 ' + w + '，已选 ' + selected + ' 条边。Kruskal 不使用起点。',
          );
          if (selected === 5) break;
        }
        show(
          selected === 5 ? '最小生成树' : '最小生成森林',
          '选中 ' + selected + ' 条边，总权 ' + cost + '。',
          '集合代表',
          vs.map((i) => N[root(i)]),
          '剩余连通分量 ' + (6 - selected) + ' 个。',
          { cost, selected },
        );
        return;
      }
      if (m === 'Floyd') {
        const d = vs.map((i) => vs.map((j) => (i === j ? 0 : Infinity)));
        for (const [i, j, w] of edges) d[i][j] = d[j][i] = w;
        for (const k of [-1, ...vs]) {
          const changes = [];
          if (k >= 0)
            for (const u of vs)
              for (const v of vs)
                if (d[u][v] > d[u][k] + d[k][v]) {
                  d[u][v] = d[u][k] + d[k][v];
                  if (u < v) changes.push(N[u] + N[v] + ' 降至 ' + d[u][v]);
                }
          emit(
            k < 0 ? '初始距离矩阵' : '允许经 ' + N[k] + ' 中转',
            changes.join('，') || (k < 0 ? '自身距离为零，未直接相连的点对初始为 ∞。' : '本轮没有更短路径。'),
            grid(
              ['源 / 终', ...N],
              vs.map((i) => [N[i], ...d[i].map((x) => (isFinite(x) ? x : '∞'))]),
              [k],
            ),
            'D[i,j] 取旧值与 D[i,k]+D[k,j] 中较小者。全源计算不使用单独起点。',
          );
        }
        return;
      }
      vals[s] = 0;
      const q = [s];
      if (m === 'DFS') {
        function visit(u) {
          seen.push(u);
          show(
            '深入 ' + N[u],
            '访问顺序 ' + fmt(seen) + '。',
            '树深度',
            vals,
            '只沿未访问的邻接点深入，遇到已访问顶点时跳过。',
          );
          for (const [v] of adj(u))
            if (!seen.includes(v)) {
              prev[v] = u;
              vals[v] = vals[u] + 1;
              visit(v);
            }
        }
        visit(s);
      } else
        while (seen.length < 6) {
          const u =
            m === 'BFS'
              ? q.shift()
              : vs.filter((i) => !seen.includes(i) && isFinite(vals[i])).sort((a, b) => vals[a] - vals[b])[0];
          if (u === undefined) break;
          seen.push(u);
          const relax = [];
          for (const [v, w] of adj(u)) {
            if (seen.includes(v)) continue;
            const d = m === 'BFS' ? vals[u] + 1 : m === 'Prim' ? w : vals[u] + w;
            if (d < vals[v]) {
              relax.push(
                N[v] +
                  ' 由 ' +
                  (isFinite(vals[v]) ? vals[v] : '∞') +
                  ' 改为 ' +
                  (m === 'Prim' ? w : vals[u] + ' + ' + (m === 'BFS' ? 1 : w) + ' = ' + d),
              );
              vals[v] = d;
              prev[v] = u;
              if (m === 'BFS') q.push(v);
            }
          }
          const label = m === 'Prim' ? '接入代价' : m === 'BFS' ? '边数' : '最短路估计';
          show(
            '选中 ' + N[u],
            '访问顺序 ' +
              fmt(seen) +
              (m === 'Prim'
                ? '，树权重合计 ' + seen.reduce((a, i) => a + vals[i], 0)
                : m === 'BFS'
                  ? '，队列 ' + fmt(q)
                  : '，确定最短距离 ' + vals[u]),
            label,
            vals,
            relax.join('；') || '没有可以改进的邻接点。',
          );
        }
      if (seen.length < 6)
        show(
          '起点分量已遍历',
          '不可达顶点 ' + fmt(vs.filter((i) => !seen.includes(i))) + '。',
          '当前值',
          vals,
          m === 'Prim'
            ? '图不连通，不能得到覆盖全图的生成树。'
            : '∞ 表示从起点无路径。要遍历全图需从未访问顶点重新出发。',
        );
    },
  );
  graph.fields[0][2] = [...graph.fields[0][2], 'Kruskal', 'Floyd', '拓扑排序', '关键路径'];

  teach(
    'binary',
    '查找任意命中、首个或末个相等元素，或定位有序插入点。',
    [choose('目标', '任意命中', '首个相等', '末个相等', '首个不小于', '首个大于')],
    '本例使用闭区间 [low, high] 和向下取整的中点。查左边界时，若 a[mid] ≥ x，记下候选并把 high 调至 mid−1。查右边界时，把等号归入向右走的条件。最后再判断是否真的相等。',
    '位置 n 是尾部插入点，不是合法元素下标。查找失败表示区间为空，不代表一定比较了 ⌈log₂(n+1)⌉ 次。比较次数按访问过的中点计，不计循环条件。',
    [
      [
        '重复值左界',
        ['2 4 4 4 8', 4, '首个相等'],
        '下标 2 已等于 4，为什么还要向左？',
        '下标 2 只是候选，继续比较下标 0、1，最终返回 1。',
      ],
      [
        '重复值右界',
        ['2 4 4 4 8', 4, '末个相等'],
        '最后一个 4 位于哪个下标？',
        '首次命中 2 后保留右区间，依次比较 3、4。最后命中的下标是 3。',
      ],
      [
        '查找失败',
        ['1 3 5 7', 4, '任意命中'],
        '查找 4 失败时 low 与 high 是多少？',
        '先比较下标 1 的 3，再比较下标 2 的 5。最终 low = 2，high = 1。',
      ],
      [
        '尾插边界',
        ['2 4 4 4', 4, '首个大于'],
        '在哪里插入 4 才能保持原有相等记录在前？',
        '应插到所有 4 之后，返回数组长度 4。原数组末项下标为 3。',
      ],
    ],
    (emit, t, x, mode) => {
      const a = ints(t, -999, 999);
      if (a.some((v, i) => v < a[i - 1])) throw Error('请按非递减顺序输入。');
      let low = 0,
        high = a.length - 1,
        best = -1,
        count = 0;
      const boundary = mode === '首个大于' || mode === '首个不小于';
      while (low <= high) {
        const mid = (low + high) >> 1,
          v = a[mid],
          equal = x === v,
          hit = equal && mode === '任意命中';
        const goRight = v < x || (equal && (mode === '末个相等' || mode === '首个大于'));
        if (equal && !boundary) best = mid;
        const detail =
          'mid = ⌊(' +
          low +
          ' + ' +
          high +
          ') / 2⌋ = ' +
          mid +
          '。' +
          (hit
            ? '允许任意命中，停止。'
            : (equal ? '相等时仍需检查边界。' : '') +
              (goRight ? 'low = mid+1 = ' + (mid + 1) : 'high = mid−1 = ' + (mid - 1)) +
              '。');
        emit(
          '比较第 ' + ++count + ' 次',
          '下标 ' + mid + ' 的 ' + v + (v < x ? ' 小于 ' : equal ? ' 等于 ' : ' 大于 ') + x + '。',
          cells(row('有序数组', a, [mid], [low, high])),
          detail,
        );
        if (hit) break;
        if (goRight) low = mid + 1;
        else high = mid - 1;
      }
      const index = boundary ? low : best;
      emit(
        index === -1 ? '未找到' : index === a.length ? '尾后位置 ' + index : '命中下标 ' + index,
        '比较 ' + count + ' 次，low = ' + low + '，high = ' + high + '。',
        { ...cells(row('有序数组', a, [index])), index, count },
        boundary
          ? '返回 ' + index + ' 表示分界点。此处元素若存在，满足「' + mode + ' ' + x + '」。'
          : index === -1
            ? '所有候选均已排除。'
            : '按当前规则返回第 ' + (index + 1) + ' 个元素，零基下标 ' + index + '。',
      );
    },
  );
  teach(
    'hash',
    '比较线性探测、平方探测和拉链法，算成功 ASL 并试查一个关键字。',
    [choose('冲突处理', '线性探测', '平方探测', '拉链法'), ['试查关键字', 43, 0, 999]],
    '初始位置 h = key mod m，线性探测用 (h+i) mod m，平方探测用 (h+i²) mod m，i 从 0 开始。拉链法按输入次序尾插。等概率成功 ASL 是各已插入关键字的查找长度之和除以实际插入数。',
    '开放定址每看一个槽位计一次，失败时也计算终止空位。拉链法只计链中关键字比较。平方探测可能重复访问部分地址，即使还有空位也可能插入失败。本例约定至多探测 m 次。若题目给出 ±i² 或不同模数，探测序列会变。',
    [
      [
        '线性回绕',
        ['2 5 8', 3, '线性探测', 8],
        '三个关键字都映射到 2，成功 ASL 是多少？',
        '2、5、8 依次落入下标 2、0、1。长度为 1、2、3，等概率 ASL = 2。',
      ],
      [
        '平方探测失败',
        ['0 4 8', 4, '平方探测', 8],
        '表还没有满，为何 8 不能插入？',
        'i² mod 4 只有 0、1 两种值，探测序列 0、1、0、1。两个槽都被占用。',
      ],
      [
        '拉链失败',
        ['1 4 7 2', 3, '拉链法', 10],
        '查找 10 需要比较几个关键字？',
        '10 mod 3 = 1，依次比较 1、4、7，共 3 次。拉链法允许元素数超过表长。',
      ],
      [
        '装填因子',
        ['10 17 24 31', 7, '线性探测', 38],
        '查找 38 时第一次空槽在哪里？',
        '从 3 开始，3、4、5、6 均占用，回到 0 发现空位。共探测 5 次。',
      ],
    ],
    (emit, t, n, mode, target) => {
      const xs = ints(t, 0, 999, 16);
      if (new Set(xs).size !== xs.length) throw Error('请使用互异关键字。');
      const chain = mode === '拉链法',
        buckets = indices(n).map(() => []),
        costs = [],
        failed = [];
      const probe = (x, j) => (x + (mode === '平方探测' ? j * j : j)) % n;
      const view = (k, i) =>
        cells(
          row('关键字', xs, [k]),
          row(
            chain ? '桶内次序' : '散列表',
            buckets.map((a) => (a.length > 1 ? a.join('→') : (a[0] ?? '·'))),
            [i],
          ),
        );
      xs.forEach((x, k) => {
        const h = x % n;
        if (chain) {
          buckets[h].push(x);
          costs.push(buckets[h].length);
          emit(
            '尾插 ' + x,
            x + ' mod ' + n + ' = ' + h + '。写入桶内第 ' + buckets[h].length + ' 个位置。',
            view(k, h),
          );
          return;
        }
        for (let j = 0; j < n; j++) {
          const i = probe(x, j),
            detail =
              'h = ' + x + ' mod ' + n + ' = ' + h + '，位移为 ' + (mode === '平方探测' ? j + '²' : j) + '。';
          if (!buckets[i].length) {
            buckets[i].push(x);
            costs.push(j + 1);
            emit('写入 ' + x, '第 ' + (j + 1) + ' 次探测到下标 ' + i + ' 的空槽。', view(k, i), detail);
            return;
          }
          emit('冲突于 ' + i, '槽内已有 ' + buckets[i][0] + '，未写入。', view(k, i), detail);
        }
        failed.push(x);
        emit('插入失败', '已探测 ' + n + ' 次，无法写入 ' + x + '。', view(k, -1));
      });
      const total = costs.reduce((a, b) => a + b, 0),
        asl = total / costs.length;
      let probes = 0,
        found = false,
        s = -1;
      if (chain) {
        s = target % n;
        for (const k of buckets[s]) {
          probes++;
          if (k === target) {
            found = true;
            break;
          }
        }
      } else
        for (let j = 0; j < n; j++) {
          s = probe(target, j);
          probes++;
          found = buckets[s][0] === target;
          if (found || !buckets[s].length) break;
        }
      emit(
        '试查 ' + target + (found ? ' 成功' : ' 失败'),
        '本次' +
          (chain ? '比较' : '探测') +
          ' ' +
          probes +
          ' 次。等概率成功 ASL ≈ ' +
          Number(asl.toFixed(3)) +
          '。',
        { ...view(-1, s), costs, failed, found, probes, asl },
        '各已插入关键字的查找长度为 ' +
          costs.join('、') +
          '。合计 ' +
          total +
          '，成功数 ' +
          costs.length +
          '，装填因子 ' +
          costs.length +
          ' / ' +
          n +
          '。' +
          (failed.length ? '未插入 ' + failed.join('、') + '。' : ''),
      );
    },
  );
  teach(
    'kmp',
    '构造 π、next 与 nextval，跟踪失配、重叠匹配和字符比较次数。',
    [choose('失配表', '前缀函数 π', 'next', 'nextval'), choose('查找范围', '首次匹配', '全部匹配')],
    'π[i] 是模式串前 i+1 个字符的最长相等真前后缀长度。本实验采用零基下标，next[0] = −1，next[j] = π[j−1]。若 P[j] 与 P[next[j]] 相同，可直接回退到 nextval[next[j]]。',
    '教材若把 next 首项设为 0 且下标从 1 开始，需把本表的下标和数值同时加一。统计字符比较时不含建表。完整匹配后要用 π[m−1] 保留重叠，不要直接跳过整个模式串。',
    [
      [
        '失配回退',
        ['ABABABCABAB', 'ABABC', '前缀函数 π', '首次匹配'],
        '匹配 ABAB 后在第五位失配，已经匹配部分能保留多长？',
        'ABAB 的最长相等真前后缀为 AB，长度 2。保持主串下标 4，模式串回退到 2，最终起点为 2。',
      ],
      [
        '重叠匹配',
        ['AAAAA', 'AAA', 'next', '全部匹配'],
        'AAA 在主串中有几处？',
        '起点为 0、1、2。每次完整匹配后保留 π[2] = 2 个字符。',
      ],
      [
        '跳过重复比较',
        ['AAAB', 'AAAA', 'nextval', '首次匹配'],
        '为什么 B 不必再和其他 A 比较？',
        '四个位置的 nextval 均为 −1。比较 B 与最后的 A 失败即可前进，本次正文比较 4 次。',
      ],
      [
        '单字符模式',
        ['CABAC', 'A', 'nextval', '全部匹配'],
        '长度为 1 时失配表如何处理？',
        'nextval[0] = −1，每次失配主串前进，命中 1、3 两个位置。',
      ],
    ],
    (emit, s, p, mode, scope) => {
      if (!/^[a-zA-Z0-9]{1,20}$/.test(s) || !/^[a-zA-Z0-9]{1,12}$/.test(p))
        throw Error('主串最多 20 位，模式串最多 12 位，仅限英文和数字。');
      const pi = [0],
        next = [-1],
        val = [-1],
        hits = [];
      for (let j = 0; j < p.length; j++) {
        const trail = [];
        if (j) {
          let k = pi[j - 1];
          next[j] = k;
          val[j] = p[j] === p[k] ? val[k] : k;
          while (k && p[j] !== p[k]) {
            trail.push(k + ' → ' + pi[k - 1]);
            k = pi[k - 1];
          }
          pi[j] = k + Number(p[j] === p[k]);
        }
        emit(
          '建表 j = ' + j,
          '前缀 ' +
            p.slice(0, j + 1) +
            ' 的最长相等真前后缀为 ' +
            (p.slice(0, pi[j]) || '空串') +
            '，长度 ' +
            pi[j] +
            '。',
          cells(row('模式串', p, [j]), row('π', pi, [j]), row('next', next, [j]), row('nextval', val, [j])),
          (trail.length ? '计算 π 时长度回退 ' + trail.join('，') + '。' : '') +
            '失配若发生在此字符，next = ' +
            next[j] +
            '，优化后 nextval = ' +
            val[j] +
            '。',
        );
      }
      let i = 0,
        j = 0,
        count = 0;
      while (i < s.length) {
        const equal = s[i] === p[j],
          fallback = mode === 'nextval' ? val[j] : next[j];
        count++;
        const note = equal
          ? '相等，两个游标各前进一位。'
          : fallback === -1
            ? '无法复用前缀，主串前进一位，j 归零。'
            : 'i 保持 ' + i + '，模式串 j 从 ' + j + ' 回退至 ' + fallback + '。';
        emit(
          '比较 ' + s[i] + ' 与 ' + p[j],
          note,
          cells(
            row('主串', s, [i]),
            row('对齐模式', [...Array(i - j).fill(''), ...p], [i]),
            row(mode, mode === 'nextval' ? val : mode === 'next' ? next : pi, [
              mode === '前缀函数 π' ? j - 1 : j,
            ]),
          ),
          '正文字符比较累计 ' + count + ' 次，当前候选起点 ' + (i - j) + '。',
        );
        if (equal) {
          i++;
          j++;
        } else if (fallback === -1) {
          i++;
          j = 0;
        } else j = fallback;
        if (j === p.length) {
          hits.push(i - j);
          if (scope === '首次匹配') break;
          j = pi[p.length - 1];
          emit(
            '记录命中',
            '起始下标 ' + hits.at(-1) + '，保留长度 ' + j + ' 的公共前后缀。',
            cells(row('主串', s, hits), row('π', pi, [p.length - 1])),
          );
        }
      }
      emit(
        hits.length ? '匹配成功' : '未找到',
        (hits.length ? '起始下标为 ' + hits.join('、') + '。' : '主串已读完。') +
          '正文字符比较 ' +
          count +
          ' 次。',
        { ...cells(row('主串', s, hits), row('π', pi)), hits, count },
      );
    },
  );
  teach(
    'sort',
    '跟踪关键字比较、主数组写入次数与相等记录的原始次序。',
    [choose('显示粒度', '关键步骤', '逐次比较'), choose('快排枢轴', '末元素', '首元素', '中间元素')],
    '以零基原始下标给每条记录加标签。统计关键字比较次数和主数组写入次数，交换不同位置算两次写入，不计临时变量、辅助桶和循环边界。快速排序将选定枢轴换到末尾，用严格小于作左分区条件。',
    '稳定性要求任意输入都保持相等记录的相对顺序。某次没有逆转不能证明算法稳定。折半插入减少比较，但插入点后的记录仍需移动。低位优先基数排序每一趟必须稳定。',
    [
      [
        '逆序与逆序对',
        ['5 4 3 2 1', '冒泡排序', '关键步骤', '末元素'],
        '交换几次才能排好？',
        '逆序对个数 5×4/2 = 10，每次相邻交换恰消去一个逆序对，所以交换 10 次，主数组写入 20 次。',
      ],
      [
        '提前结束',
        ['1 2 3 4 5', '冒泡排序', '逐次比较', '末元素'],
        '已有序时仍会比较 10 次吗？',
        '首趟只比较 4 次且没有交换。检测到已排序，立即停止。',
      ],
      [
        '稳定性反例',
        ['4 4 1', '简单选择', '逐次比较', '末元素'],
        '两个 4 谁先输出？',
        '最小值 1 从尾端换到开头，原下标 0 的 4 到了下标 2，次序变为 1、0，出现逆转。',
      ],
      [
        '快排退化',
        ['1 2 3 4 5 6 7', '快速排序', '关键步骤', '末元素'],
        '为什么有序输入也会退化？',
        '每轮选择最大值，分区规模只减少 1。比较次数 6+5+4+3+2+1 = 21，改用中间元素仅需 10 次。',
      ],
      [
        '折半插入',
        ['5 4 3 2 1', '折半插入', '关键步骤', '末元素'],
        '二分定位能消除搬移吗？',
        '仍有 1+2+3+4 = 10 次后移，加上 4 次新值就位，共 14 次主数组写入。',
      ],
    ],
    (emit, t, m, granularity, pivotRule) => {
      const a = ints(t, 0, 99, 16).map((key, id) => ({ key, id })),
        n = a.length;
      let comparisons = 0,
        writes = 0,
        swaps = 0;
      const tag = (r) => r.key + '₍' + r.id + '₎';
      const stable = ['冒泡排序', '直接插入', '折半插入', '二路归并', '基数排序'].includes(m);
      function show(title, note, hot = [], extra = '') {
        const ids = a.map((r) => r.id),
          values = a.map((r) => r.key);
        emit(
          title,
          note,
          {
            type: 'bars',
            ...row('', values, hot),
            metric: '比较 ' + comparisons + ' · 写入 ' + writes,
            ids,
            writes,
            comparisons,
            swaps,
          },
          extra || '本步记录顺序（括号标记原下标）为 ' + a.map(tag).join('、') + '。',
          '交换 ' + swaps + ' 次，关键字比较 ' + comparisons + ' 次，主数组写入 ' + writes + ' 次。',
        );
      }
      function cmp(x, y, hot = []) {
        comparisons++;
        if (granularity === '逐次比较')
          show(
            '比较第 ' + comparisons + ' 次',
            tag(x) +
              (x.key === y.key ? ' = ' : x.key < y.key ? ' < ' : ' > ') +
              tag(y) +
              '，只按关键字决定次序。',
            hot,
          );
        return x.key - y.key;
      }
      function swap(i, j) {
        if (i === j) return;
        [a[i], a[j]] = [a[j], a[i]];
        writes += 2;
        swaps++;
        show('交换下标 ' + i + ' 与 ' + j, tag(a[i]) + ' 和 ' + tag(a[j]) + ' 交换位置。', [i, j]);
      }
      function quick(l, r) {
        if (l >= r) return;
        const pos = pivotRule === '首元素' ? l : pivotRule === '中间元素' ? (l + r) >> 1 : r;
        const pivot = a[pos];
        show('划分区间 [' + l + ', ' + r + ']', '选择 ' + tag(pivot) + ' 作枢轴，先放在末尾。', [pos]);
        swap(pos, r);
        let k = l;
        for (let j = l; j < r; j++) if (cmp(a[j], pivot, [j, r]) < 0) swap(k++, j);
        swap(k, r);
        show(
          '枢轴归位',
          '下标 ' + k + ' 已确定，左右区间分别有 ' + (k - l) + ' 和 ' + (r - k) + ' 条记录。',
          [k],
        );
        quick(l, k - 1);
        quick(k + 1, r);
      }
      function merge(l, r) {
        if (l >= r) return;
        const mid = (l + r) >> 1;
        merge(l, mid);
        merge(mid + 1, r);
        const left = a.slice(l, mid + 1),
          right = a.slice(mid + 1, r + 1),
          result = [];
        while (left.length && right.length)
          result.push(cmp(left[0], right[0]) <= 0 ? left.shift() : right.shift());
        result.push(...left, ...right);
        writes += result.length;
        a.splice(l, result.length, ...result);
        show(
          '合并有序段',
          '[' + l + ', ' + mid + '] 与 [' + (mid + 1) + ', ' + r + '] 归并，相等记录先取左段。',
          indices(r - l + 1).map((i) => l + i),
        );
      }
      function sink(i, k) {
        while (2 * i + 1 < k) {
          let c = 2 * i + 1;
          if (c + 1 < k && cmp(a[c + 1], a[c], [c, c + 1]) > 0) c++;
          if (cmp(a[i], a[c], [i, c]) >= 0) return;
          swap(i, c);
          i = c;
        }
      }
      show(
        '初始数组',
        '使用' + m + '，按非递减顺序排列。' + (stable ? '本实现保持稳定。' : '这种排序不能保证稳定。'),
      );
      if (m === '快速排序') quick(0, n - 1);
      else if (m === '二路归并') merge(0, n - 1);
      else if (m === '堆排序') {
        for (let i = (n >> 1) - 1; i >= 0; i--) sink(i, n);
        show('建堆完成', '堆顶为最大元素，将它移至未排定区间的末尾。', [0]);
        for (let i = n - 1; i > 0; i--) {
          swap(0, i);
          sink(0, i);
          show('缩小堆区', '剩余堆长 ' + i + '，尾部 ' + (n - i) + ' 项已排好。', [i]);
        }
      } else if (m === '冒泡排序') {
        for (let i = n - 1; i > 0; i--) {
          let moved = false;
          for (let j = 0; j < i; j++)
            if (cmp(a[j], a[j + 1], [j, j + 1]) > 0) {
              swap(j, j + 1);
              moved = true;
            }
          show('一趟结束', moved ? '本趟最大元素在下标 ' + i + ' 就位。' : '未发生交换，提前结束。', [i]);
          if (!moved) break;
        }
      } else if (m === '简单选择') {
        for (let i = 0; i < n - 1; i++) {
          let k = i;
          for (let j = i + 1; j < n; j++) if (cmp(a[j], a[k], [j, k]) < 0) k = j;
          show('本趟最小值', '未排定区间内的最小项是 ' + tag(a[k]) + '。', [i, k]);
          swap(k, i);
        }
      } else if (m === '基数排序') {
        for (const d of [1, 10]) {
          const buckets = indices(10).map(() => []);
          a.forEach((x) => buckets[Math.floor(x.key / d) % 10].push(x));
          writes += n;
          a.splice(0, n, ...buckets.flat());
          show(
            '收集' + (d === 1 ? '个' : '十') + '位',
            '从 0 号桶向 9 号桶收集。每个桶内部保留原顺序。',
            [],
            buckets
              .map((b, i) => (b.length ? i + ' 号桶 ' + b.map(tag).join('、') : ''))
              .filter(Boolean)
              .join('。'),
          );
        }
      } else {
        for (let gap = m === '希尔排序' ? n >> 1 : 1; gap; gap >>= 1) {
          for (let i = gap; i < n; i++) {
            const x = a[i];
            let j = i;
            if (m === '折半插入') {
              let lo = 0,
                hi = i;
              while (lo < hi) {
                const mid = (lo + hi) >> 1;
                if (cmp(a[mid], x, [mid, i]) <= 0) lo = mid + 1;
                else hi = mid;
              }
              j = lo;
            } else while (j >= gap && cmp(x, a[j - gap], [i, j - gap]) < 0) j -= gap;
            if (j !== i) {
              for (let k = i; k > j; k -= gap) a[k] = a[k - gap];
              a[j] = x;
              writes += (i - j) / gap + 1;
            }
            show(
              '增量 ' + gap + ' · 插入 ' + tag(x),
              '从下标 ' + i + ' 定位到 ' + j + '，原组内有 ' + (i - j) / gap + ' 项后移。',
              [j],
            );
          }
        }
      }
      const reversed = a.findIndex((x, i) => i && a[i - 1].key === x.key && a[i - 1].id > x.id);
      const note =
        reversed > 0
          ? '相等记录 ' + tag(a[reversed - 1]) + ' 排在 ' + tag(a[reversed]) + ' 前，原次序被逆转。'
          : stable
            ? '相等记录的原始次序保留。'
            : '本例未观察到逆转，但此算法不保证稳定。';
      show('排序完成', note, reversed > 0 ? [reversed - 1, reversed] : []);
    },
  );
}
if (typeof module !== 'undefined') module.exports = extendDS;
