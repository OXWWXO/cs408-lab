'use strict';
const Visual = (() => {
  const esc = (x) =>
    String(x).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const svg = (w, h, content, cls = '') =>
    '<svg class="plot ' +
    cls +
    '" viewBox="0 0 ' +
    w +
    ' ' +
    h +
    '" xmlns="http://www.w3.org/2000/svg">' +
    content +
    '</svg>';
  const line = (a, b, cls = '') =>
    '<line class="' + cls + '" x1="' + a[0] + '" y1="' + a[1] + '" x2="' + b[0] + '" y2="' + b[1] + '"/>';
  const text = (x, y, t, cls = '') =>
    '<text x="' + x + '" y="' + y + '" class="' + cls + '">' + esc(t) + '</text>';
  function node([x, y], v, cls, r, i) {
    return (
      '<g transform="translate(' +
      x +
      ',' +
      y +
      ')" class="vertex ' +
      cls +
      '"><title>' +
      esc(i) +
      '</title>' +
      (cls ? '<circle class="halo" r="' + (r + 6) + '"/>' : '') +
      '<circle r="' +
      r +
      '"/><text data-point="' +
      i +
      '" style="font-size:' +
      Math.min(21, (r * 1.42) / String(v).length + 6) +
      'px">' +
      esc(v) +
      '</text></g>'
    );
  }
  const color = (r, i) => (r.hot.includes(i) ? 'hot' : r.mark.includes(i) ? 'marked' : '');
  function strip(r, index = false, letters = false) {
    return (
      '<div class="strip"><div class="stripname">' +
      esc(r.label) +
      '</div><div class="stripscroll"><div class="blocks">' +
      r.values
        .map(
          (v, i) =>
            '<div class="' +
            color(r, i) +
            '"><b>' +
            esc(v) +
            '</b>' +
            (index ? '<small>' + (letters ? 'ABCDEF'[i] : i) + '</small>' : '') +
            '</div>',
        )
        .join('') +
      '</div></div></div>'
    );
  }
  const rows = (s) => (s.rows || []).map((r) => strip(r, true, s.type === 'graph')).join('');
  function tree(s) {
    const n = s.values.length,
      depth = Math.floor(Math.log2(n)),
      w = depth === 4 ? 1120 : 760,
      h = depth === 4 ? 386 : 316,
      r = depth === 4 ? 24 : 26;
    const pts = s.values.map((_, i) => {
      const d = Math.floor(Math.log2(i + 1));
      return [((i + 1.5 - 2 ** d) * w) / 2 ** d, depth ? 40 + (d * (h - 80)) / depth : h / 2];
    });
    let edges = '';
    for (let i = 1; i < n; i++) {
      if (s.values[i] === '·') continue;
      const p = (i - 1) >> 1;
      edges += line(pts[p], pts[i], s.hot.includes(p) ? (s.mark.includes(i) ? 'orange' : 'blue') : '');
    }
    return (
      '<div class="treeview ' +
      (depth === 4 ? 'wide' : '') +
      '">' +
      svg(
        w,
        h,
        edges +
          pts.map((p, i) => (s.values[i] === '·' ? '' : node(p, s.values[i], color(s, i), r, i))).join(''),
      ) +
      '</div>' +
      strip(
        {
          ...s,
          label: s.output ? '遍历结果' : '数组视图',
          ...(s.output ? { values: s.output, hot: [s.output.length - 1], mark: [] } : {}),
        },
        true,
      )
    );
  }
  function graph(s) {
    const pts = [
      [64, 143],
      [243, 46],
      [243, 240],
      [473, 46],
      [473, 240],
      [652, 143],
    ];
    const edges = s.edges.map(([i, j, w]) => {
      const [x, y] = pts[i],
        [u, v] = pts[j],
        on = s.prev[i] === j || s.prev[j] === i;
      return (
        line(pts[i], pts[j], on ? 'blue' : '') +
        (s.directed
          ? '<path fill="var(--' +
            (on ? 'accent' : 'muted') +
            ')" transform="translate(' +
            u +
            ' ' +
            v +
            ') rotate(' +
            (Math.atan2(v - y, u - x) * 180) / Math.PI +
            ')" d="M-28 0 L-41 -6 L-41 6 Z"/>'
          : '') +
        '<circle class="weight" cx="' +
        (x + u) / 2 +
        '" cy="' +
        (y + v) / 2 +
        '" r="15"/>' +
        text((x + u) / 2, (y + v) / 2, w, 'weighttxt')
      );
    });
    return (
      svg(
        716,
        290,
        edges.join('') +
          pts
            .map((p, i) =>
              node(p, 'ABCDEF'[i], s.seen.at(-1) === i ? 'hot' : s.seen.includes(i) ? 'marked' : '', 26, i),
            )
            .join(''),
      ) + rows(s)
    );
  }
  function disk(s) {
    const point = (x, i) => [36 + 3.2 * x, 52 + (270 * i) / s.count];
    let content = [0, 50, 100, 150, 199]
      .map((x) => line(point(x, 0), point(x, s.count), 'gridline') + text(point(x, 0)[0], 22, x))
      .join('');
    s.path.forEach((x, i) => {
      const p = point(x, i);
      if (i) content += line(point(s.path[i - 1], i - 1), p, 'blue');
      content +=
        '<circle class="point" r="6" cx="' +
        p[0] +
        '" cy="' +
        p[1] +
        '"/>' +
        text(p[0] + (x > 180 ? -21 : 21), p[1], x, 'weighttxt');
    });
    return svg(712, 350, content);
  }
  function messages(s) {
    let content =
      text(75, 24, s.left) + text(653, 24, s.right) + line([75, 49], [75, 400]) + line([653, 49], [653, 400]);
    s.messages.forEach(([reverse, msg, lost], i) => {
      const y = 68 + i * 40,
        x = lost ? (reverse ? 131 : 597) : reverse ? 75 : 653;
      content +=
        line([reverse ? 653 : 75, y], [x, y], lost ? 'lost' : reverse ? 'orange' : 'blue') +
        (lost
          ? text(x, y, '×', 'cross')
          : '<path fill="var(--' +
            (reverse ? 'orange' : 'accent') +
            ')" d="M' +
            x +
            ' ' +
            y +
            'l' +
            (reverse ? 13 : -13) +
            ' -7v14z"/>') +
        '<rect x="157" width="414" height="28" rx="8" y="' +
        (y - 14) +
        '" class="weight"/>' +
        text(364, y, msg, msg.length > 39 ? 'longmsg' : 'weighttxt');
    });
    return svg(728, 415, content);
  }
  function grid(s) {
    const bank = !!s.seq;
    return (
      (bank
        ? '<div class="route">Work = [' +
          s.work.join(', ') +
          ']<br>' +
          (s.seq.length ? s.seq.map((i) => 'P' + i).join(' → ') : '待选择进程') +
          '</div>'
        : '') +
      (s.fraction ? '<div class="meter"><div style="width:' + s.fraction * 100 + '%"></div></div>' : '') +
      '<div class="gridscroll"><table><thead><tr>' +
      s.head
        .map(
          (h, i) =>
            '<th ' +
            (s.pipeline && i ? 'data-cycle="' + i + '" title="跳到第 ' + i + ' 拍" ' : '') +
            'class="' +
            (i === s.column ? 'hot' : '') +
            '">' +
            esc(h) +
            '</th>',
        )
        .join('') +
      '</tr></thead><tbody>' +
      s.rows
        .map(
          (r, i) =>
            '<tr class="' +
            color(s, i) +
            (s.wrong?.includes(i) ? ' flushed' : '') +
            '">' +
            s.head
              .map((_, k) => {
                const v = r[k] ?? '';
                const stage =
                  s.head[0] === '指令' && k && v
                    ? '<span class="phase ' + esc(v) + '">' + esc(v) + '</span>'
                    : '';
                return (
                  '<td ' +
                  (s.pipeline && k ? 'data-cycle="' + k + '" ' : '') +
                  'class="' +
                  (k === s.column ? 'hot' : v === '停' || v === '缺' ? 'warn' : '') +
                  '">' +
                  (bank && s.hot.includes(i) && k === 3
                    ? '<button data-pick="' + i + '">' + v + '</button>'
                    : stage || esc(v)) +
                  '</td>'
                );
              })
              .join('') +
            '</tr>',
        )
        .join('') +
      '</tbody></table></div>'
    );
  }
  function render(s) {
    let html = '';
    if (s.type === 'tree') html = tree(s);
    if (s.type === 'graph') html = graph(s);
    if (s.type === 'cells') html = rows(s);
    if (s.type === 'disk') html = disk(s);
    if (s.type === 'messages') html = messages(s);
    if (s.type === 'bars')
      html =
        '<div class="bars">' +
        s.values
          .map(
            (x, i) =>
              '<div class="' +
              color(s, i) +
              '"><b style="height:' +
              Math.max(1, (x / Math.max(1, ...s.values)) * 90) +
              '%"><span>' +
              x +
              '</span></b><small>' +
              i +
              '</small></div>',
          )
          .join('') +
        '</div>';
    if (s.type === 'meters')
      html =
        '<div class="meters">' +
        s.labels
          .map(
            (l, i) =>
              '<div class="' +
              (s.i === i ? 'hot' : '') +
              '">' +
              l +
              '<b>' +
              s.values[i] +
              '</b><div class="meter"><div style="width:' +
              (s.values[i] / Math.max(...s.values)) * 100 +
              '%"></div></div></div>',
          )
          .join('') +
        '</div>';
    if (s.type === 'table')
      html =
        grid(s) +
        (s.head[0] === '指令'
          ? '<div class="phasekey">IF 取指　 ID 译码　 EX 执行　 MEM 访存　 WB 写回</div>'
          : '');
    if (s.type === 'flow')
      html =
        '<div class="flow">' +
        s.stages
          .map(
            (t, i) =>
              '<div class="' +
              (s.i === i ? 'hot' : s.i > i ? 'done' : '') +
              '"><small>0' +
              (i + 1) +
              '</small>' +
              esc(t) +
              '</div>',
          )
          .join('') +
        '</div>' +
        rows(s);
    if (s.segments)
      html +=
        '<div class="segments">' +
        s.segments
          .map(
            ([name, a, b], k) =>
              '<div style="flex:' +
              (b - a) +
              ' 0 40px"><b>' +
              name +
              '</b><small>' +
              Number(a.toPrecision(5)) +
              '</small>' +
              (k === s.segments.length - 1 ? '<small>' + Number(b.toPrecision(5)) + '</small>' : '') +
              '</div>',
          )
          .join('') +
        '</div>';
    return html;
  }
  return { render, esc };
})();
