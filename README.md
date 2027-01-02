<h1 align="center"><a href="https://oxwwxo.github.io/cs408-lab/"><img src="docs/readme/cover.png" width="100%" alt="CS408 Lab · 考研计算机可视化实验室"></a></h1>

<p align="center">
  <strong>分支猜错一次，为什么同一段程序从 6 拍变成了 8 拍？</strong><br>
  数据结构 · 计算机组成原理 · 操作系统 · 计算机网络<br>
  24 章　｜　33 个交互实验　｜　154 个可运行案例　｜　十年真题 470 道
</p>

<p align="center">
  <a href="https://github.com/OXWWXO/cs408-lab/actions/workflows/test.yml"><img src="https://github.com/OXWWXO/cs408-lab/actions/workflows/test.yml/badge.svg" alt="CS408 core checks"></a>
  <a href="https://github.com/OXWWXO/cs408-lab/actions/workflows/deploy-pages.yml"><img src="https://github.com/OXWWXO/cs408-lab/actions/workflows/deploy-pages.yml/badge.svg" alt="Deploy GitHub Pages"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT License"></a>
</p>

<p align="center">
  <a href="https://oxwwxo.github.io/cs408-lab/"><strong>在线打开 CS408 Lab ↗</strong></a>　·　
  <a href="https://github.com/OXWWXO/cs408-lab/raw/refs/heads/main/CS408Lab.html"><strong>下载单文件离线版</strong></a>　·　
  <a href="#实验画廊">实验画廊</a>　·　<a href="https://oxwwxo.github.io/cs408-lab/#exams">历年真题</a>
</p>

<p align="center">
  <sub>配套实验室：<a href="https://github.com/OXWWXO/math-lab">Math Lab（考研数学）</a> · <a href="https://github.com/OXWWXO/NetLab">PacketPath（计网实验）</a> · <a href="https://github.com/OXWWXO/cs408-rag">CS408 RAG（真题助教）</a> · <a href="https://oxwwxo.github.io/">全部项目 ↗</a></sub>
</p>

[![分支误判第 3 拍，BEQ 在 EX 判定跳转，ADDI 和 SW 被标红清空](docs/readme/branch.png)](https://oxwwxo.github.io/cs408-lab/#pipeline/6/3)

实验标题下方可直接进入关联真题。点击「标记这一步」会暂停演示，将当前实验的运行参数和步骤保存在本机浏览器。再次打开任一实验，点击「继续」即可回到标记位置。每次标记替换上一次记录，复习本导出不包含这条便签。

**[打开实验书签 ↗](https://oxwwxo.github.io/cs408-lab/)**　·　[浏览全部作品](https://oxwwxo.github.io/)

<details>
<summary>查看 CS408 Lab 实际界面</summary>

[![CS408 Lab 实机截图](docs/interface.webp)](https://oxwwxo.github.io/cs408-lab/)

</details>

## 从真题跳进一次逐步推演

![CS408 Lab 的 15 秒操作演示](docs/demo.gif)

答题后打开「复习本」，可按到期、错题或收藏筛选，查看每节答对次数。答错立即重练，到期后答对按 1、3、7、14、30 天安排下一轮。导出 JSON 可迁移复习本和完成进度，同一条复习记录保留更新时间较晚的一份。数据仅保存在浏览器。

按章节加载真题解析，首次全文搜索会读取全部章节。按入口直接引用的未压缩脚本统计，由 647 KiB 降至 397 KiB，不计动态章节与后台预缓存。首次联网需等缓存安装完成。每个站点仅清理自己的旧版本。修改题库后执行 `node build-offline.mjs` 生成目录、章节和单文件版。浏览器回归测试位于 `tests/browser.py`。

### 实现与演进

![真题索引 → 章节题解 → 实验推演 → 随堂自测 → 复习本](docs/architecture.svg)

[更新日志](CHANGELOG.md) · [版本发布](https://github.com/OXWWXO/cs408-lab/releases) · [全部作品](https://oxwwxo.github.io/)

**Roadmap**　扩展到真题答题记录，支持按科目复习。

## 从第 3 拍找回多出来的两拍

点开 [五级指令流水线 · 分支误判](https://oxwwxo.github.io/cs408-lab/#pipeline/6/3)，先别按播放。看表格里两个红色的 ×，再看右侧这四条指令。

```asm
     BEQ  R4,R6,hit
     ADDI R7,R0,99
     SW   R4,0(R2)
hit: ADD  R3,R4,R6
```

1. **第 1～2 拍**　预测器选择「静态不跳」。取完 `BEQ`，处理器沿顺序路径取出 `ADDI`。
2. **第 3 拍**　`BEQ` 在 EX 末比较出 `R4 = R6 = 3`，应跳到地址 12。此时 `ADDI` 已在 ID，`SW` 刚进入 IF。两条都被清空，R7 不会写成 99，内存也不会被改写。
3. **第 4～8 拍**　从目标地址重新取出 `ADD`，依次经过 IF、ID、EX、MEM、WB，最终写入 `R3 = 6`。两条有效指令加上流水线填充与排空的 4 拍，再加 2 拍误判代价，得到 **2 + 4 + 2 = 8 拍**。
4. **做一次对照**　把「分支预测」切换到「静态跳转」，点「更新演示」。目标指令提前到第 2 拍取出，最后一拍变成 **第 6 拍**。

| 接下来试什么 | 在图里找什么 |
| --- | --- |
| [LW 紧邻使用 · 第 4 拍](https://oxwwxo.github.io/cs408-lab/#pipeline/1/4) | 即使有完整旁路，LW 到 MEM 末才拿到数据。后一条指令为什么要等到第 5 拍才能进入 EX？ |
| [LW 后分支 · 第 4 拍](https://oxwwxo.github.io/cs408-lab/#pipeline/9/4) | 在「进阶参数」中切换 ID 与 EX 判定。分支判得早，比较需要的寄存器值也能提前拿到吗？ |
| [循环与 2 位预测 · 第 13 拍](https://oxwwxo.github.io/cs408-lab/#pipeline/8/13) | 循环退出时，计数器从 3 退到 2。若再次遇到同一条分支，它还会预测跳转吗？ |
| [J 跳转](https://oxwwxo.github.io/cs408-lab/#pipeline/10/3) · [JAL 与 JR](https://oxwwxo.github.io/cs408-lab/#pipeline/11/3) | 比较顺序取指与目标已知两种设置，再跟踪调用保存的返回地址怎样被 JR 使用。 |

## 实验画廊

点图直接回到截图中的步骤。用 **← / →** 前后对照，点「详解」查看这一步的计算依据。

| [建大顶堆 · 为什么选 7？](https://oxwwxo.github.io/cs408-lab/#heap/1/5) | [Dijkstra · 绕路反而更短？](https://oxwwxo.github.io/cs408-lab/#graph/1/4) |
| --- | --- |
| [![大顶堆中下标 2 和 6 交换，树和数组同步高亮](docs/readme/heap.png)](https://oxwwxo.github.io/cs408-lab/#heap/1/5) | [![从 A 出发依次确定 C、B、D 的最短距离，D 的距离为 8](docs/readme/dijkstra.png)](https://oxwwxo.github.io/cs408-lab/#graph/1/4) |
| 退一步看下标 2。父值 3 的两个孩子是 6 和 7。若只和 6 交换，新的父结点仍小于 7，所以要先选较大的孩子。 | A 直达 B 的代价是 4，经 C 只需 2 + 1 = 3。再从 B 到 D 加 5，得到 **8**。把 AB 的权值改成 1，看看访问顺序如何变化。 |
| **[银行家算法 · 安全序列唯一吗？](https://oxwwxo.github.io/cs408-lab/#bank/1/3)** | **[TCP · 为什么 ACK 一直是 101？](https://oxwwxo.github.io/cs408-lab/#tcp/3/10)** |
| [![P1 和 P3 完成后，P0、P2、P4 三个进程均可选择](docs/readme/banker.png)](https://oxwwxo.github.io/cs408-lab/#bank/1/3) | [![TCP 首段丢失，接收方连续返回三个重复 ACK 101](docs/readme/tcp.png)](https://oxwwxo.github.io/cs408-lab/#tcp/3/10) |
| P1、P3 完成后，**Work = [7, 4, 3]**。逐项对照 Need，P0、P2、P4 都能继续。任选一个进程，观察它释放资源后还能怎样排。 | 从序号 101 开始的报文段丢了。后续三段虽然到达，接收方仍在等第 101 个序号对应的字节。再走一步，观察发送方快重传。 |

## 页框多一个，缺页反而多一次？

同一条访问序列 `1 2 3 4 1 2 5 1 2 3 4 5`，从空页框开始，两边都用 FIFO。先遮住最后一列，猜猜最后一次读页 5 能不能命中。

| [3 个页框 · 9 次缺页](https://oxwwxo.github.io/cs408-lab/#page/1/12) | [4 个页框 · 10 次缺页](https://oxwwxo.github.io/cs408-lab/#page/2/12) |
| --- | --- |
| [![三页框 FIFO 在最后一次访问页 5 时命中](docs/readme/fifo-3.png)](https://oxwwxo.github.io/cs408-lab/#page/1/12) | [![四页框 FIFO 在最后一次访问页 5 时缺页](docs/readme/fifo-4.png)](https://oxwwxo.github.io/cs408-lab/#page/2/12) |

<details>
<summary><strong>展开复盘 · 从第 7 次访问开始，页 5 去了哪里？</strong></summary>

- **3 个页框**　前 6 次都缺页。第 7 次调入 5 后，队列从旧到新为 `1、2、5`。接着读 1、2 都命中，读 3、4 依次淘汰 1、2，最后的 5 还在。合计 6 + 1 + 2 = **9 次**。
- **4 个页框**　前 6 次只有前 4 次缺页。FIFO 命中不调整队列，第 7 次调入 5 后，队列为 `2、3、4、5`。接着读 1、2、3、4，依次淘汰 2、3、4、5。最后还得把 5 调回来，合计 4 + 1 + 4 + 1 = **10 次**。

这就是 Belady 异常。保持访问序列不变，把两边的算法都换成 LRU，再比较一次。

</details>

## 十年真题

[打开 2017–2026 年真题库](https://oxwwxo.github.io/cs408-lab/#exams)　·　[只看可直接推演的 48 题](https://oxwwxo.github.io/cs408-lab/#exams/0/all/runs)

**470 道题**均有题意重述、年份题号、所属章节和至少三步解析。其中 **406 道**关联了同考点实验，包含 **48 道**可以直接用真题数据推演的题目。其余关联题可以练习同类方法，实验默认值可能与原题不同。

### 试做 2025 年第 26 题 · LRU 的第一步怎么算？

题目已经把 0、1、2 三页装入内存。打开 [这道真题](https://oxwwxo.github.io/cs408-lab/#exam/2025/26)，展开「图解演示」，拖动进度条。前 4 次访问全部命中，但**最近使用次序**已经变了。

[![2025 年第 26 题图解，13 次访问中有 6 次缺页，末尾三次均命中](docs/readme/lru-2025-q26.png)](https://oxwwxo.github.io/cs408-lab/#exam/2025/26)

1. 访问 `0、1、2、0` 后，从最久未用到最近使用的顺序是 `1、2、0`。下一次读 5，最先淘汰的是 **1**。
2. 继续读 `5、1、4`，分别换出 1、2、0。接着读 `3、0、2`，分别换出 5、1、4。两段各缺页 3 次。
3. 最后的 `3、2、0` 都在内存中。全程缺页 **6 次**，缺页率为 **6/13 ≈ 46.2%**。点「代入真题参数」进入实验，修改条件后再比较。

还可以试试 [2018 年第 26 题 · 银行家安全序列](https://oxwwxo.github.io/cs408-lab/#exam/2018/26)、[2024 年第 44 题 · SLLI 与 LW](https://oxwwxo.github.io/cs408-lab/#exam/2024/44) 和 [2026 年第 47 题 · TCP 序号](https://oxwwxo.github.io/cs408-lab/#exam/2026/47)。

## 四科复习地图

[知识地图](https://oxwwxo.github.io/cs408-lab/#map) 收录 100 条复习笔记和 24 道原创单选题。按章节复习时，可从笔记进入相关实验，再从实验下方找对应真题。

| 科目 | 实验 / 案例 | 真题 | 选一个考点开始 |
| --- | ---: | ---: | --- |
| 数据结构 | 11 / 44 | 130 | [循环队列](https://oxwwxo.github.io/cs408-lab/#queue) · [哈夫曼树](https://oxwwxo.github.io/cs408-lab/#huffman) · [关键路径](https://oxwwxo.github.io/cs408-lab/#graph/5/1) · [KMP](https://oxwwxo.github.io/cs408-lab/#kmp) · [九种排序](https://oxwwxo.github.io/cs408-lab/#sort) |
| 计算机组成原理 | 7 / 34 | 130 | [CPI](https://oxwwxo.github.io/cs408-lab/#cpu) · [IEEE 754](https://oxwwxo.github.io/cs408-lab/#float) · [Cache 映射](https://oxwwxo.github.io/cs408-lab/#cache) · [寻址与端序](https://oxwwxo.github.io/cs408-lab/#address) · [总线](https://oxwwxo.github.io/cs408-lab/#bus) |
| 操作系统 | 7 / 31 | 120 | [进程调度](https://oxwwxo.github.io/cs408-lab/#schedule) · [生产者与消费者](https://oxwwxo.github.io/cs408-lab/#buffer) · [索引文件](https://oxwwxo.github.io/cs408-lab/#inode) · [磁盘调度](https://oxwwxo.github.io/cs408-lab/#disk) |
| 计算机网络 | 8 / 45 | 90 | [滑动窗口](https://oxwwxo.github.io/cs408-lab/#window) · [IPv4 两跳分片](https://oxwwxo.github.io/cs408-lab/#ip/4/6) · [拥塞控制](https://oxwwxo.github.io/cs408-lab/#congestion) · [DNS 与 HTTP](https://oxwwxo.github.io/cs408-lab/#dns) |

## 在线与离线

- **在线使用**　[打开网页版](https://oxwwxo.github.io/cs408-lab/)。按 Ctrl + K 或 ⌘ + K 搜索实验、题型或知识点。选中「典型题型」即可代入参数，修改后点「更新演示」。改动输入后，原例题的固定答案会隐藏。
- **控制播放**　焦点在页面空白处时，空格播放或暂停，左右键单步前进或后退。可拖动进度条、点选推演步骤或放大图形。按 Esc 退出放大，长表格可以横向滑动。
- **分享某一步**　例如 `#pipeline/6/3` 表示流水线第 6 个案例、第 3 步。两个序号从 1 开始，链接定位预设案例和步骤。书签、主题和自测记录保存在当前浏览器。
- **离线学习**　[下载 CS408Lab.html](https://github.com/OXWWXO/cs408-lab/raw/refs/heads/main/CS408Lab.html)，双击打开即可使用实验、笔记和真题解析。无需安装依赖，核对外部题源时需要联网。

<details>
<summary><strong>考纲范围、题源与答案口径</strong></summary>

章节编排参考公开的 [2027 年 408 考纲整理版](https://zhenti.beokayy.club/outline) 和[四科范围对照](https://eze-root.github.io/408/resources/syllabus-review-2027/)。实验面向典型条件与容易混淆的变式，部分细目仅在笔记中说明。复习时以当年正式大纲和题目给定条件为准。

题库支持按年份、科目、实验或章节筛选，例如 [2026 年计算机网络](https://oxwwxo.github.io/cs408-lab/#exams/2026/net)。完整图表、选项和原始措辞可通过[题源](https://www.csgraduates.com/study_methods/408quiz/)核对。

题源材料偶尔会出现答案栏与文字解析口径不一致的情况。2026 年网络第 37 题就是一个例子，页面同时说明严格精确路由聚合得到 5 条、题源答案栏按此口径为 C，以及允许更具体重叠路由时文字解析写成 4 条的差异，复习时应以题目条件和采用的口径为准。

</details>

<details>
<summary><strong>流水线、操作系统和网络的模型约定</strong></summary>

- 流水线采用 MIPS 风格教学子集。可编辑 ADD、SUB、AND、OR、XOR、SLT、ADDI、SLLI、LW、SW、BEQ、BNE、BLT、BGE、J、JAL、JR、NOP。支持标签、循环、寄存器与内存初值。地址按字节计，字对齐，32 位整数回绕，R0 恒为零。最多 24 条静态指令、48 条动态有效指令。
- 采用顺序单发射五级模型，无延迟槽，寄存器先写后读。可选 EX 或 ID 判定、三档旁路、统一或分离端口、直接跳转取址方式与五种方向预测策略。1 位预测初始不跳，2 位初始 01。每个分支地址独立记忆。错误路径展示顺序预取，不在错误路径中再次推测跳转。具体硬件的旁路路径可能不同，可对照[马里兰大学流水线教学材料](https://www.cs.umd.edu/~meesh/cmsc411/mips-pipe/proj-fall11/mips-doc.pdf)。
- CPU 调度按单处理机、每进程一段运行时间建模，省略切换开销。磁盘范围为 0 至 199。生产消费实验区分非阻塞尝试、阻塞唤醒和错误加锁。
- IPv4 可指定输入为总长或载荷，假定各片首部长相同。网络协议均按教学事件离线推演，不抓包或发出网络请求。

</details>

<details>
<summary><strong>源码运行、构建与验证</strong></summary>

下载仓库并解压，直接打开 `index.html`。也可以在项目目录运行 `py -3 -m http.server 8000 --bind 127.0.0.1`，再打开[本地实验室](http://127.0.0.1:8000/)。修改源码后运行 `node build-offline.mjs` 重建单文件离线版。

在 Node.js 22 或更新版本中运行 `node --test`。启动本地服务后访问[浏览器回归页](http://127.0.0.1:8000/tests/smoke.html)，覆盖 1280 和 390 像素宽度下所有实验和例题，以及播放、手动选择、预测对比、收藏、搜索和自测。在地址末尾加上 `#bundle` 可用同一套用例检查单文件版。测试 iframe 使用临时状态，不覆盖学习记录。

- `labs.js` 定义实验目录和基础参数，`guide.js` 组织章节、笔记和自测。
- `ds.js`、`architecture.js`、`os.js`、`net.js` 提供四科的教学案例和计算模型。
- `pipeline.js` 解析汇编、调度指令、跟踪预测器和数据依赖。`core.js` 提供基础计算与校验。
- `visual.js`、`ui.js`、`style.css` 负责图形、交互和自适应布局。

</details>

---

也在准备考研数学？去 [Math Lab](https://github.com/OXWWXO/math-lab) 拖动向量观察行列式变号，或用 1,000 个样本验证贝叶斯公式。
