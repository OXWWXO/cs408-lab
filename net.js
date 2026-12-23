'use strict';

// Background: https://datatracker.ietf.org/doc/rfc5681/ (Reno),
// https://www.rfc-editor.org/info/rfc9293/ (TCP sequence space),
// https://www.rfc-editor.org/info/rfc3021/ (/31 point-to-point links),
// https://www.rfc-editor.org/info/rfc9520/ (negative cache terminology).
// Network models are offline and deterministic. Each experiment accepts the original
// argument list too. The added fields default to the standard textbook assumptions.
function extendNet(labs) {
  const core = typeof module === 'undefined' ? Lab408 : require('./core');
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const fmt = (n) => Number(n.toPrecision(7));
  const check = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const option = (name, ...choices) => [name, choices[0], choices];
  const table = (head, rows, hot = [rows.length - 1]) => ({ type: 'table', head, rows, hot, mark: [] });
  const group = (label, values, hot = [], mark = []) => ({ label, values, hot, mark });
  function install(id, summary, extra, method, pitfall, cases, simulate) {
    const l = labs.find((l) => l.id === id);
    if (l.lesson) return;
    const fields = [...l.fields, ...extra];
    const complete = (values) => fields.map((f, i) => values[i] ?? f[1]);
    l.fields = fields;
    l.summary = summary;
    l.lesson = {
      method,
      pitfall,
      cases: cases.map(([name, values, question, solution]) => ({
        name,
        values: complete(values),
        question,
        solution,
      })),
    };
    l.run = (input = []) => {
      const args = complete(input).map((v, i) => {
        const [label, , min, max] = fields[i];
        const text = String(v).trim();
        check(text && text.length <= 500, '请检查「' + label + '」长度。');
        if (Array.isArray(min)) check(min.includes(text), '请检查「' + label + '」选项。');
        if (typeof min !== 'number') return text;
        check(
          /^-?\d+$/.test(text) && +text >= min && +text <= max,
          label + ' 请输入 ' + min + ' 到 ' + max + ' 的整数。',
        );
        return +text;
      });
      const frames = [];
      function step(title, note, view, ...detail) {
        frames.push({ title, note, ...view, detail: [note, ...detail] });
      }
      simulate(step, ...args);
      return frames;
    };
  }

  install(
    'delay',
    '逐跳计算整包到达时刻，比较连续分组流水、慢链路排队与逐包串行。',
    [
      ['等长分组数', 4, 1, 12],
      ['瓶颈速率（Mbps，0 取原速率）', 0, 0, 9999],
      ['瓶颈所在跳', 2, 1, 6],
      option('发送策略', '流水发送', '逐包串行'),
    ],
    '发送时间 T = 8L / (1000R) ms，其中 L 为字节数，R 为 Mbps。假设每跳传播速度 2×10⁸ m/s，则传播时间 P = 距离 km / 200 ms。第 i 个分组在第 j 跳要同时等到上游收完该包、本链路发完前一包，再用 Tⱼ + P 到达下一站。',
    '发送端发完最后一位时就能发送下一包，不必等最后一位到达对端。等长流水的后续包间隔取最慢一跳的发送时间。逐包串行对照假定上一包到终点后才发下一包，不计反馈开销。',
    [
      [
        '单包存储转发',
        [1500, 10, 100, 3, 1],
        '3 跳各 100 km，转发一个 1500 B 分组要多久？',
        '每跳发送 1.2 ms，传播 0.5 ms。先收全再转发，3 × 1.7 = 5.1 ms。',
      ],
      [
        '连续四包',
        [1500, 10, 100, 3, 4],
        '4 个分组是否需要 4 倍时间？',
        '首包需 5.1 ms。之后间隔 1.2 ms，末包在 5.1 + 3 × 1.2 = 8.7 ms 到达。逐包串行需 20.4 ms。',
      ],
      [
        '中间链路变慢',
        [1000, 8, 200, 3, 3, 2, 2],
        '第二跳只有 2 Mbps，第三包在此排队多久？',
        '每跳发送分别为 1、4、1 ms。第三包在 4 ms 到第二跳，等到 10 ms 才能发送，排队 6 ms。末包到终点用时 9 + 2 × 4 = 17 ms。',
      ],
      [
        '关闭流水',
        [1000, 8, 200, 3, 3, 2, 2, '逐包串行'],
        '同样三包彼此完全不重叠，耗时增加多少？',
        '每包耗时 1 + 4 + 1 + 3 × 1 = 9 ms，三包共 27 ms，比流水的 17 ms 多 10 ms。',
      ],
    ],
    (step, length, rate, km, hops, count, slow, where, strategy) => {
      check(!slow || where <= hops, '瓶颈所在跳不能超过链路数。');
      const tx = range(hops).map((i) => (length * 8) / (1000 * (slow && i + 1 === where ? slow : rate)));
      const prop = km / 200,
        busy = range(hops).fill(0),
        pipeline = strategy === '流水发送';
      const first = tx.reduce((a, b) => a + b, 0) + hops * prop;
      const head = ['包 / 跳', '入队 ms', '排队 ms', '开始 ms', '发完 ms', '到达 ms'];
      let finish = 0;
      for (let i = 1; i <= count; i++) {
        let arrival = pipeline ? 0 : finish;
        const rows = [];
        for (let j = 0; j < hops; j++) {
          const previous = busy[j],
            start = Math.max(arrival, previous),
            end = start + tx[j];
          busy[j] = end;
          const wait = start - arrival > 1e-9 ? start - arrival : 0;
          finish = end + prop;
          rows.push(['P' + i + ' / ' + (j + 1), fmt(arrival), fmt(wait), fmt(start), fmt(end), fmt(finish)]);
          const last = i === count && j === hops - 1;
          step(
            'P' + i + ' · 第 ' + (j + 1) + ' 跳',
            '从 ' +
              fmt(start) +
              ' ms 开始发送，传输 ' +
              fmt(tx[j]) +
              ' ms，传播 ' +
              fmt(prop) +
              ' ms，到达时刻 ' +
              fmt(finish) +
              ' ms。',
            { ...table(head, [...rows]), metric: fmt(finish) + ' ms', finish, wait },
            '开始时刻 = max(整包就绪 ' +
              fmt(arrival) +
              '，链路空闲 ' +
              fmt(previous) +
              ')，等待 ' +
              fmt(wait) +
              ' ms。' +
              (wait > 1e-9 ? '前一包尚未发完。' : '无需排队。'),
            last
              ? '首包 ' +
                  fmt(first) +
                  ' ms，后续间隔 ' +
                  fmt(pipeline ? Math.max(...tx) : first) +
                  ' ms。末包到达 ' +
                  fmt(finish) +
                  ' ms。'
              : '本例不计处理时延和外部流量。表内只展示当前分组经过的各跳。',
          );
          arrival = finish;
        }
      }
    },
  );

  labs.find((l) => l.id === 'channel').fields[2] = ['信噪比（默认 dB）', 20, -30, 1000000000];
  install(
    'channel',
    '从波特率推到比特率，再反推目标速率所需的码元数和信噪比。',
    [['目标速率（bit/s）', 18000, 1, 1000000000], option('信噪比输入口径', '分贝 dB', '线性功率比')],
    '在理想低通信道模型中，码元率不超过 2W 波特，每码元最多携带 log₂ M 位。高斯噪声模型的香农上限是 W log₂(1 + S/N)。题目同时给出两项约束时取较小值。目标 R 要求 S/N ≥ 2^(R/W) − 1，M ≥ 2^(R/2W)。',
    '分贝先除以 10 再作为 10 的指数。线性功率比可直接代入。两项上限都过关只说明没有被这两个上界排除，实际调制编码仍可能达不到。若码元种类限于 2 的整数次幂，向上取整的是每码元位数。',
    [
      [
        '噪声受限',
        [3000, '16', 20, 18000],
        '3 kHz、16 种码元、20 dB，18 kbps 能通过上限检查吗？',
        '两项上限分别是 24000 和约 19974.63 bit/s。目标 18000 需要 8 种码元、线性功率比至少 63，当前两项均满足。',
      ],
      [
        '码元受限',
        [3000, '2', 30, 12000],
        '30 dB 还不够吗？为何 12 kbps 仍不可达？',
        '二进制每码元 1 位，最多 6000 bit/s。至少要 2^(12000 / 6000) = 4 种码元。提高信噪比不能解除这个限制。',
      ],
      [
        '给定功率比',
        [4000, '8', 15, 16000, '线性功率比'],
        'S/N 直接给成 15，容量是多少？',
        '香农上限 4000 × log₂(1+15) = 16000 bit/s。不要把 15 当成 dB 再转换。',
      ],
      [
        '负分贝',
        [2000, '4', -10, 1000],
        '负的分贝值是否表示负容量？',
        '−10 dB 对应线性比 0.1，容量约 275.01 bit/s，大于零却达不到目标 1000 bit/s。',
      ],
    ],
    (step, w, m, s, r, unit) => {
      const db = unit === '分贝 dB';
      check(!db || s <= 90, '分贝输入范围为 −30 至 90。线性功率比请在进阶参数切换口径。');
      check(db || s >= 0, '线性功率比不能为负数。');
      const ratio = db ? 10 ** (s / 10) : s,
        ny = 2 * w * Math.log2(+m),
        sh = w * Math.log2(1 + ratio),
        limit = Math.min(ny, sh);
      const k = Math.ceil(r / (2 * w)),
        minM = k < 31 ? 2 ** k : '2^' + k;
      const sn = r / w < 48 ? fmt(Math.expm1((r / w) * Math.LN2)) : '2^(' + r + '/' + w + ') − 1';
      const view = (i) => ({
        type: 'meters',
        labels: ['码元上限', '香农上限', '共同上限', '目标速率'],
        values: [ny, fmt(sh), fmt(limit), r],
        i,
        limit,
        feasible: r <= limit,
      });
      step(
        '码元约束',
        '2 × ' + w + ' × log₂ ' + m + ' = ' + ny + ' bit/s。',
        view(0),
        '符号速率上限 ' + 2 * w + ' 波特，每码元 ' + Math.log2(+m) + ' 位。',
      );
      step(
        '功率比与噪声',
        (db ? '10^(' + s + '/10)' : '直接代入') +
          ' 得 S/N = ' +
          fmt(ratio) +
          '，香农上限 ' +
          fmt(sh) +
          ' bit/s。',
        view(1),
        '计算 ' + w + ' × log₂(1 + ' + fmt(ratio) + ')。',
      );
      step(
        '同时满足两项限制',
        '共同上界 ' +
          fmt(limit) +
          ' bit/s，' +
          (ny === sh ? '两项相等。' : ny < sh ? '受码元种类限制。' : '受噪声限制。'),
        view(2),
        '两种模型各自给出上界，不能将二者相加。',
      );
      step(
        '反推目标',
        r + ' bit/s ' + (r <= limit ? '通过上限检查。' : '超过上限。'),
        view(3),
        '若 M 为 2 的整数次幂，至少 ' + k + ' 位 / 码元，即 ' + minM + ' 种状态。',
        '香农公式要求线性 S/N 至少为 ' + sn + '。',
      );
    },
  );

  const link = labs.find((l) => l.id === 'window');
  // The batch can cover several alternations of a one-frame stop-and-wait window.
  link.fields[0] = option('协议', 'GBN', 'SR', '停止等待');
  link.fields[1] = ['批次帧数（GBN / SR 窗口）', 6, 1, 10];
  link.fields[2] = ['故障位置（批内从 0 起）', 2, 0, 9];
  install(
    'window',
    '比较停止等待、后退 N 帧和选择重传，跟踪序号回绕、乱序、确认丢失与发送基准。',
    [
      option('首次故障', '数据帧丢失', '确认帧丢失', '无丢失'),
      ['序号位数', 4, 1, 8],
      ['首帧序号', 0, 0, 255],
    ],
    'n 位序号空间大小为 2ⁿ。GBN 的接收窗口为 1，发送窗口至多 2ⁿ−1，ACK k 表示下一帧期待 k。SR 等大收发窗口各至多 2ⁿ⁻¹，ACK k 只确认帧 k。停止等待只允许一帧在途。表内故障位置按批次编号，链路序号按模循环。',
    'GBN 的中间 ACK 丢失可能被后续累计确认覆盖。SR 确认丢失时，重复到达的旧帧要再次确认且不重复交付。这里固定发送一批，假设其余确认在超时前抵达，不启用提前重传。',
    [
      [
        '同一缺口 · GBN',
        ['GBN', 6, 2],
        '发送 0 至 5，帧 2 丢失，重传几帧？',
        '3、4、5 均被丢弃，连续收到的前缀停在 1。超时重传 2 至 5，重传 4 帧，共发 10 帧。',
      ],
      [
        '同一缺口 · SR',
        ['SR', 6, 2],
        'SR 能把重传缩减到多少？',
        '接收方缓存 3、4、5，分别确认。仅重传 2，填上缺口后一次交付 2 至 5。总计发送 7 帧。',
      ],
      [
        '中间 ACK 丢失',
        ['GBN', 6, 2, '确认帧丢失'],
        '帧 2 到达而 ACK 3 丢失，是否重发？',
        '后续帧 3 触发 ACK 4，累计覆盖 0 至 3。只需原 6 帧，不重传。',
      ],
      [
        '末尾 ACK 丢失',
        ['GBN', 6, 5, '确认帧丢失'],
        '最后的 ACK 6 丢失会如何？',
        '后面没有新确认，超时后发送端重发 5。接收方丢弃重复帧并补发 ACK 6，共发送 7 帧。',
      ],
      [
        '回绕与缓存',
        ['SR', 4, 1, '数据帧丢失', 3, 6],
        '3 位序号从 6 开始，第二帧丢失，0 与 1 如何处理？',
        '序号依次为 6、7、0、1。0 和 1 是窗口内新帧，暂存后单独确认。补发 7 后按序交付，共发 5 帧。',
      ],
      [
        '交替位协议',
        ['停止等待', 4, 1, '确认帧丢失', 1, 0],
        '第二帧的确认丢失，会不会产生重复数据？',
        '超时再次发送序号 1，接收方已期待 0，因此只补发确认。共发送 5 帧，交付 4 帧。',
      ],
    ],
    (step, protocol, n, lost, error, bits, start) => {
      const sr = protocol === 'SR',
        sw = protocol === '停止等待',
        space = 2 ** bits,
        W = sw ? 1 : n,
        max = sw ? 1 : sr ? space / 2 : space - 1;
      check(error === '无丢失' || lost < n, '故障位置必须位于批次内。');
      check(start < space, '首帧序号应小于 ' + space + '。');
      check(
        W <= max,
        protocol + ' 在 ' + bits + ' 位序号下窗口最多为 ' + max + '，请减小批次帧数或增加位数。',
      );
      const seq = (i) => (start + i) % space,
        rcv = range(n).fill(false),
        acked = range(n).fill(false);
      let next = 0,
        base = 0,
        retries = 0,
        total = 0;
      function send(i, retry) {
        total++;
        if (retry) retries++;
        const failure = i === lost && !retry ? error : '无丢失',
          old = next,
          priorBase = base;
        let msg,
          ack = '未产生 ACK';
        if (failure === '数据帧丢失') msg = '数据在途中丢失，接收方仍期待 ' + seq(next) + '。';
        else {
          if (rcv[i]) msg = '重复帧，不再交付，重新发送确认。';
          else if (!sr && i !== next) msg = '接收窗口为 1，失序帧被丢弃。';
          else {
            rcv[i] = true;
            while (rcv[next]) next++;
            msg =
              next === old
                ? '接收方缓存乱序帧，等待 ' + seq(next) + '。'
                : '连续交付 ' + (next - old) + ' 帧，下一帧期待 ' + seq(next) + '。';
          }
          const number = seq(sr ? i : next);
          if (failure === '确认帧丢失') ack = 'ACK ' + number + ' 丢失，发送方尚未获知。';
          else {
            if (sr) acked[i] = true;
            else acked.fill(true, 0, next);
            while (acked[base]) base++;
            ack = 'ACK ' + number + (sr ? ' 单独确认该帧。' : ' 累计确认连续前缀。');
          }
        }
        const rows = range(n).map((j) => [
          j,
          seq(j),
          j < next ? '已交付' : rcv[j] ? '缓存' : '—',
          acked[j] ? '已确认' : j <= i || retry ? '待确认' : '未发',
        ]);
        step(
          (retry ? '超时重传 ' : '发送帧 ') + seq(i),
          msg + ' ' + ack,
          {
            ...table(['批内编号', '序号', '接收端', '发送端'], rows, [i]),
            metric: '已发 ' + total + ' · 重传 ' + retries,
            base,
            next,
            retries,
            total,
          },
          '发送基准从 ' +
            seq(priorBase) +
            ' 移到 ' +
            seq(base) +
            '。接收端已按序交付 ' +
            next +
            ' / ' +
            n +
            ' 帧。',
          '模 ' +
            space +
            ' 编号，实际发送窗口 ' +
            W +
            '，本协议上限 ' +
            max +
            '。' +
            (base === n ? '全部确认，按帧计的有效比例 ' + fmt((100 * n) / total) + '%。' : ''),
        );
      }
      for (let i = 0; i < n; i++) {
        send(i, false);
        if (sw && !acked[i]) send(i, true);
      }
      if (!sw) for (let i = base; i < n; i++) if (!sr || !acked[i]) send(i, true);
    },
  );

  function parseIP(text) {
    const parts = text.split('.');
    check(
      parts.length === 4 && parts.every((x) => /^\d{1,3}$/.test(x) && +x < 256),
      'IPv4 地址需为四段 0 至 255 的十进制数。',
    );
    return parts.reduce((v, x) => 256 * v + Number(x), 0);
  }
  const ipv4 = (x) => [24, 16, 8, 0].map((k) => Math.floor(x / 2 ** k) % 256).join('.');
  const block = (x, n) => Math.floor(x / 2 ** (32 - n)) * 2 ** (32 - n);

  install(
    'cidr',
    '按位求网络号，按主机数规划 VLSM 子网，或按最长前缀选路。',
    [
      option('任务', '地址范围', 'VLSM 分配', '最长前缀', '路由聚合'),
      ['各子网主机数（VLSM）', '24 12 6'],
      ['路由项（地址/长度，空格分隔）', '0.0.0.0/0 192.168.0.0/16 192.168.42.128/25'],
    ],
    '前缀 p 对应 2^(32−p) 个地址，主机位清零得网络号、置一得地址上界。VLSM 先按主机数降序，为普通广播子网找最小 h 使 2ʰ−2 ≥ 主机数，再按 2ʰ 对齐。查路由时只比较可以匹配目的地址的前缀，优先选最长者。聚合时找所有网络最低地址与最高地址的最长公共前缀。',
    '传统主机数减 2 的口径不适用于点到点 /31 和单地址 /32。VLSM 的主机数含网关占用，本例不额外预留。最长前缀模式仅使用目的 IPv4 和路由项，表内每项均有自己的掩码。聚合时要确认新前缀有没有额外包含原来未覆盖的地址。',
    [
      [
        '掩码边界',
        ['192.168.42.137', 26],
        '所在子网的首末可用主机地址是什么？',
        '块长 64。网络号尾段 128，广播尾段 191，普通主机地址从 192.168.42.129 到 192.168.42.190，共 62 个。',
      ],
      [
        '点对点 /31',
        ['10.1.2.9', 31],
        '这条点到点链路能容纳几个端点？',
        '10.1.2.8 与 10.1.2.9 均可作端点，共 2 个，无传统网络地址和广播地址的保留。',
      ],
      [
        'VLSM 由大到小',
        ['10.0.0.0', 24, 'VLSM 分配', '12 100 40'],
        '100、40、12 台主机如何共用一个 /24？',
        '依次分配 10.0.0.0/25、10.0.0.128/26、10.0.0.192/28，容量各为 126、62、14 台。尾段 208 到 255 剩 48 个地址。',
      ],
      [
        '空间不足',
        ['192.168.1.0', 26, 'VLSM 分配', '32 16'],
        '主机数合计 48 小于 62，为何仍可能无法分配？',
        '32 台至少需要 /26，全部 64 个地址已被占用。16 台还需 /27，因此父块不足。',
      ],
      [
        '无损聚合',
        ['10.0.0.0', 24, '路由聚合', '24 12 6', '10.0.2.0/24 10.0.3.0/24'],
        '两块相邻 /24 能否合并？',
        '第三个字节 2 与 3 的高 7 位相同，公共前缀长 23，聚合结果 10.0.2.0/23。两块共 512 个地址，无额外覆盖。',
      ],
      [
        '相邻却不对齐',
        ['10.0.0.0', 24, '路由聚合', '24 12 6', '10.0.1.0/24 10.0.2.0/24'],
        '1 和 2 也是相邻的两个第三字节，为什么不能直接合并成 /23？',
        '1 与 2 的高 6 位相同，最小覆盖前缀为 10.0.0.0/22。原路由仅覆盖 512 个地址，聚合多引入 512 个地址。',
      ],
      [
        '最长前缀',
        ['192.168.42.137', 26, '最长前缀'],
        '三条路由都匹配，采用哪一条？',
        '目的地址同时匹配 /0、/16、/25，最长为 192.168.42.128/25，选第 3 项。',
      ],
    ],
    (step, t, n, mode, demand, routes) => {
      const addr = parseIP(t),
        base = block(addr, n),
        top = base + 2 ** (32 - n) - 1;
      if (mode === '地址范围') {
        const names = ['IP 地址', '子网掩码', '网络地址', '地址上界'];
        const values = [addr, 2 ** 32 - 2 ** (32 - n), base, top];
        const notes = [
          '网络前缀为前 ' + n + ' 位，主机部分有 ' + (32 - n) + ' 位。',
          '前缀位全为 1，主机位全为 0。',
          '将 IP 与掩码按位 AND，保留前缀。',
          n < 31
            ? '主机部分全置 1，传统可用主机数 ' + (top - base - 1) + '。'
            : n === 31
              ? '点对点 /31 可使用两个端点。'
              : '/32 只标识一个地址。',
        ];
        const binary = (x) =>
          ipv4(x)
            .split('.')
            .map((octet) => Number(octet).toString(2).padStart(8, '0'));
        const bitRows = values.map((v, j) => group(names[j], binary(v), [Math.min(3, Math.floor(n / 8))]));
        for (let i = 0; i < names.length; i++) {
          step(
            names[i],
            ipv4(values[i]) + '。' + notes[i],
            { type: 'cells', rows: bitRows.slice(0, i + 1) },
            '前缀 /' +
              n +
              ' 覆盖 ' +
              (top - base + 1) +
              ' 个地址。' +
              (n < 31
                ? '按普通子网口径，可分配 ' + ipv4(base + 1) + ' 至 ' + ipv4(top - 1) + '。'
                : n === 31
                  ? '点到点链路允许使用两个端点。'
                  : '主机路由仅含该地址。'),
          );
        }
        return;
      }
      const rows = [];
      if (mode === 'VLSM 分配') {
        const needs = core
          .numbers(demand, '主机数', 1, 4294967294, 12)
          .map((hosts, j) => ({ hosts, j }))
          .sort((a, b) => b.hosts - a.hosts);
        let left = base;
        for (const { hosts, j } of needs) {
          const h = Math.ceil(Math.log2(hosts + 2)),
            size = 2 ** h,
            start = Math.ceil(left / size) * size,
            end = start + size - 1;
          const ok = end <= top;
          rows.push(['子网 ' + (j + 1), hosts, '/' + (32 - h), ok ? ipv4(start) : '放不下', size - 2]);
          step(
            '子网 ' + (j + 1) + ' · ' + hosts + ' 台',
            '2^' +
              h +
              ' − 2 = ' +
              (size - 2) +
              '，所需块长 ' +
              size +
              '。' +
              (ok
                ? '剩余 ' + (top - end) + ' 个地址。'
                : '父块剩余 ' + (top - left + 1) + ' 个地址，无法容纳。'),
            {
              ...table(['原编号', '需求', '前缀', '网络地址', '主机容量'], [...rows]),
              allocated: ok,
              remaining: ok ? top - end : top - left,
            },
            '父块 ' +
              ipv4(base) +
              '/' +
              n +
              '。' +
              (ok
                ? '主机从 ' + ipv4(start + 1) + ' 到 ' + ipv4(end - 1) + '，广播地址 ' + ipv4(end) + '。'
                : '请扩大父块或减少需求。'),
          );
          if (!ok) break;
          left = end + 1;
        }
      } else {
        const list = routes.split(/[\s,，]+/);
        check(list.length <= 16, '最多输入 16 条路由。');
        let best = -1,
          prefix = -1;
        const intervals = [];
        list.forEach((item, i) => {
          const parts = item.split('/'),
            p = +parts[1],
            net = parseIP(parts[0]);
          check(
            parts.length === 2 && /^\d{1,2}$/.test(parts[1]) && p <= 32 && block(net, p) === net,
            '路由项需用已对齐的网络地址和前缀长度，例如 10.0.0.0/8。',
          );
          if (mode === '路由聚合') {
            intervals.push([net, net + 2 ** (32 - p) - 1]);
            intervals.sort((a, b) => a[0] - b[0]);
            const low = intervals[0][0];
            let covered = 0,
              high = -1;
            for (const [a, b] of intervals) {
              covered += Math.max(0, b - Math.max(high + 1, a) + 1);
              high = Math.max(high, b);
            }
            const common = Math.clz32(low ^ high),
              aggregate = ipv4(block(low, common)) + '/' + common;
            const gap = 2 ** (32 - common) - covered;
            rows.push([item, aggregate, covered, gap]);
            step(
              '纳入第 ' + (i + 1) + ' 条路由',
              '从 ' +
                ipv4(low) +
                ' 到 ' +
                ipv4(high) +
                ' 的最高 ' +
                common +
                ' 位相同，最小覆盖前缀为 ' +
                aggregate +
                '。',
              { ...table(['加入路由', '聚合前缀', '已覆盖', '额外地址'], [...rows]), aggregate, gap },
              '去掉重复覆盖后共有 ' +
                covered +
                ' 个地址，聚合范围有 ' +
                2 ** (32 - common) +
                ' 个地址。' +
                (gap
                  ? '额外包含 ' + gap + ' 个地址，不能无条件替换原表项。'
                  : '覆盖范围一致，仍需确认下一跳和策略相同。'),
            );
            return;
          }
          const dest = block(addr, p),
            match = dest === net;
          if (match && p > prefix) {
            prefix = p;
            best = i;
          }
          rows.push([i + 1, item, ipv4(dest), match ? '是' : '否']);
          step(
            '检查路由 ' + (i + 1),
            t + ' 按 /' + p + ' 取前缀得到 ' + ipv4(dest) + '，' + (match ? '匹配。' : '不匹配。'),
            {
              ...table(['序号', '路由项', '目的地址取前缀', '匹配'], [...rows], best >= 0 ? [best] : []),
              best,
            },
            best >= 0
              ? '目前最长匹配为第 ' + (best + 1) + ' 项 ' + list[best] + '。相同长度取先出现者。'
              : '尚无匹配。若最终也没有匹配或默认路由，无法转发。',
          );
        });
      }
    },
  );

  const ip = labs.find((l) => l.id === 'ip');
  ip.fields[0] = ['输入长度（字节）', 4000, 1, 65535];
  install(
    'ip',
    '区分总长与载荷，穿过两条不同 MTU 的链路，并从原报文起点计算偏移。',
    [option('输入口径', '仅载荷', '含首部总长'), ['第二跳 MTU（0 表示单跳）', 0, 0, 65535]],
    '先检查载荷加首部是否超过 MTU。必须分片时，非末片载荷至多为 ⌊(MTU−H)/8⌋×8。每片偏移 = 输入偏移 + 本输入片中已经拆走的载荷 / 8。第二跳分别处理每个父片，所有偏移仍从最初的数据报起算。',
    'MF=1 的输入片本身并非原报文末片，最后一个子片也必须保留 MF=1。DF=1 且超长时无法分片。假定各片的首部等长，忽略选项复制差异；路由器不会因下一跳 MTU 变大而重组。',
    [
      [
        '首跳分片',
        [],
        '载荷为 4000 B，MTU 为 1500 B，片偏移分别是什么？',
        '每片首部为 20 B，前两片载荷 1480 B，最后一片 1040 B。各片偏移为 0、1480 / 8 = 185、2960 / 8 = 370。',
      ],
      [
        '载荷与总长',
        [4000, 1500, 20, 0, '0', '0', '含首部总长'],
        '总长 4000 B 与载荷 4000 B 的末片有何区别？',
        '总长 4000 B 意味着载荷为 3980 B。切去两片 1480 B，末片载荷 1020 B，总长 1040 B。若输入 4000 B 载荷，末片总长为 1060 B。',
      ],
      [
        '非整除 MTU',
        [2000, 1001, 20, 0, '0', '0'],
        'MTU 减去首部还有 981 B，非末片可否装满？',
        '非末片载荷只能取 976 B，偏移依次是 0、122、244。末片余 48 B，首部 20 B，总长 68 B。',
      ],
      [
        '两跳分片',
        [4000, 1500, 20, 0, '0', '0', '仅载荷', 620],
        '第二跳能否直接将 4000 B 均匀重分？',
        '第一跳载荷分别是 1480、1480、1040 B。第二跳每个父片独立划分，得到 3 + 3 + 2 = 8 片，末片偏移为 (2960 + 600) / 8 = 445。',
      ],
      [
        '继承 MF',
        [1480, 620, 20, 185, '1', '0'],
        '输入片的偏移为 185，最后一个子片是否置 MF=0？',
        '子片偏移 185、260、335。输入 MF=1 表示原报文还有后续片，因此三个子片均为 1。',
      ],
      [
        '第二跳禁止分片',
        [1400, 1500, 20, 0, '0', '1', '仅载荷', 1200],
        '首跳通过，下一跳会如何？',
        '总长 1420 B 能通过 1500 B 的链路，但超过第二跳 1200 B。DF=1，路由器丢弃该报文，通常返回需要分片的 ICMP 消息。',
      ],
    ],
    (step, length, mtu, h, base, mf, df, mode, mtu2) => {
      const payload = mode === '仅载荷' ? length : length - h;
      check(!mtu2 || mtu2 >= 68, '第二跳 MTU 请填 0 或至少 68。');
      let parents = [{ size: payload, offset: base, mf: mf === '1' }];
      for (const [hop, limit] of (mtu2 ? [mtu, mtu2] : [mtu]).entries()) {
        const packets = [];
        for (const [index, parent] of parents.entries()) {
          const result = core.fragment(parent.size, limit, h, parent.offset, parent.mf, df === '1');
          if (result.blocked) {
            step(
              '第 ' + (hop + 1) + ' 跳 · 禁止分片',
              '总长 ' +
                (parent.size + h) +
                ' B > MTU ' +
                limit +
                ' B。DF=1，丢弃并通常返回 ICMP 需要分片消息。',
              {
                ...table(
                  ['载荷', '首部', '总长', 'MTU', 'DF'],
                  [[parent.size, h, parent.size + h, limit, 1]],
                ),
                blocked: true,
              },
              '若端点能够调整发送大小，应将本跳单包载荷缩短到 ' + (limit - h) + ' B 以内。',
            );
            return;
          }
          for (const p of result.rows)
            packets.push({ ...p, parent: index, base: parent.offset, stride: result.stride });
        }
        // Bound the number of animation frames without dropping any fragments.
        const batches = Math.min(32, packets.length);
        const rows = packets.map((p, i) => [i + 1, p.start + '–' + p.end, p.size, p.length, p.offset, +p.mf]);
        for (let k = 1; k <= batches; k++) {
          const n = Math.ceil((packets.length * k) / batches),
            p = packets[n - 1],
            owner = parents[p.parent];
          step(
            '第 ' + (hop + 1) + ' 跳 · ' + n + ' / ' + packets.length + ' 片',
            '第 ' +
              n +
              ' 片的偏移 = ' +
              p.base +
              ' + ' +
              (p.start - 8 * p.base) +
              ' / 8 = ' +
              p.offset +
              '。总长 ' +
              p.size +
              ' + ' +
              h +
              ' = ' +
              p.length +
              ' B。',
            {
              ...table(['片', '原字节范围', '载荷', '总长', '偏移', 'MF'], rows.slice(0, n)),
              fraction: (p.end + 1 - 8 * base) / payload,
              metric: 'MTU ' + limit,
              hop: hop + 1,
            },
            '原始输入载荷 ' +
              payload +
              ' B。当前父片 ' +
              (p.parent + 1) +
              ' 的载荷为 ' +
              owner.size +
              ' B。' +
              (owner.size + h <= limit
                ? '总长没有超过本跳 MTU，整体通过。'
                : '非末片上限 ⌊(' + limit + '−' + h + ')/8⌋ × 8 = ' + p.stride + ' B。'),
            p.end + 1 < 8 * owner.offset + owner.size
              ? '此父片尚未分完，MF 置 1。'
              : '这是该父片最后一个子片，继承 MF = ' + Number(owner.mf) + '。',
            n === packets.length
              ? '本跳输出共 ' +
                  n +
                  ' 片，首部共 ' +
                  h * n +
                  ' B，链路承载的 IP 总字节数 ' +
                  (payload + h * n) +
                  '。'
              : '已拆分 ' + (p.end + 1 - 8 * base) + ' B。',
          );
        }
        parents = packets;
      }
    },
  );

  const tcp = labs.find((l) => l.id === 'tcp');
  for (let i = 0; i < 2; i++) tcp.fields[i] = [tcp.fields[i][0], tcp.fields[i][1], 0, 4294967295];
  install(
    'tcp',
    '按字节推导双方 SEQ 和 ACK，比较失序、重传、半关闭和序号回绕。',
    [
      ['单段上限 MSS（字节）', 1200, 1, 65535],
      option('事件', '正常收发', '首个数据段丢失', '最后数据确认丢失', '握手确认丢失', '挥手最后确认丢失'),
      ['半关闭后服务端发送总字节', 0, 0, 65535],
    ],
    '初始序号 ISN 进入 SYN，数据从 ISN+1 开始。数据段覆盖 [SEQ, SEQ+长度−1]，ACK 等于按序收到的最后一个字节加 1。SYN 和 FIN 各占一个序号，纯 ACK 不占。所有序号按 2³² 回绕。',
    '示意假设客户端发送窗口足够，服务端缓存失序数据，每段立即确认，至多模拟 16 个客户端数据段。重传沿用原序号，失序段不能越过缺口推进累计 ACK。半关闭时服务端可继续发数据。图中保留最近 9 次传输，可回退查看先前报文。',
    [
      [
        '三次握手与四次挥手',
        [],
        '客户端从 ISN 100 开始，发送 120 B 后主动关闭，最后确认报文的序号和确认号是多少？',
        '客户端用 1 个 SYN、120 B 数据和 1 个 FIN，故序号是 100 + 1 + 120 + 1 = 222。服务端只消耗 SYN 和 FIN，确认号是 700 + 2 = 702。',
      ],
      [
        '按 MSS 分段',
        [100, 700, 2500, 1000],
        '第三段发多少字节？服务器的累计 ACK 是多少？',
        '三段依次携带 1000、1000、500 B，起始序号 101、1101、2101。累计 ACK 为 2601。客户端 FIN 另占 1，最终 seq 为 2602。',
      ],
      [
        '触发快重传',
        [100, 700, 4000, 1000, '首个数据段丢失'],
        '后三段到达时发送什么确认？',
        '缺口始终从 101 开始，连续返回三个 ACK 101。按本例第三个重复确认触发快重传，缺口填上后 ACK 直接前进到 4101。',
      ],
      [
        '超时与重复数据',
        [100, 700, 120, 1200, '最后数据确认丢失'],
        '服务器已经收完，为什么还能看到重传？',
        'ACK 221 丢失，客户端不知道 120 B 已收到。超时重发 seq 101，服务端不重复交付，仍回复 ACK 221。',
      ],
      [
        '半关闭',
        [100, 700, 120, 1200, '正常收发', 60],
        '客户端先发 FIN，服务端再发 60 B，最后 ACK 是多少？',
        '客户端下一序号 222。服务端从 701 发 60 B 后以 seq 761 发 FIN，最后确认号 762。',
      ],
      [
        '序号回绕',
        [4294967290, 700, 10, 1200],
        '数据跨过 32 位边界，如何计算 ACK？',
        'SYN 后为 4294967291，加 10 再模 4294967296 得 5。FIN 再占一位，客户端最终序号为 6。',
      ],
      [
        'TIME_WAIT',
        [100, 700, 120, 1200, '挥手最后确认丢失'],
        '为什么主动关闭方必须继续等待？',
        '最后 ACK 702 丢失，服务端重发 seq 701 的 FIN。等待中的客户端可再次确认并重新计时 2MSL。',
      ],
    ],
    (step, x, y, n, mss, event, serverBytes) => {
      const parts = Math.ceil(n / mss);
      check(
        parts <= 16 && Math.ceil(serverBytes / mss) <= 16,
        '每个方向最多模拟 16 段，请调大 MSS 或减少字节数。',
      );
      const mod = (z) => z % 4294967296;
      const a = mod(x + 1),
        b = mod(y + 1),
        c = mod(a + n),
        fin = mod(c + 1),
        messages = [];
      function send(reverse, op, s, k, note, extra = '', lost = false) {
        const msg = op + '   seq=' + s + (k === null ? '' : '   ack=' + k);
        messages.push([reverse, msg, lost]);
        step(
          (lost ? '丢失 · ' : '') + op,
          note,
          {
            type: 'messages',
            left: '客户端',
            right: '服务端',
            messages: messages.slice(-9),
            metric: '第 ' + messages.length + ' 次传输',
            lost,
            sequence: s,
            ack: k,
          },
          (reverse ? '服务端 → 客户端' : '客户端 → 服务端') + '，' + msg + (lost ? '，未送达。' : '。'),
          extra || '序号和确认号分别属于相反方向的字节流。',
        );
      }
      send(
        false,
        'SYN',
        x,
        null,
        '客户端主动打开连接，进入 SYN_SENT。',
        'SYN 占 1 位，客户端下一序号为 ' + a + '。',
      );
      send(
        true,
        'SYN + ACK',
        y,
        a,
        '服务端确认客户端 SYN，进入 SYN_RCVD。',
        '服务端自身的 SYN 也占 1 位，下一序号为 ' + b + '。',
      );
      const hs = event === '握手确认丢失';
      send(
        false,
        'ACK',
        a,
        b,
        hs
          ? '假定此时暂不发送数据，第三次握手丢失，服务端尚未建立连接。'
          : '双方进入 ESTABLISHED，纯 ACK 不占序号。',
        '客户端下一报文仍从 ' + a + ' 开始。',
        hs,
      );
      if (hs) {
        send(true, 'SYN + ACK', y, a, '服务端超时重发 SYN，沿用原序号，不再多占一个序号。');
        send(
          false,
          'ACK',
          a,
          b,
          '客户端再次确认，服务端进入 ESTABLISHED。',
          '若超时前已有携带正确 ACK 的数据段抵达，也可完成握手。',
        );
      }
      const gap = event === '首个数据段丢失';
      let repeated = 0,
        repair = false;
      for (let j = 0; j < parts; j++) {
        const seq = mod(a + j * mss),
          size = Math.min(n - j * mss, mss),
          loss = gap && j === 0;
        send(
          false,
          'DATA × ' + size,
          seq,
          b,
          '第 ' +
            (j + 1) +
            ' 段覆盖序号 ' +
            seq +
            ' 至 ' +
            mod(seq + size - 1) +
            '。' +
            (loss ? '本次丢失。' : ''),
          '该段长度 ' + size + ' B，MSS 为 ' + mss + ' B。',
          loss,
        );
        if (loss) continue;
        const missing = gap && !repair,
          ack = missing ? a : mod(seq + size);
        const lost = event === '最后数据确认丢失' && j === parts - 1;
        if (missing) repeated++;
        send(
          true,
          'ACK',
          b,
          ack,
          missing
            ? '失序段先缓存，重复 ACK ' + ack + '（第 ' + repeated + ' 次）。'
            : '按序收到，下一期望字节为 ' + ack + '。' + (lost ? '确认在返回途中丢失。' : ''),
          '客户端本轮已发送 ' + (j * mss + size) + ' B 原始数据。',
          lost,
        );
        if (missing && repeated === 3) {
          send(
            false,
            '重传 × ' + mss,
            a,
            b,
            '三个重复 ACK 指向同一缺口，立即快重传第 1 段。',
            '假定第三个重复 ACK 到达后，先补洞再发后续数据。',
          );
          send(true, 'ACK', b, mod(seq + size), '缺口已填，累计确认跨过已缓存的 ' + repeated + ' 段。');
          repair = true;
        }
        if (lost) {
          send(false, '重传 × ' + size, seq, b, '最后确认丢失，等待重传定时器到期后重发同一段。');
          send(true, 'ACK', b, c, '接收端识别重复数据，不再次交付，重发 ACK ' + c + '。');
        }
      }
      if (gap && !repair) {
        send(
          false,
          '重传 × ' + Math.min(n, mss),
          a,
          b,
          '只有 ' + repeated + ' 个重复确认，未达到快重传门槛。超时后补发第 1 段。',
        );
        send(true, 'ACK', b, c, '接收方填上缺口，连续收到全部 ' + n + ' B，回复 ACK ' + c + '。');
      }
      send(false, 'FIN + ACK', c, b, '客户端停止发送数据，进入 FIN_WAIT_1。FIN 占一个序号。');
      send(true, 'ACK', b, fin, '客户端进入 FIN_WAIT_2，服务端进入 CLOSE_WAIT，仍能向客户端发送数据。');
      for (let offset = 0; offset < serverBytes; offset += mss) {
        const size = Math.min(mss, serverBytes - offset);
        send(true, 'DATA × ' + size, mod(b + offset), fin, '服务端在半关闭期间继续发送 ' + size + ' B。');
        send(false, 'ACK', fin, mod(b + offset + size), '客户端确认服务端数据，自己的序号保持 ' + fin + '。');
      }
      const end = mod(b + serverBytes),
        finish = mod(end + 1),
        last = event === '挥手最后确认丢失';
      send(true, 'FIN + ACK', end, fin, '服务端结束发送，进入 LAST_ACK。');
      send(
        false,
        'ACK',
        fin,
        finish,
        last ? '客户端进入 TIME_WAIT，但最后确认丢失。' : '服务端收到确认后关闭，客户端等待 2MSL。',
        '最终确认号 = 服务端 ISN + SYN + 数据长度 + FIN，按 2³² 回绕。',
        last,
      );
      if (last) {
        send(true, 'FIN + ACK', end, fin, '服务端超时，重传同一个 FIN。');
        send(false, 'ACK', fin, finish, '客户端在 TIME_WAIT 中补发最后确认，并重新开始 2MSL 计时。');
      }
    },
  );

  install(
    'congestion',
    '逐轮比较 Reno 与 Tahoe，计算发送上限、有效在途量、快重传和超时后的阈值。',
    [
      option('算法', 'Reno', 'Tahoe'),
      ['接收窗口 rwnd（MSS）', 128, 0, 1024],
      ['初始 cwnd（MSS）', 1, 1, 64],
      option('后续事件', '只有一次', '三轮后再次超时', '不丢包'),
    ],
    '每轮先看可在途量 min(cwnd, rwnd)。假设发送方有足够数据且上一轮已被确认。未受接收窗口限制时，慢开始每 RTT 近似翻倍，达到阈值后改为每 RTT 加 1。出现损失时，本例把新阈值设为 max(⌊在途量 / 2⌋, 2) MSS。',
    '本例按整数轮次教学，cwnd 等于阈值时采用拥塞避免，跨阈值截到阈值，窗口未用满时保守地保持不变。首次丢失该轮第一段，其后三段能到达才产生 3 个重复确认。Reno 重传时暂增到阈值 + 3，收到覆盖丢失段的新 ACK 后回落。Tahoe 和超时均回到 1。零窗口时只讨论数据发送，忽略窗口探测。',
    [
      [
        'Reno 快恢复',
        [16, 9, '三次重复 ACK', 'Reno'],
        '第 9 轮开始时窗口是多少，重传时如何变化？',
        '第 5 轮达到 16，第 9 轮为 20。新阈值 10，收到第 3 个重复确认时临时为 13，新 ACK 到达后为 10。',
      ],
      [
        'Tahoe 对照',
        [16, 9, '三次重复 ACK', 'Tahoe'],
        '相同的重复确认换成 Tahoe 怎么处理？',
        '第 9 轮在途 20 段，新阈值仍是 10，但快重传后下一轮从 1 重新慢开始。',
      ],
      [
        '超时后再超时',
        [16, 9, '超时', 'Reno', 128, 1, '三轮后再次超时'],
        '两次超时都使用上次的阈值减半吗？',
        '首次超时时在途 20，阈值设为 10。第 10 至 12 轮依次为 1、2、4，再次超时时按当前在途 4 取半，阈值为 2。',
      ],
      [
        '小接收窗口',
        [16, 6, '三次重复 ACK', 'Reno', 3],
        '接收窗口为 3 时一定能触发快重传吗？',
        '第 3 轮 cwnd 为 4，但在途量至多 3。第一段丢失后只有两段可触发重复 ACK，本例只能等超时。新阈值取下限 2。',
      ],
      [
        '零窗口',
        [8, 4, '超时', 'Reno', 0],
        '接收端通告 0 时会持续减小拥塞窗口吗？',
        '可发送量为 0，未发数据就没有此次丢包。此模型保持原 cwnd，等待接收端重新开放窗口。',
      ],
    ],
    (step, s, loss, feedback, algorithm, rwnd, initial, plan) => {
      const bars = [];
      let w = initial;
      for (let round = 1; round <= loss + 5; round++) {
        const old = s,
          flight = Math.min(w, rwnd),
          requested =
            plan === '不丢包'
              ? ''
              : round === loss
                ? feedback
                : plan === '三轮后再次超时' && round === loss + 3
                  ? '超时'
                  : '';
        const event = flight === 0 ? '' : requested === '三次重复 ACK' && flight < 4 ? '超时' : requested;
        let next,
          why,
          phase,
          temporary = null;
        if (event) {
          s = Math.max(2, Math.floor(flight / 2));
          const reno = algorithm === 'Reno' && event === '三次重复 ACK';
          phase = reno ? '快重传与快恢复' : event === '超时' ? '重传超时' : '快重传';
          next = reno ? s : 1;
          if (reno) temporary = s + 3;
          why =
            (event !== requested ? '未凑够 3 个重复确认，按超时处理。' : '') +
            '新阈值 max(⌊' +
            flight +
            '/2⌋, 2) = ' +
            s +
            '。' +
            (reno
              ? '临时窗口为 ' + temporary + '，收到新 ACK 后回到 ' + next + '。'
              : '将窗口置为 1，重新慢开始。');
        } else if (w > rwnd) {
          next = w;
          phase = rwnd ? '接收窗口限制' : '零窗口';
          why = rwnd ? '发送窗口未用满，本例不增长 cwnd。' : '发送暂停，无数据丢失事件。';
        } else if (w < s) {
          next = Math.min(w * 2, s);
          phase = '慢开始';
          why = '本轮小于阈值，下一轮取 min(2 × ' + w + ', ' + s + ') = ' + next + '。';
        } else {
          next = w + 1;
          phase = '拥塞避免';
          why = '窗口达到阈值，按每个 RTT 加 1 MSS 计算。';
        }
        bars.push(w);
        step(
          '第 ' + round + ' 轮 · ' + phase,
          'cwnd ' + w + '，在途 ' + flight + '，下一轮 cwnd ' + next + ' MSS。' + why,
          {
            type: 'bars',
            values: [...bars],
            hot: [round - 1],
            mark: [],
            metric: '阈值 ' + s + ' MSS',
            round,
            flight,
            event,
            next,
            threshold: s,
            temporary,
          },
          '轮初 ssthresh = ' +
            old +
            '，rwnd = ' +
            rwnd +
            '。在途量按 min(' +
            w +
            ', ' +
            rwnd +
            ') 取值。柱高表示轮初 cwnd，横轴下标从 0 起。',
          '以整轮为单位，快恢复阶段的临时膨胀不占额外一轮。',
        );
        w = next;
      }
    },
  );

  const dns = labs.find((l) => l.id === 'dns');
  dns.fields[1] = option('本地解析器缓存', '未命中', '命中', '仅缓存顶级域委派', '仅缓存权威委派');
  install(
    'dns',
    '区分答案缓存与委派缓存，比较 TTL、别名、否定回答以及网页加载所需的往返次数。',
    [
      option('回答类型', 'A 地址', 'AAAA 地址', 'CNAME 跨域名', 'NXDOMAIN'),
      ['TTL（秒）', 300, 0, 86400],
      ['已有缓存年龄（秒）', 60, 0, 86400],
      ['每次往返 RTT（ms）', 20, 1, 2000],
      option('后续操作', '只查 DNS', 'HTTP 短连接', 'HTTP 持续串行', 'HTTP 持续流水'),
    ],
    '先检查递归解析器保存的记录和剩余 TTL。未命中时，解析器依次向根、顶级域和权威服务器做迭代查询，委派只告诉下一站。一次客户机到本地解析器的往返另算。DNS 完成后可继续估算一个 HTML 和 3 个同源小资源的 HTTP 时延。',
    '所有地址都是离线示意。假定每次往返等长，解析器已知根地址，委派带有可用地址。CNAME 指向不同顶级域且目标完全冷启动，命中时假定整条链都有效。否定回答用给定的有效负缓存 TTL。HTTP 忽略 TLS、发送时间、处理和关闭开销，不使用并行连接。',
    [
      [
        '完全冷启动',
        ['www.example.com', '未命中'],
        '本地递归请求与上游迭代查询一共要几个往返？',
        '客户端到本地 1 次，上游依次 3 次，共 4 RTT。每次 20 ms，总计 80 ms。',
      ],
      [
        '缓存过期',
        ['www.example.com', '命中', 'A 地址', 60, 60],
        '记录已经缓存 60 秒，TTL 也是 60 秒，能直接返回吗？',
        '剩余 TTL 为 0，该记录过期。假定没有其它委派信息，回到完整的 4 次往返，共 80 ms。',
      ],
      [
        '只剩权威委派',
        ['www.example.com', '仅缓存权威委派'],
        '能跳过哪些查询？',
        '可以直接询问权威服务器，仍要取得最终 A 记录。客户与本地 1 次，权威 1 次，共 40 ms。',
      ],
      [
        '跨域别名',
        ['www.example.com', '未命中', 'CNAME 跨域名'],
        '别名目标不在原域中，若没有额外回答要多久？',
        '原域 3 次，目标域再查 3 次，加上本地递归 1 次，共 7 RTT，即 140 ms。',
      ],
      [
        '否定回答',
        ['missing.example.com', '命中', 'NXDOMAIN', 90, 20],
        '缓存能否回答不存在的名字？',
        '在有效否定缓存下，剩余 70 秒，解析器只用 1 RTT 回答 NXDOMAIN，不再发起 HTTP 请求。',
      ],
      [
        '持续流水 HTTP',
        ['www.example.com', '未命中', 'A 地址', 300, 60, 20, 'HTTP 持续流水'],
        '网页还有 3 个同源小资源，总时延是多少？',
        'DNS 4 RTT，建立一次 TCP 1 RTT，取 HTML 1 RTT，3 个请求流水发送再用 1 RTT。合计 7 RTT 即 140 ms。短连接逐个取要 12 RTT。',
      ],
    ],
    (step, domain, cache, answer, ttl, age, rtt, http) => {
      const labels = domain.toLowerCase().split('.');
      check(
        labels.length >= 3 &&
          labels.length <= 5 &&
          labels.every((v) => /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/.test(v)) &&
          /^[a-z]{2,16}$/.test(labels.at(-1)),
        '请用 3 至 5 段英文域名，末段为 2 至 16 个字母。',
      );
      const valid = cache !== '未命中' && age < ttl,
        hit = valid && cache === '命中',
        stages = [];
      const skip = valid ? (cache === '仅缓存权威委派' ? 2 : cache === '仅缓存顶级域委派' ? 1 : 0) : 0;
      const alias = answer === 'CNAME 跨域名',
        negative = answer === 'NXDOMAIN';
      const result = negative ? 'NXDOMAIN' : answer === 'AAAA 地址' ? '2001:db8::8' : '192.0.2.8';
      const target = labels.at(-1) === 'net' ? 'cdn.example.org' : 'cdn.example.net';
      const add = (title, note, turns) => stages.push({ title, note, turns });
      add(
        '检查本地缓存',
        valid
          ? '剩余 TTL = ' + (ttl - age) + ' 秒。' + (hit ? '直接复用完整回答。' : '可复用部分委派信息。')
          : cache === '未命中'
            ? '没有可用记录，从根开始。'
            : '缓存年龄达到 TTL，条目失效。',
        0,
      );
      function lookup(name, level, first) {
        const parts = name.split('.'),
          zone = parts.slice(-2).join('.');
        if (level === 0) add('根服务器', '获取 .' + parts.at(-1) + ' 的顶级域服务器地址。', 1);
        if (level <= 1) add('顶级域服务器', '获得 ' + zone + ' 的权威服务器委派。', 1);
        add(
          '权威服务器',
          first && alias
            ? '取得 CNAME，目标是 ' + target + '，需继续查询。'
            : name + ' 返回 ' + result + '。',
          1,
        );
      }
      if (!hit) {
        lookup(domain, skip, true);
        if (alias) lookup(target, 0, false);
      }
      add(
        '递归请求往返',
        '把 ' +
          result +
          ' 返回给客户。客户到本地的往返合计一次，在此结算。' +
          (negative ? '该名字不存在，不建立网页连接。' : ''),
        1,
      );
      if (!negative && http !== '只查 DNS') {
        add('建立 TCP', '先建立一条连接，握手消耗 1 RTT 后可以发送请求。', 1);
        add('获取 HTML', '收到 HTML 才知道有 3 个同源小资源。', 1);
        if (http === 'HTTP 持续流水')
          add('流水请求', '沿用连接，一次连续发出 3 个请求，响应传输时长忽略。', 1);
        else
          for (let i = 1; i <= 3; i++)
            add(
              '资源 ' + i,
              http === 'HTTP 短连接'
                ? '另建连接 1 RTT，再请求资源 1 RTT。'
                : '沿用原 TCP 连接，逐个请求，各需 1 RTT。',
              http === 'HTTP 短连接' ? 2 : 1,
            );
      }
      let turns = 0;
      const rows = [];
      stages.forEach(({ title, note, turns: cost }, k) => {
        turns += cost;
        rows.push([k + 1, title, cost, turns, turns * rtt]);
        step(
          title,
          note,
          {
            ...table(['步', '操作', '增加 RTT', '累计 RTT', '累计 ms'], [...rows]),
            metric: turns * rtt + ' ms',
            turns,
            duration: turns * rtt,
            result,
          },
          '累计 ' + turns + ' × ' + rtt + ' = ' + turns * rtt + ' ms。仅为离线时延模型，未发出真实请求。',
        );
      });
    },
  );
}
if (typeof module !== 'undefined') module.exports = extendNet;
