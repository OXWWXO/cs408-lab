'use strict';
(() => {
  const $ = (id) => document.getElementById(id),
    $$ = (s) => [...document.querySelectorAll(s)],
    esc = Visual.esc;
  const paths = {
    box: 'M12 2 3 7v10l9 5 9-5V7L12 2ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
    map: 'M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3ZM9 2v17m6-14v17',
    bookmark: 'M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-5Z',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    moon: 'M20.6 14.3A9 9 0 0 1 9.7 3.4a9 9 0 1 0 10.9 10.9Z',
    sun: 'M16 12a4 4 0 1 0-8 0 4 4 0 0 0 8 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
    left: 'M15 5l-7 7 7 7',
    right: 'M9 5l7 7-7 7',
    down: 'M5 9l7 7 7-7',
    menu: 'M3 5h18M3 12h18M3 19h18',
    s0: 'M9 2h6v6H9zM2 16h6v6H2zM16 16h6v6h-6zM12 8v4M5 16v-4h14v4',
    s1: 'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m-6 14v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3',
    s2: 'M2 4h20v13H2zM12 17v4m-5 0h10M6 9l2 2-2 2m5 0h4',
    s3: 'M22 12a10 10 0 1 0-20 0 10 10 0 0 0 20 0ZM2 12h20M12 2q-9 10 0 20 9-10 0-20Z',
    activity: 'M2 12h5l3-9 4 18 3-9h5',
    max: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
    close: 'M5 5l14 14M5 19 19 5',
    sliders:
      'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm6 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z',
    reset: 'M3 4v6h6M3 10a9 9 0 1 1 2 9',
    refresh: 'M3 4v6h6M3 10a9 9 0 0 1 16-4m2 14v-6h-6m6 0a9 9 0 0 1-16 4',
    prev: 'M5 5v14M19 5 9 12l10 7Z',
    next: 'M19 5v14M5 5l10 7-10 7Z',
    play: 'M6 4l14 8-14 8Z',
    pause: 'M6 4h3v16H6zM15 4h3v16h-3z',
    route:
      'M8 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM21 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0ZM8 5h9a3.5 3.5 0 0 1 0 7H7a3.5 3.5 0 0 0 0 7h9',
    end: 'M4 12h16m-6-6 6 6-6 6',
    dice: 'M4 3h16q1 0 1 1v16q0 1-1 1H4q-1 0-1-1V4q0-1 1-1ZM8 8h.2M12 12h.2M16 16h.2',
    check: 'M4 12l5 5L20 6',
    book: 'M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15',
    pen: 'M4 16 16 4l4 4L8 20l-5 1zM14 6l4 4',
  };
  function icon(key) {
    return (
      '<svg class="icon ' +
      key +
      '" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
      paths[key] +
      '"/></svg>'
    );
  }
  $$('[data-icon]').forEach((e) => (e.innerHTML = icon(e.dataset.icon)));
  const testing = location.search === '?smoke';
  const read = (key, fallback) => {
    if (testing) return fallback;
    try {
      return JSON.parse(localStorage.getItem('cs408-' + key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  function save(key, v) {
    if (testing) return;
    try {
      localStorage.setItem('cs408-' + key, JSON.stringify(v));
    } catch {}
  }
  let dark = read('dark', false),
    stars = read('stars', []),
    completed = read('done', []),
    answers = read('answers', {});
  function theme() {
    document.documentElement.classList.toggle('dark', dark);
    $('theme').title = dark ? '切换至浅色主题' : '切换至深色主题';
    $('theme').setAttribute('aria-label', $('theme').title);
    $('theme').innerHTML = icon(dark ? 'sun' : 'moon');
  }
  theme();
  $('theme').onclick = () => {
    dark = !dark;
    theme();
    save('dark', dark);
  };
  const course = (l) => chapters[l.chapter].subject,
    find = (id) => experiments.find((l) => l.id === id),
    byChapter = (k) => experiments.filter((l) => l.chapter === k);
  let current = find('heap'),
    frames = [],
    idx = 0,
    timer = null,
    expanded = 0,
    view = 'home',
    filter = -1;
  const params = {};
  function progress() {
    $('progress').innerHTML =
      '<div>学习进度 <strong>' +
      completed.length +
      ' / ' +
      experiments.length +
      '</strong></div><div class="meter"><div style="width:' +
      (100 * completed.length) / experiments.length +
      '%"></div></div>';
  }
  function sidebar() {
    $('count').textContent = experiments.length + ' 项';
    $('courses').innerHTML = subjects
      .map((name, j) => {
        const active = expanded === j;
        return (
          '<button class="course c' +
          j +
          '" data-course="' +
          j +
          '" aria-expanded="' +
          active +
          '"><i>' +
          icon('s' + j) +
          '</i>' +
          name +
          icon(active ? 'down' : 'right') +
          '</button>' +
          (active
            ? '<div class="links">' +
              experiments
                .filter((l) => course(l) === j)
                .map(
                  (l) =>
                    '<a href="#' +
                    l.id +
                    '" class="' +
                    (view === 'home' && l === current ? 'selected' : '') +
                    '">' +
                    l.name +
                    (completed.includes(l.id) ? icon('check') : '') +
                    '</a>',
                )
                .join('') +
              '</div>'
            : '')
        );
      })
      .join('');
    $$('.course').forEach(
      (e) =>
        (e.onclick = () => {
          expanded = expanded === +e.dataset.course ? -1 : +e.dataset.course;
          sidebar();
        }),
    );
    progress();
  }
  // Match by the complete input vector so a worked answer can never be attached
  // to a customized problem by mistake.
  let examRun;
  function lessonPanel(v) {
    const banner = $('examRun');
    banner.hidden = !examRun;
    if (examRun) {
      const same = examRun.run.every((x, i) => String(x).trim() === String(v[i]).trim());
      banner.innerHTML = `<a href="${examHref(examRun)}">${examRun.year} 年第 ${examRun.number} 题 · 返回解析 →</a>
        <span>${same ? esc(EXAM_RUN_NOTES[examRun.id] || examRun.title) : '参数已修改，本次推演与真题条件不同。'}</span>
        ${same ? '' : '<button type="button" class="outline">还原真题参数</button>'}`;
      if (!same) banner.querySelector('button').onclick = () => loadValues(examRun.run);
    }
    const lesson = current.lesson;
    if (!lesson) return;
    const index = lesson.cases.findIndex(
      (c) =>
        c.values.length === v.length && c.values.every((x, j) => String(x).trim() === String(v[j]).trim()),
    );
    const active = lesson.cases[index];
    $('summary').textContent = active ? active.question : current.summary;
    $('scenarios').innerHTML =
      '<span>典型题型</span><div class="caseButtons">' +
      lesson.cases
        .map(
          (c, i) =>
            '<button data-case="' + i + '" aria-pressed="' + (index === i) + '">' + esc(c.name) + '</button>',
        )
        .join('') +
      '</div>';
    const signature = current.id + ':' + index;
    if ($('lesson').dataset.signature !== signature) {
      $('lesson').dataset.signature = signature;
      $('lesson').innerHTML =
        '<div class="bar"><h2>' +
        icon('book') +
        '解题方法</h2></div><div class="guideGrid"><div><h3>推导步骤</h3><p>' +
        esc(lesson.method) +
        '</p></div><div><h3>适用条件与易错点</h3><p>' +
        esc(lesson.pitfall) +
        '</p></div></div>' +
        (current.id === 'pipeline'
          ? '<details><summary>可用指令与初值格式 ' +
            icon('down') +
            '</summary><p>使用 MIPS 风格的教学指令。R0 恒为 0，R1 至 R31 是 32 位寄存器。未指定的寄存器与内存均为 0。初值用空格分隔，例如 R2=100 M[100]=9。算术按 32 位回绕，SLT、BLT、BGE 使用有符号比较。地址从 0 开始，LW、SW 需要 4 字节对齐。</p><p>算术与逻辑：ADD、SUB、AND、OR、XOR、SLT 的格式为 ADD R3,R1,R2。立即数示例 ADDI R1,R1,-1。SLLI R4,R2,2 将 R2 逻辑左移 2 位写入 R4，移位量为 0～31。访存示例 LW R1,0(R2) 和 SW R1,4(R2)。</p><p>分支：BEQ、BNE、BLT、BGE 后接两个寄存器与标签，例如 BNE R1,R0,loop。标签写成 loop: ADDI R1,R1,-1。支持 J label、JAL label、JR R31 与 NOP。每行一条或用分号分开，最多 24 条静态、48 条动态有效指令。</p><p>每个分支地址独立预测，1 位初态不跳，2 位初态 01，00/01 预测不跳，10/11 预测跳。分支在选定阶段末更新计数器。错误路径展示顺序预取的指令，不执行嵌套推测。停表示前端冻结，× 表示拍末清空。</p></details>'
          : '');
    }
    $('analysis').innerHTML =
      '<div class="bar"><h2>' +
      icon('pen') +
      (active ? '例题 · ' + esc(active.name) : '当前参数推演') +
      '</h2><button id="toResult">跳至末步 ' +
      icon('end') +
      '</button></div>' +
      (active
        ? '<p class="question">' +
          esc(active.question) +
          '</p><details><summary>查看本题计算与答案 ' +
          icon('down') +
          '</summary><p>' +
          esc(active.solution) +
          '</p></details>'
        : '<p class="question">点击任一步查看当前参数的计算过程，或选择上方典型题型载入带参考解答的例题。</p>') +
      '<div id="stepNotes"></div><div id="compare"></div>';
    $('toResult').onclick = () => jump(frames.length - 1);
    const p = frames[0]?.pipeline;
    if (p) {
      $('compare').innerHTML =
        '<h3>同一程序 · 不同硬件假设</h3><p>总计 ' +
        p.cycles +
        ' 拍 = ' +
        p.count +
        ' 条有效指令 + 4 拍填充和排空 + ' +
        (p.cycles - p.count - 4) +
        ' 拍净损失。CPI = ' +
        (p.cycles / p.count).toFixed(2) +
        '。数据暂停 ' +
        p.stalls +
        ' 拍，取指端口冲突 ' +
        p.structural +
        ' 拍，清空 ' +
        p.flush +
        ' 条。' +
        (p.branches ? '条件分支预测命中 ' + p.correct + '/' + p.branches + '。' : '') +
        '</p>' +
        '<div class="gridscroll"><table><thead><tr><th>旁路方式</th><th>预测策略</th><th>数据暂停</th><th>方向命中</th><th>总周期</th><th>操作</th></tr></thead><tbody>' +
        p.compare
          .map(
            (r, i) =>
              '<tr class="' +
              (r.active ? 'hot' : '') +
              '"><td>' +
              esc(r.fw) +
              '</td><td>' +
              esc(r.policy) +
              '</td><td>' +
              r.stalls +
              '</td><td>' +
              (p.branches ? r.correct + '/' + p.branches : '—') +
              '</td><td>' +
              r.cycles +
              '</td><td>' +
              (r.active ? '当前' : '<button data-alt="' + i + '">代入</button>') +
              '</td></tr>',
          )
          .join('') +
        '</tbody></table></div>' +
        (p.predictions.length
          ? '<h3>分支与跳转记录</h3><div class="gridscroll"><table><thead><tr><th>指令</th><th>判定拍</th><th>预测 PC</th><th>实际 PC</th><th>结果</th><th>预测器</th></tr></thead><tbody>' +
            p.predictions
              .map(
                (r) =>
                  '<tr><td>' +
                  r.id +
                  '</td><td><button data-jump="' +
                  (r.decision - 1) +
                  '">' +
                  r.decision +
                  '</button></td><td>' +
                  4 * r.predicted +
                  '</td><td>' +
                  4 * r.next +
                  '</td><td>' +
                  (r.missed ? '清空' : '正确') +
                  '</td><td>' +
                  (r.branch && /位/.test(v[3])
                    ? [r.before, r.after].map((x) => x.toString(2).padStart(+v[3][0], '0')).join(' → ')
                    : '—') +
                  '</td></tr>',
              )
              .join('') +
            '</tbody></table></div>'
          : '');
      $$('[data-alt]').forEach(
        (b) =>
          (b.onclick = () => {
            const row = p.compare[+b.dataset.alt],
              next = [...v];
            next[2] = row.fw;
            next[3] = row.policy;
            loadValues(next);
            $('player').scrollIntoView({ block: 'center' });
          }),
      );
      $$('[data-jump]').forEach(
        (b) =>
          (b.onclick = () => {
            jump(+b.dataset.jump);
            $('player').scrollIntoView({ block: 'center' });
          }),
      );
    }
  }
  function loadValues(next) {
    const advanced = $('fields').querySelector('.advanced');
    if (advanced)
      advanced.open = current.fields.some(
        (f, i) =>
          String(next[i] ?? f[1]) !== String(f[1]) &&
          $('fields').querySelectorAll('input,textarea,select')[i].closest('.advanced'),
      );
    const controls = $$('#fields input,#fields textarea,#fields select');
    controls.forEach((el, i) => (el.value = next[i] ?? current.fields[i][1]));
    run();
  }
  $('scenarios').onclick = (e) => {
    const button = e.target.closest('[data-case]');
    if (!button) return;
    const v = current.lesson.cases[+button.dataset.case].values;
    loadValues(v);
    $('scenarios').querySelector('[aria-pressed=true]')?.focus({ preventScroll: true });
  };
  $('canvas').onclick = (e) => {
    const cell = e.target.closest('[data-cycle]');
    if (cell) jump(+cell.dataset.cycle - 1);
  };
  // Emphasize operands and results without treating editable values as HTML.
  function readings(text) {
    return String(text)
      .split(/(0x[\da-f]+|[a-z]*\d+(?:\.\d+)*%?)/gi)
      .map((part, i) => i % 2 ? '<strong class="reading">' + esc(part) + '</strong>' : esc(part))
      .join('');
  }
  function explainFrame(s) {
    const lines = [...new Set([s.note, ...(s.detail || [])].filter(Boolean))];
    const p = s.pipeline;
    const changes = p?.changes.filter((a) => a[0] <= s.column);
    const extra = changes?.length
      ? '<p class="writes">' +
        changes
          .slice(-5)
          .map(([c, k, v]) => '<span>第 ' + c + ' 拍　' + esc(k) + ' ← ' + v + '</span>')
          .join('') +
        '</p>'
      : '';
    $('reason').innerHTML =
      '<b>' +
      esc(s.title) +
      '</b><span>' +
      readings(s.note) +
      '</span><button id="readStep">详解 ' +
      icon('down') +
      '</button>';
    $('readStep').onclick = () => {
      pause();
      focusMode(false);
      $('analysis').scrollIntoView({ block: 'start' });
    };
    if ($('stepNotes'))
      $('stepNotes').innerHTML =
        '<h3>' +
        esc(s.title) +
        ' · ' +
        (p ? '同拍事件' : '本步推导') +
        '</h3><ul>' +
        lines.map((line) => '<li>' + readings(line) + '</li>').join('') +
        '</ul>' +
        extra;
  }
  function fields() {
    const values = params[current.id] || current.fields.map((f) => f[1]);
    $('fields').innerHTML = current.fields
      .map(([label, , type, max], i) => {
        const v = esc(values[i]);
        return (
          '<label>' +
          label +
          (Array.isArray(type)
            ? '<select>' +
              type.map((x) => '<option ' + (x === v ? 'selected' : '') + '>' + x + '</option>').join('') +
              '</select>'
            : type === 'matrix' || (current.id === 'heap' && i === 0)
              ? '<textarea required maxlength="500" rows="' +
                (type === 'matrix' ? 5 : 2) +
                '">' +
                v +
                '</textarea>'
              : '<input required maxlength="500" ' +
                (typeof type === 'number'
                  ? 'type="number" min="' + type + '" max="' + max + '"'
                  : 'type="text"') +
                ' value="' +
                v +
                '">') +
          '</label>'
        );
      })
      .join('');
    const limit =
      { pipeline: 4, bank: 3, ip: 6, cache: 4, add: 5, graph: 3, syscall: 4, schedule: 4, window: 4 }[
        current.id
      ] ?? 4;
    if (current.fields.length > limit) {
      const labels = [...$('fields').children];
      const more = document.createElement('details');
      more.className = 'advanced';
      more.innerHTML =
        '<summary>进阶参数 · ' + (labels.length - limit) + ' 项 ' + icon('down') + '</summary><div></div>';
      more.lastChild.append(...labels.slice(limit));
      $('fields').append(more);
      more.open = current.fields.slice(limit).some((f, i) => String(f[1]) !== String(values[i + limit]));
    }
    const sample = {
      heap: '随机生成',
      tree: '随机生成',
      sort: '随机生成',
      binary: '随机生成',
      ip: '试试再分片',
      graph: '随机边权',
      page: '随机生成',
      cache: '随机生成',
      disk: '随机生成',
      add: '随机生成',
    };
    $('example').hidden = !sample[current.id];
    $('example').innerHTML = icon('dice') + (sample[current.id] || '');
  }
  function values() {
    return $$('#fields input,#fields textarea,#fields select').map((e) => e.value);
  }
  function run(v = values(), start = 0) {
    pause();
    try {
      const result = current.run(v);
      frames = result;
      lessonPanel(v);
      params[current.id] = v;
      idx = Math.min(start, frames.length - 1);
      $('error').textContent = '';
      draw();
    } catch (e) {
      $('error').textContent = e.message + ' 当前保留上次演示。';
    }
  }
  $('form').addEventListener(
    'invalid',
    (e) => {
      const p = e.target.closest('details');
      if (p) p.open = true;
    },
    true,
  );
  $('form').oninput = () => {
    $('error').textContent = '';
    pause();
  };
  $('form').onsubmit = (e) => {
    e.preventDefault();
    run();
  };
  $('defaults').onclick = () => {
    delete params[current.id];
    fields();
    run();
  };
  $('example').onclick = () => {
    const id = current.id,
      v = values(),
      random = (n, max = 90) => Array.from({ length: n }, () => Math.floor(Math.random() * max) + 1);
    if (id === 'ip')
      v.splice(0, v.length, 1480, 620, 20, 185, '1', '0', ...current.fields.slice(6).map((f) => f[1]));
    else if (id === 'graph') v[2] = random(8, 12).join(' ');
    else if (id === 'add') v.splice(0, 2, ...random(2, 256).map((x) => x - 129));
    else {
      const x = random(
        id === 'heap' ? 15 : id === 'page' ? 13 : 9,
        id === 'page' ? 6 : id === 'disk' ? 199 : 90,
      );
      if (id === 'binary') {
        x.sort((a, b) => a - b);
        v[1] = x[6];
      }
      v[0] = x.join(' ');
    }
    $$('#fields input,#fields textarea,#fields select').forEach((e, i) => (e.value = v[i]));
    run();
  };
  function controls() {
    $('play').innerHTML =
      icon(timer ? 'pause' : 'play') + (timer ? '暂停' : idx === frames.length - 1 ? '重播' : '播放');
    $('play').disabled = frames.length < 2;
    $('prev').disabled = idx === 0;
    $('next').disabled = $('last').disabled = idx === frames.length - 1;
    // Space the scale marks one frame apart on short traces.
    $('seek').style.setProperty('--interval', frames.length > 1 && frames.length <= 50
      ? 100 / (frames.length - 1) + '%' : '10%');
    $('seek').max = frames.length - 1;
    $('seek').value = idx;
    $('seek').style.setProperty('--pos', (100 * idx) / (frames.length - 1 || 1) + '%');
    $('step').textContent = idx + 1 + ' / ' + frames.length;
  }
  function pause() {
    clearInterval(timer);
    timer = null;
    if (frames.length) controls();
  }
  function play() {
    if (timer) return pause();
    if (frames.length <= 1) return;
    if (idx === frames.length - 1) {
      idx = 0;
      draw();
    }
    timer = setInterval(() => {
      idx++;
      if (idx === frames.length - 1) pause();
      draw(true);
    }, 1350 / +speed.value);
    controls();
  }
  const speed = $('speed');
  speed.onchange = () => {
    if (timer) {
      pause();
      play();
    }
  };
  function jump(i) {
    pause();
    idx = Math.max(0, Math.min(frames.length - 1, i));
    draw(true);
  }
  $('play').onclick = play;
  $('next').onclick = () => jump(idx + 1);
  $('prev').onclick = () => jump(idx - 1);
  $('reset').onclick = () => jump(0);
  $('last').onclick = () => jump(frames.length - 1);
  $('seek').oninput = (e) => jump(+e.target.value);
  function draw(animate = false) {
    const s = frames[idx],
      canvas = $('canvas');
    const forward = Number(canvas.dataset.index) === idx - 1;
    canvas.dataset.index = idx;
    const legend = {
      heap: ['当前结点', '对比结点', '其他结点'],
      tree: ['当前访问', '已经访问', '未访问'],
      graph: ['当前顶点', '已处理', '未处理'],
      tcp: ['客户端发送', '服务端发送'],
      page: ['当前访问', '缺页'],
      pipeline: ['当前周期', '停 · 暂停', '× · 清空'],
    };
    $('legend').innerHTML = (legend[current.id] || []).map((x) => '<span>' + x + '</span>').join('');
    $('metric').innerHTML = readings(s.metric || '');
    const oldBars = $$('.bars b').map((e) => e.getBoundingClientRect());
    const old = $$('[data-point]').map((e) => e.getBoundingClientRect());
    canvas.innerHTML = Visual.render(s);
    explainFrame(s);
    if (animate && forward && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if (s.type === 'bars') {
        const used = new Set();
        $$('.bars b').forEach((e, i) => {
          const before = frames[idx - 1]?.values;
          const j = before?.findIndex((x, k) => x === s.values[i] && !used.has(k));
          if (j >= 0 && oldBars[j]) {
            used.add(j);
            e.animate(
              [
                { transform: 'translateX(' + (oldBars[j].left - e.getBoundingClientRect().left) + 'px)' },
                { transform: 'translateX(0)' },
              ],
              { duration: 330, easing: 'ease-out' },
            );
          }
        });
      } else if (s.type === 'tree' && s.title === '交换') {
        const a = s.hot[0],
          b = s.mark[0];
        for (const [i, j] of [
          [a, b],
          [b, a],
        ]) {
          const el = canvas.querySelector('[data-point="' + i + '"]');
          if (!el || !old[j]) continue;
          const r = el.getBoundingClientRect(),
            scale = el.getScreenCTM().a;
          el.animate(
            [
              {
                transform: 'translate(' + (old[j].x - r.x) / scale + 'px,' + (old[j].y - r.y) / scale + 'px)',
              },
              { transform: 'translate(0,0)' },
            ],
            { duration: 360, easing: 'ease-out' },
          );
        }
      } else
        canvas
          .querySelectorAll('.hot,.marked,.point:last-of-type')
          .forEach((e) => e.animate([{ opacity: 0.48 }, { opacity: 1 }], { duration: 240 }));
    }
    const grid = canvas.querySelector('.gridscroll'),
      col = grid?.querySelector('th.hot');
    if (col) grid.scrollLeft = col.offsetLeft - (grid.clientWidth + grid.querySelector('th').offsetWidth) / 2;
    if (s.pipeline && grid) {
      const active = [...grid.querySelectorAll('tbody tr')].filter((tr) => tr.cells[s.column]?.textContent);
      if (active.length) grid.scrollTop = Math.max(0, active[0].offsetTop - 78);
    }
    if (grid && s.fraction) grid.scrollTop = grid.scrollHeight;
    const seg = canvas.querySelector('.segments');
    if (seg) seg.scrollLeft = seg.scrollWidth;
    $$('[data-pick]').forEach(
      (b) =>
        (b.onclick = () => {
          const v = [...params.bank];
          v[3] = [...s.seq, +b.dataset.pick].join(' ');
          run(v, idx + 1);
          fields();
        }),
    );
    const history = $('history');
    history.innerHTML = frames
      .map(
        (f, j) =>
          '<button data-j="' +
          j +
          '" class="' +
          (idx === j ? 'now' : j < idx ? 'past' : '') +
          '"><span>' +
          (j < idx ? icon('check') : j + 1) +
          '</span><div>' +
          esc(f.title) +
          (idx === j ? '<p>' + readings(f.note) + '</p>' : '') +
          '</div></button>',
      )
      .join('');
    const now = history.querySelector('.now');
    history.scrollTop = Math.max(0, now.offsetTop - 45);
    $('canvas').setAttribute('aria-label', s.title + '。' + s.note);
    $('caption').textContent = s.note;
    for (const wrap of $$('.stripscroll,.treeview')) {
      const el = wrap.querySelector('.hot');
      if (el && wrap.scrollWidth > wrap.clientWidth)
        wrap.scrollLeft +=
          el.getBoundingClientRect().left - wrap.getBoundingClientRect().left - wrap.clientWidth / 2;
    }
    if (idx === frames.length - 1 && !completed.includes(current.id)) {
      completed.push(current.id);
      save('done', completed);
      sidebar();
    }
    controls();
  }
  $('history').onclick = (e) => {
    const b = e.target.closest('[data-j]');
    if (b) jump(+b.dataset.j);
  };
  function focusMode(on) {
    document.body.classList.toggle('focus', on);
    $('focus').innerHTML = icon(on ? 'close' : 'max');
    $('focus').title = on ? '退出放大' : '放大演示';
    $('focus').setAttribute('aria-label', $('focus').title);
  }
  $('focus').onclick = () => focusMode(!document.body.classList.contains('focus'));
  function star() {
    const on = stars.includes(current.id);
    $('favorite').setAttribute('aria-pressed', on);
    $('favorite').title = on ? '取消收藏' : '收藏实验';
  }
  $('favorite').onclick = () => {
    stars = stars.includes(current.id) ? stars.filter((x) => x !== current.id) : [...stars, current.id];
    save('stars', stars);
    star();
  };
  const links = (c) =>
    '<div class="lablinks">' +
    byChapter(c.id)
      .map((l) => '<a href="#' + l.id + '">' + icon('play') + l.name + '</a>')
      .join('') +
    '</div>';
  function notes(c, open = false) {
    return c.notes
      .map((n, j) => {
        const [title, info] = n.split('｜');
        return (
          '<details ' +
          (open ||
          (c.id === current.chapter &&
            ((j === 0 && current.id !== 'heap') || (current.id === 'heap' && title === '堆')))
            ? 'open'
            : '') +
          '><summary>' +
          title +
          icon('down') +
          '</summary><p>' +
          info +
          '</p></details>'
        );
      })
      .join('');
  }
  const logQuiz = reviewBook('cs408', experiments.map(x=>({id:x.id,raw:x.id,name:x.name})),()=>current.id,['cs408-done','cs408-stars']);
  function study() {
    const c = chapters[current.chapter],
      ans = answers[c.id];
    $('study').innerHTML =
      '<section class="card"><div class="bar"><h2>' +
      icon('book') +
      '本章考点</h2><a href="#chapter-' +
      c.id +
      '">查看章节 ' +
      icon('right') +
      '</a></div>' +
      notes(c) +
      '</section>' +
      '<section class="card quiz"><div class="bar"><h2>' +
      icon('pen') +
      '随堂自测</h2><span>单选题</span></div><p>' +
      c.question +
      '</p>' +
      c.options
        .map(
          (x, i) =>
            '<button data-answer="' +
            i +
            '" class="' +
            (ans === i ? (ans === c.answer ? 'correct' : 'wrong') : '') +
            '"><b>' +
            'ABC'[i] +
            '</b>' +
            x +
            '</button>',
        )
        .join('') +
      (ans == null
        ? ''
        : '<p role="status">' +
          (ans === c.answer ? '回答正确。' + c.explain : '再试一次。可以展开左侧的本章考点。') +
          '</p>') +
      '</section>' +
      relatedExams('lab', current.id, icon('book'));
    $$('[data-answer]').forEach(
      (e) =>
        (e.onclick = () => {
          answers[c.id] = +e.dataset.answer;
          save('answers', answers);
          logQuiz(answers[c.id]===c.answer);
          study();
          $('study').querySelectorAll('button')[answers[c.id]].focus({ preventScroll: true });
        }),
    );
  }
  function resultLink(l) {
    return (
      '<a data-subject="' + course(l) + '" href="#' +
      l.id +
      '">' +
      icon('s' + course(l)) +
      '<div><strong>' +
      l.name +
      '</strong><small>' +
      subjects[course(l)] +
      ' / ' +
      chapters[l.chapter].name +
      '</small></div>' +
      icon('right') +
      '</a>'
    );
  }
  function library(selected) {
    const saved = view === 'saved',
      records = chapters.filter((c) => filter === -1 || filter === c.subject);
    $('library').innerHTML =
      '<h1>' +
      (saved ? '我的收藏' : '知识地图') +
      '</h1>' +
      (saved
        ? '<div class="card matches">' +
          (experiments
            .filter((l) => stars.includes(l.id))
            .map(resultLink)
            .join('') || '<p>点击实验标题旁的书签，即可在这里找到它。</p>') +
          '</div>'
        : '<p>4 门课程 · 24 个章节 · ' +
          chapters.reduce((n, c) => n + c.notes.length, 0) +
          ' 条复习笔记</p><div class="filters">' +
          ['全部', ...subjects]
            .map(
              (x, i) =>
                '<button data-filter="' +
                (i - 1) +
                '" class="' +
                (i - 1 === filter ? 'primary' : 'outline') +
                '">' +
                x +
                '</button>',
            )
            .join('') +
          '</div>' +
          records
            .map(
              (c) =>
                '<section class="card chapter" data-subject="' + c.subject + '" id="ch' +
                c.id +
                '"><div class="bar"><h2>' +
                icon('s' + c.subject) +
                c.name +
                '</h2><small>' +
                subjects[c.subject] +
                '</small></div>' +
                links(c) +
                notes(c, c.id === selected) +
                relatedExams('chapter', c.id, icon('book')) +
                '</section>',
            )
            .join(''));
    $$('[data-filter]').forEach(
      (e) =>
        (e.onclick = () => {
          filter = +e.dataset.filter;
          library();
        }),
    );
    if (selected != null) $('ch' + selected)?.scrollIntoView({ block: 'start' });
  }
  // One local bookmark stores the last successful simulation, not unsubmitted edits.
  function bookmark() {
    const mark = read('bookmark', null);
    const lab = find(mark?.id);
    return lab && Number.isSafeInteger(mark.step) && mark.step >= 0 &&
      Array.isArray(mark.values) && mark.values.length === lab.fields.length &&
      mark.values.every(x => typeof x === 'string' && x.length <= 500) ? mark : null;
  }
  let pendingMark = null;
  function desk() {
    const mark = bookmark();
    $('resumeStep').hidden = !mark;
    if (mark) $('resumeStep').textContent = '继续 · ' + find(mark.id).name + ' / 第 ' + (mark.step + 1) + ' 步';
    $('pinStatus').textContent = '';
    const related = EXAM_BANK.filter(q => q.lab === current.id);
    const pool = related.length ? related : EXAM_BANK.filter(q => q.chapter === current.chapter);
    $('practiceOne').hidden = !pool.length;
    if (!pool.length) return;
    const question = pool[Math.floor(Math.random() * pool.length)];
    $('practiceOne').href = examHref(question);
    $('practiceOne').textContent = (related.length ? '关联真题' : '本章真题') + ' · ' +
      question.year + ' 年第 ' + question.number + ' 题 ↗';
  }
  $('pinStep').onclick = () => {
    pause();
    const mark = { id: current.id, step: idx, values: params[current.id].map(String) };
    save('bookmark', mark);
    desk();
    $('pinStatus').textContent = JSON.stringify(bookmark()) === JSON.stringify(mark)
      ? '已标记' : '无法保存，请允许本地存储';
  };
  $('resumeStep').onclick = () => {
    pendingMark = bookmark();
    if (!pendingMark) return desk();
    if (location.hash === '#' + pendingMark.id) route();
    else location.hash = pendingMark.id;
  };

  function route() {
    pause();
    focusMode(false);
    document.body.classList.remove('menu');
    $('veil').hidden = true;
    $('finder').close();
    const [hash, which, step] = location.hash.slice(1).split('/'),
      chapter = /^chapter-\d+$/.test(hash) ? chapters[+hash.slice(8)] : null,
      isExam = hash === 'exam' || hash === 'exams';
    view = isExam ? 'exams' : chapter || hash === 'map' ? 'map' : hash === 'saved' ? 'saved' : 'home';
    $('library').hidden = view === 'home';
    $('experiment').hidden = view !== 'home';
    $$('#tabs a').forEach((a) => a.classList.toggle('active', a.id === view));
    window.scrollTo(0, 0);
    if (view === 'home') {
      current = find(hash) || find('heap');
      expanded = course(current);
      const c = chapters[current.chapter];
      document.body.dataset.lab = current.id;
      $('experiment').dataset.subject = c.subject;
      // Keep paired concepts and technical abbreviations intact, e.g. IEEE 754 单精度.
      const term = current.name.match(/^(.+)(?:与| )/);
      const subject = document.createElement('span');
      subject.textContent = term ? term[1] : current.name;
      $('title').replaceChildren(subject, current.name.slice(subject.textContent.length));
      $('chip').textContent = ['DS', 'CO', 'OS', 'NET'][c.subject];
      $('summary').textContent = current.summary;
      $('crumb').innerHTML =
        '<span class="lab-id">LAB ' + String(experiments.indexOf(current) + 1).padStart(2, '0') + '</span>' +
        '<a href="#map">' +
        subjects[c.subject] +
        '</a>' +
        icon('right') +
        '<a href="#chapter-' +
        c.id +
        '">' +
        c.name +
        '</a>';
      const selectedCase = current.lesson?.cases[Number(which) - 1];
      examRun = which === 'exam' && EXAM_BANK.find(q => q.id === step && q.lab === current.id && q.run);
      if (examRun) params[current.id] = examRun.run.map(String);
      if (selectedCase) params[current.id] = selectedCase.values.map(String);
      const resume = pendingMark?.id === current.id ? pendingMark : null;
      pendingMark = null;
      if (resume) params[current.id] = resume.values;
      fields();
      const firstStep = selectedCase && /^\d+$/.test(step) ? Math.max(0, +step - 1) : 0;
      run(values(), resume?.step ?? firstStep);
      desk();
      if (resume) $('player').scrollIntoView({ block: 'center' });
      study();
      star();
    } else if (view === 'exams') {
      renderExamLibrary(location.hash.slice(1).split('/'));
    } else {
      filter = chapter?.subject ?? -1;
      library(chapter?.id);
    }
    $('home').href = '#' + current.id;
    sidebar();
    document.title =
      (view === 'home' ? current.name : $('library').querySelector('h1').textContent) + ' · 408 Lab';
  }
  window.addEventListener('hashchange', route);
  $('before').onclick = () =>
    (location.hash =
      experiments[(experiments.indexOf(current) + experiments.length - 1) % experiments.length].id);
  $('after').onclick = () =>
    (location.hash = experiments[(experiments.indexOf(current) + 1) % experiments.length].id);
  function menu() {
    document.body.classList.toggle('menu');
    $('veil').hidden = !document.body.classList.contains('menu');
  }
  $('menu').onclick = $('veil').onclick = menu;
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a && a.hash === location.hash) {
      $('finder').close();
      if (document.body.classList.contains('menu')) menu();
      if (a.hash.startsWith('#chapter-')) route();
    }
  });
  function search() {
    const q = $('query').value.trim().toLowerCase(),
      matches = (x) => x.toLowerCase().includes(q);
    const labs = experiments.filter((l) =>
      matches(
        [
          l.name,
          l.id,
          l.summary,
          subjects[course(l)],
          chapters[l.chapter].name,
          ...l.fields.flat(2),
          ...(l.lesson?.cases || []).map((c) => c.name + ' ' + c.question),
        ].join(' '),
      ),
    );
    const notes = chapters.flatMap((c) =>
      c.notes
        .filter((n) => q && matches(n))
        .map(
          (n) =>
            '<a data-subject="' + c.subject + '" href="#chapter-' +
            c.id +
            '">' +
            icon('book') +
            '<div><strong>' +
            n.split('｜')[0] +
            '</strong><small>' +
            c.name +
            ' · ' +
            n.split('｜')[1] +
            '</small></div>' +
            icon('right') +
            '</a>',
        ),
    );
    if(q && splitExams && EXAM_BANK.some(x=>!x.steps)){
      Promise.all([...new Set(EXAM_BANK.map(x=>x.chapter))].map(loadChapter))
        .then(()=>{if($('query').value.trim().toLowerCase()===q && EXAM_BANK.every(x=>x.steps))search()})
        .catch(()=>{$('results').append('部分题解未加载')});
    }
    const examMatches = !q ? [] : EXAM_BANK.filter((x) =>
      matches([x.id, x.title, x.subject, x.prompt, ...(x.steps||[])].join(' ')),
    ).slice(0, 12).map((x) =>
      '<a data-exam-subject="' + x.key + '" href="#exam/' + x.year + '/' + x.number + '">' + icon('book') +
      '<div><strong>' + x.year + ' · 第 ' + x.number + ' 题 · ' + esc(x.title) + '</strong><small>' + x.subject + ' · 真题逐步解析</small></div>' + icon('right') + '</a>',
    );
    $('results').innerHTML =
      '<div class="matches">' +
      (labs.map(resultLink).join('') + notes.join('') + examMatches.join('') || '<p>未找到结果，请换个关键词。</p>') +
      '</div>';
    $('results').scrollTop = 0;
  }
  $('query').oninput = search;
  $('query').onkeydown = (e) => {
    if (e.key === 'Enter') $('results').querySelector('a')?.click();
  };
  $('search').onclick = () => {
    pause();
    $('query').value = '';
    search();
    $('finder').showModal();
    $('query').focus();
  };
  $('close').onclick = () => $('finder').close();
  $('finder').onclick = (e) => {
    if (e.target === $('finder')) $('finder').close();
  };
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      $('search').click();
      return;
    }
    if ($('finder').open) return;
    if (e.key === 'Escape') {
      focusMode(false);
      if (document.body.classList.contains('menu')) menu();
    }
    if (
      view !== 'home' ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.target.closest('input,textarea,select,summary') || $('reviewBook')?.open
    )
      return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      jump(idx + (e.key === 'ArrowRight' ? 1 : -1));
    }
    if (e.code === 'Space' && !e.target.closest('button,a')) {
      e.preventDefault();
      play();
    }
  });
  route();
})();
