'use strict';
const splitExams=typeof examCatalog!=='undefined';
function hydrateExam(rows){
  for(const row of rows)Object.assign(EXAM_BANK.find(q=>q.id===row.id),row);
}
const EXAM_GROUPS = splitExams ? examCatalog.groups : [
  ['data', '数据结构', EXAM_DS, PROMPTS_DS],
  ['arch', '计算机组成原理', EXAM_ARCH, PROMPTS_ARCH],
  ['os', '操作系统', EXAM_OS, PROMPTS_OS],
  ['net', '计算机网络', EXAM_NET, PROMPTS_NET],
];
const EXAM_BANK = splitExams ? examCatalog.catalog : EXAM_GROUPS.flatMap(([key, subject, records, prompts]) =>
  Object.entries(records).map(([id, record]) => {
    const [chapter, lab, title, ...steps] = record;
    const [year, number] = id.split('-').map(Number);
    const answer = number <= 40 && steps.at(-1).match(/(?:正确答案(?:是|为)?|答案(?:是|为)?|选项|选|本题选择)\s*[:：]?\s*([ABCD])\b/i)?.[1];
    return { id, year, number, key, subject, chapter, lab, title, steps, answer, prompt: prompts[id], run: EXAM_RUNS[id] };
  }),
).sort((a, b) => b.year - a.year || a.number - b.number);
const examHref = (q) => `#exam/${q.year}/${q.number}`;
const examSource = (year, number) => `https://www.csgraduates.com/study_methods/408quiz/${year}/${number ? '#' + number : ''}`;

function examMeta(q, chapter = '') {
  return `<div class="exam-meta">
    <span>${q.year} 年 · <b class="exam-number">第 ${q.number} 题</b></span>
    <span><b data-exam-subject="${q.key}">${q.subject}</b>${chapter ? ' · ' + Visual.esc(chapter) : ''}</span>
  </div>`;
}

function relatedExams(field, value, icon) {
  const inChapter = field === 'chapter';
  const heading = inChapter ? 'h3' : 'h2';
  const items = EXAM_BANK.filter(q => q[field] === value);
  if (!items.length) return '';
  const rows = items.slice(0, 6).map(q => `
    <a class="related-exam-row" href="${examHref(q)}">
      <span>${q.year} · <b class="exam-number">第 ${q.number} 题</b>${inChapter ? ` · <b data-exam-subject="${q.key}">${q.subject}</b>` : ''}</span>
      <strong>${Visual.esc(q.title)}</strong><b${q.run ? ' class="exam-runnable"' : ''}>${q.run ? '可代入实验' : '分步解析'} →</b>
    </a>`).join('');
  return `<section class="related-exams ${inChapter ? 'chapter-exams' : 'card'}">
    <div class="bar"><${heading}>${icon}关联历年真题</${heading}>
    <a href="#exams/0/all/${field}/${value}">查看全部 ${items.length} 题 →</a></div>${rows}</section>`;
}

// Use the same model as the full lab, without changing its inputs or study progress.
function mountExamTrace(panel, q, lab) {
  const frames = lab.run(q.run.map(String));
  const esc = Visual.esc;
  panel.innerHTML = `<summary><span>图解演示 · ${esc(lab.name)}</span><small>${frames.length} 帧</small></summary>
    <div class="trace-body">
      <p class="trace-guide">${esc(EXAM_RUN_NOTES[q.id])}</p>
      <div class="trace-controls">
        <button type="button" class="outline">上一步</button>
        <input type="range" min="1" max="${frames.length}" value="1" aria-label="演示进度">
        <output></output>
        <button type="button" class="primary">下一步</button>
      </div>
      <div class="trace-plot"></div>
      <div class="trace-text" aria-live="polite"></div>
    </div>`;
  const [back, next] = panel.querySelectorAll('button');
  const slider = panel.querySelector('input');
  const plot = panel.querySelector('.trace-plot');
  const caption = panel.querySelector('.trace-text');
  function draw(n) {
    const frame = frames[n - 1];
    slider.value = n;
    panel.querySelector('output').textContent = n + ' / ' + frames.length;
    back.disabled = n === 1;
    next.disabled = n === frames.length;
    plot.innerHTML = Visual.render(frame);
    // The preview follows one fixed safe-sequence trace. Manual choices live in the lab.
    for (const pick of plot.querySelectorAll('[data-pick]')) pick.replaceWith(pick.textContent);
    const lines = [...new Set([frame.note, ...(frame.detail || [])].filter(Boolean))];
    caption.innerHTML = `<strong>${esc(frame.title)}</strong>${lines.map(line => `<p>${esc(line)}</p>`).join('')}`;
    const grid = plot.querySelector('.gridscroll');
    const active = grid?.querySelector('th.hot');
    if (active) grid.scrollLeft = active.offsetLeft - grid.querySelector('th').offsetWidth - 10;
    for (const strip of plot.querySelectorAll('.stripscroll')) {
      const target = strip.querySelector('.hot');
      if (target) strip.scrollLeft = target.offsetLeft - strip.clientWidth / 2;
    }
  }
  back.onclick = () => draw(+slider.value - 1);
  next.onclick = () => draw(+slider.value + 1);
  slider.oninput = () => draw(+slider.value);
  plot.onclick = e => {
    const cell = e.target.closest('[data-cycle]');
    if (cell) draw(+cell.dataset.cycle);
  };
  panel.ontoggle = () => { if (panel.open) draw(+slider.value); };
}

function renderExamDetail(root, q) {
  const esc = Visual.esc;
  const lab = experiments.find(x => x.id === q.lab);
  const group = EXAM_BANK.filter(x => x.year === q.year && x.key === q.key);
  const i = group.indexOf(q);
  const previous = group[i - 1], next = group[i + 1];
  const labLink = lab && `#${lab.id}${q.run ? '/exam/' + q.id : ''}`;
  const source = `<a target="_blank" rel="noopener" href="${examSource(q.year, q.number)}">查看原题图表与选项 ↗</a>`;
  root.innerHTML = `<article class="card exam-detail">
    ${examMeta(q, chapters[q.chapter].name)}
    <h1>${esc(q.title)}</h1>
    <section class="exam-prompt"><b>题意重述</b><p>${esc(q.prompt)}</p>
      <div class="exam-tools">${source}${q.run ? `<a href="${labLink}">代入真题参数 →</a>` : ''}</div>
    </section>
    ${q.run ? '<details class="exam-solution exam-trace"></details>' : ''}
    <details class="exam-solution" open>
      <summary><span>逐步解析</span><small>${q.steps.length} 步推导</small></summary>
      <div class="exam-steps">${q.steps.map((text, index) => `
        <section><b>第 ${index + 1} 步</b><p>${esc(text)}</p></section>`).join('')}</div>
      ${q.answer ? `<p class="exam-answer">${q.id === '2026-37' ? '题源答案栏（两种口径见上）' : '选择题结论'}　<strong>${q.answer}</strong></p>` : ''}
    </details>
    <div class="exam-related"><h3>接着练习</h3>
      ${lab ? `<a class="exam-related-link" href="${labLink}"><span class="related-mark">${q.run ? '真题参数' : '同考点练习'}</span>
        <strong>${esc(lab.name)}</strong><span>${q.run ? '代入实验' : '进入实验'} →</span></a>` : ''}
      <a class="exam-related-link" href="#chapter-${q.chapter}"><span class="related-mark">章节笔记</span>
        <strong>${esc(chapters[q.chapter].name)}</strong><span>查看关联考点 →</span></a>
    </div>
    <div class="exam-actions">
      ${previous ? `<a class="outline button-link" href="${examHref(previous)}">← 上一题</a>` : ''}
      ${next ? `<a class="outline button-link" href="${examHref(next)}">下一题 →</a>` : ''}
      <a class="outline button-link" href="#exams/${q.year}/${q.key}">返回本年本学科</a>
    </div></article>`;
  if (q.run) mountExamTrace(root.querySelector('.exam-trace'), q, lab);
}

function renderExamLibrary([view, year, subject, field, value]) {
  const root = document.getElementById('library');
  const esc = Visual.esc;
  if (view === 'exam') {
    const q = EXAM_BANK.find(x => x.id === `${year}-${subject}`);
    if(q && !q.steps){
      const hash=location.hash;
      root.innerHTML='<h1>正在载入题解…</h1>';
      loadChapter(q.chapter).then(()=>{
        if(location.hash===hash){renderExamDetail(root,q);document.title=q.title+' · 408 Lab';}
      }).catch(()=>{if(location.hash===hash)root.innerHTML='<h1>章节未载入，请联网刷新</h1>';});
      return;
    }
    if (q) return renderExamDetail(root, q);
    root.innerHTML = '<h1>未找到本题</h1><a href="#exams">返回真题库</a>';
    return;
  }
  const years = [...new Set(EXAM_BANK.map(q => q.year))];
  const y = years.includes(+year) ? +year : 0;
  const key = EXAM_GROUPS.some(g => g[0] === subject) ? subject : 'all';
  const scope = field === 'lab' ? experiments.find(l => l.id === value) :
    field === 'chapter' ? chapters[Number(value)] : null;
  const runnable = field === 'runs';
  const list = EXAM_BANK.filter(q => (!y || q.year === y) && (key === 'all' || q.key === key)
    && (!scope || String(q[field]) === String(scope.id)) && (!runnable || q.run));
  const route = `#exams/${y}/${key}`;
  const total = EXAM_BANK.length;
  root.innerHTML = `<section class="exam-head"><div><span class="eyebrow">CS408 · EXAM REVIEW</span>
    <h1><span>历年真题</span><i aria-hidden="true"> · </i>十年逐步解析</h1><p>从题号进入具体题意、公式推导和结论，再用可视化实验检查关键步骤。</p></div>
    <div class="exam-stat"><b>${total}</b><span>道真题</span></div></section>
    <div class="exam-filters">
      <label>年份<select id="examYear"><option value="0">全部年份</option>${years.map(n => `<option value="${n}">${n} 年</option>`).join('')}</select></label>
      <label>科目<select id="examSubject"><option value="all">全部科目</option>${EXAM_GROUPS.map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}</select></label>
      <a class="outline button-link" href="${scope || runnable ? route : route + '/runs'}">${scope ? esc(scope.name) + ' ×' : runnable ? '可代入实验 ×' : '只看可代入实验'}</a>
      ${y ? `<a class="outline button-link" target="_blank" rel="noopener" href="${examSource(y)}">${y} 年原题 ↗</a>` : ''}
    </div>
    <p class="exam-count">当前筛选 <strong>${list.length}</strong> / ${total} 道 · 点击题目查看分步推导。</p>
    <div class="exam-grid">${list.map(q => `
      <a class="card exam-item" href="${examHref(q)}">
        ${examMeta(q)}
        <h2>${esc(q.title)}</h2><p>${esc(chapters[q.chapter].name)} · ${q.count ?? q.steps.length} 个推导步骤</p>
        <b${q.run ? ' class="exam-runnable"' : ''}>${q.run ? '分步解析与实验' : '打开分步解析'} →</b>
      </a>`).join('') || '<p class="card exam-empty">没有符合筛选条件的题目。<a href="#exams">清除筛选</a></p>'}</div>`;
  const yearSelect = document.getElementById('examYear');
  const subjectSelect = document.getElementById('examSubject');
  yearSelect.value = String(y);
  subjectSelect.value = key;
  yearSelect.onchange = subjectSelect.onchange = () => {
    const suffix = scope ? `/${field}/${scope.id}` : runnable ? '/runs' : '';
    location.hash = `#exams/${yearSelect.value}/${subjectSelect.value}${suffix}`;
  };
}
if (typeof window !== 'undefined') window.EXAM_BANK = EXAM_BANK;
