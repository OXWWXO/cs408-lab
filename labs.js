'use strict';
// Base inputs shared by the subject modules. Pipeline parameters live with its interpreter.
const experiments = (() => {
  const pipe = typeof module === 'undefined' ? Pipeline : require('./pipeline');
  const lab = (id, chapter, name, fields) => ({ id, chapter, name, fields });
  const list = [
    lab('growth', 0, '算法增长速度', [
      ['输入规模 n', 16, 2, 64],
      ['对照算法', '平方循环', ['平方循环', '逐项遍历', '反复折半']],
    ]),
    lab('insert', 1, '线性表插入与删除', [
      ['原表', '12 24 36 48 60'],
      ['插入下标（从 0 起）', 2, 0, 14],
      ['新元素', 30, 0, 99],
    ]),
    lab('queue', 2, '栈与队列', [
      ['操作序列（−1 表示取出）', '3 5 7 -1 9 -1 -1 4'],
      ['结构', '队列', ['队列', '栈']],
    ]),
    lab('heap', 3, '建堆与堆顶删除', [['输入序列', '38 16 47 12 65 29 54 83 41 73 20 36 92 68 57']]),
    lab('tree', 3, '二叉树遍历', [
      ['层序数组', '8 4 12 2 6 10 14 1 3'],
      ['遍历方式', '中序', ['先序', '中序', '后序', '层序']],
    ]),
    lab('huffman', 3, '哈夫曼合并', [['叶子权值', '5 9 12 13 16 45']]),
    lab('graph', 4, '图算法与关键路径', [
      ['算法', 'Dijkstra', ['Dijkstra', 'BFS', 'DFS', 'Prim']],
      ['起点', 'A', ['A', 'B', 'C', 'D', 'E', 'F']],
      ['边权 AB AC BC BD CE DE DF EF', '4 2 1 5 8 2 6 3'],
    ]),
    lab('binary', 5, '折半查找', [
      ['升序数组', '3 7 12 18 25 39 46 52 68 77 89'],
      ['目标值', 52, -999, 999],
    ]),
    lab('hash', 5, '散列与冲突处理', [
      ['关键字（互异）', '21 32 43 14 26 17'],
      ['表长', 11, 2, 16],
    ]),
    lab('kmp', 5, 'KMP 模式匹配', [
      ['主串', 'ABABABCABAB'],
      ['模式串', 'ABABC'],
    ]),
    lab('sort', 6, '排序算法对比', [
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
    ]),
    lab('cpu', 7, 'CPU 执行时间', [
      ['指令数（百万条）', 150, 1, 9999],
      ['平均 CPI', 4, 1, 99],
      ['主频（MHz）', 3000, 1, 99999],
    ]),
    lab('add', 8, '补码加法', [
      ['操作数 A', 87, -128, 127],
      ['操作数 B', 56, -128, 127],
    ]),
    lab('float', 8, 'IEEE 754 单精度', [['十进制数', '-13.625']]),
    lab('cache', 9, 'Cache 映射', [
      ['字节地址', '0 16 64 8 32 72 24 128 12'],
      ['映射方式', '直接映射', ['直接映射', '两路组相联', '全相联']],
    ]),
    lab('address', 10, '有效地址计算', [
      ['寻址方式', '相对寻址', ['直接寻址', '相对寻址', '基址寻址', '变址寻址']],
      ['地址字段 / 位移', 48, -999, 65535],
      ['下一条 PC 或寄存器值', 1024, 0, 65535],
    ]),
    lab('pipeline', 11, '五级指令流水线', pipe.fields),
    lab('bus', 12, '总线突发传输', [
      ['总线位宽', '64', ['8', '16', '32', '64', '128']],
      ['数据拍数', 6, 1, 12],
      ['时钟频率（MHz）', 100, 1, 9999],
    ]),
    lab('syscall', 13, '系统调用路径', [['读取场景', '需等待设备', ['需等待设备', '缓存命中']]]),
    lab('schedule', 14, 'CPU 调度', [
      ['到达时刻', '0 1 2 3'],
      ['服务时长', '7 4 1 3'],
      ['调度策略', 'RR', ['FCFS', 'SJF', 'RR', 'HRRN']],
      ['时间片（RR）', 2, 1, 20],
    ]),
    lab('bank', 14, '银行家安全性', [
      ['可用资源 Available', '3 3 2'],
      ['分配 Allocation', '0 1 0\n2 0 0\n3 0 2\n2 1 1\n0 0 2', 'matrix'],
      ['最大需求 Max', '7 5 3\n3 2 2\n9 0 2\n2 2 2\n4 3 3', 'matrix'],
      ['优先序列（进程编号）', '自动'],
    ]),
    lab('buffer', 14, '生产者与消费者', [
      ['操作序列（P 生产，C 消费）', 'PPPCPCCCCP'],
      ['缓冲容量', 3, 1, 9],
    ]),
    lab('page', 15, '页面置换', [
      ['页面访问序列', '7 0 1 2 0 3 0 4 2 3 0 3 2'],
      ['页框数', 3, 1, 8],
      ['置换策略', 'LRU', ['FIFO', 'LRU', 'OPT', 'Clock']],
    ]),
    lab('inode', 16, '索引文件寻址', [
      ['逻辑块号（零基）', 1040, 0, 9999999],
      ['直接指针数', 12, 1, 32],
      ['块大小（KiB）', 4, 1, 16],
    ]),
    lab('disk', 17, '磁盘调度', [
      ['请求磁道（0–199）', '98 183 37 122 14 124 65 67'],
      ['初始磁道', 53, 0, 199],
      ['策略（先递增）', 'LOOK', ['FCFS', 'SSTF', 'SCAN', 'LOOK', 'C-SCAN']],
    ]),
    lab('delay', 18, '分组交换时延', [
      ['分组长度（字节）', 1500, 1, 65535],
      ['链路速率（Mbps）', 10, 1, 9999],
      ['每跳距离（km）', 100, 1, 5000],
      ['链路数', 3, 1, 6],
    ]),
    lab('channel', 19, '信道容量', [
      ['带宽（Hz）', 3000, 1, 1000000],
      ['码元种类', '16', ['2', '4', '8', '16', '32', '64', '256']],
      ['信噪比（dB）', 20, -30, 90],
    ]),
    lab('window', 20, '滑动窗口重传', [
      ['协议', 'GBN', ['GBN', 'SR']],
      ['窗口大小', 6, 2, 10],
      ['丢失帧编号（从 0 起）', 2, 0, 9],
    ]),
    lab('cidr', 21, 'CIDR 子网划分', [
      ['IPv4 地址', '192.168.42.137'],
      ['前缀长度', 26, 0, 32],
    ]),
    lab('ip', 21, 'IPv4 分片', [
      ['输入载荷（字节）', 4000, 1, 65535],
      ['MTU', 1500, 68, 65535],
      ['首部长度', 20, 20, 60],
      ['原片偏移', 0, 0, 8191],
      ['MF', '0', ['0', '1']],
      ['DF', '0', ['0', '1']],
    ]),
    lab('tcp', 22, 'TCP 连接与重传', [
      ['客户端初始序号', 100, 0, 99999],
      ['服务端初始序号', 700, 0, 99999],
      ['客户端发送字节数', 120, 1, 65535],
    ]),
    lab('congestion', 22, 'TCP 拥塞窗口', [
      ['初始阈值（MSS）', 16, 2, 64],
      ['丢包轮次', 9, 2, 16],
      ['反馈', '三次重复 ACK', ['三次重复 ACK', '超时']],
    ]),
    lab('dns', 23, 'DNS 解析与缓存', [
      ['示例域名', 'www.example.com'],
      ['本地解析器缓存', '未命中', ['未命中', '命中']],
    ]),
  ];
  const pipeline = list.find((l) => l.id === 'pipeline');
  pipeline.summary = '编辑指令和初值，逐拍跟踪数据旁路、分支预测与错误路径清空。';
  pipeline.run = (input = []) => {
    const params = pipe.fields.map(([label, def, options], i) => {
      const v = String(input[i] ?? def).trim();
      if (!v || v.length > 500 || (Array.isArray(options) && !options.includes(v)))
        throw Error('请检查' + label + '。');
      return v;
    });
    const frames = [];
    pipe.simulate((title, note, view) => frames.push({ title, note, ...view }), ...params);
    return frames;
  };
  (typeof module === 'undefined' ? extendArchitecture : require('./architecture'))(list);
  (typeof module === 'undefined' ? extendDS : require('./ds'))(list);
  (typeof module === 'undefined' ? extendOS : require('./os'))(list);
  (typeof module === 'undefined' ? extendNet : require('./net'))(list);
  return list;
})();
if (typeof module !== 'undefined') module.exports = experiments;
