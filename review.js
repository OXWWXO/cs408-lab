// Records are keyed by the route, never by display order.
function reviewBook(site, catalog, active, progressKeys) {
  const key = site + '.review.v1', day = 86400000;
  let records = {}, filter = '全部', volatile = false;
  try { records = JSON.parse(localStorage.getItem(key) || '{}') || {}; }
  catch { volatile = true; }
  const dialog = document.createElement('dialog');
  dialog.id = 'reviewBook';
  dialog.innerHTML = `<form method="dialog"><button>关闭</button></form>
    <h2>复习本</h2><p></p><nav></nav><ol></ol>
    <footer><button>导出记录</button> <label>导入并合并 <input type="file" accept=".json"></label></footer>
    <small>答对后按 1、3、7、14、30 天复习。答错立即重练。同一天重复答对只计一个间隔。</small>`;
  document.body.append(dialog);
  const get = s => dialog.querySelector(s);
  function save() {
    try { localStorage.setItem(key, JSON.stringify(records)); volatile = false; }
    catch { volatile = true; }
  }
  function render() {
    const now = Date.now(), rows = catalog.filter(x => records[x.id]);
    const due = x => records[x.id].n && records[x.id].due <= now;
    get('p').textContent = '练习过 ' + rows.filter(x=>records[x.id].n).length + ' / ' + catalog.length +
      '   ·   到期 ' + rows.filter(due).length + '   ·   连续答对三轮 ' + rows.filter(x=>records[x.id].level>=3).length +
      (volatile ? '   当前仅保存在内存，请及时导出' : '');
    const nav = get('nav'), list = get('ol');
    nav.replaceChildren(); list.replaceChildren();
    function button(text, fn) {
      const b = document.createElement('button'); b.textContent=text; b.onclick=fn; nav.append(b); return b;
    }
    const filters = {全部:()=>true, 到期:due, 错题:x=>records[x.id].wrong, 收藏:x=>records[x.id].star};
    for (const name of Object.keys(filters)) button(name,()=>{filter=name;render()}).disabled=filter===name;
    const id = active();
    button(records[id]?.star?'★ 取消收藏':'☆ 收藏本节',()=>{
      const r = records[id] ||= {n:0,correct:0,level:0,due:0};
      r.star=!r.star; r.updated=Date.now(); save(); render();
    });
    for (const x of rows.filter(filters[filter]).sort((a,b)=>records[a.id].due-records[b.id].due)) {
      const r=records[x.id], li=document.createElement('li'), a=document.createElement('a');
      a.href='#'+x.id; a.textContent=(r.star?'★ ':'')+x.name; a.onclick=()=>dialog.close();
      li.append(a, document.createElement('br'), r.n ? '答对 '+r.correct+'/'+r.n+' · '+(due(x)?'现在重练':new Date(r.due).toLocaleDateString()+' 复习'):'尚未答题');
      list.append(li);
    }
    if (!list.children.length) list.textContent='暂无记录，完成随堂题后会自动加入。';
  }
  document.getElementById('openReview').onclick=()=>{render();dialog.showModal()};
  get('footer button').onclick=()=>{
    const progress={};
    try { for(const k of progressKeys) progress[k]=JSON.parse(localStorage.getItem(k)||'[]'); } catch {}
    const a=document.createElement('a');
    a.download=key+'.json'; a.href=URL.createObjectURL(new Blob([JSON.stringify({key,records,progress})],{type:'application/json'}));
    a.click(); setTimeout(()=>URL.revokeObjectURL(a.href),1500);
  };
  get('input').onchange=async e=>{
    const f=e.target.files[0]; if(!f)return; e.target.value='';
    try {
      if(f.size>1000000) throw Error();
      const data=JSON.parse(await f.text()), merged={...records};
      if(data.key!==key || !data.records || Array.isArray(data.records) || typeof data.records!=='object') throw Error();
      for(const [id,r] of Object.entries(data.records)){
        if(!catalog.some(x=>x.id===id) || ![r.n,r.correct,r.level,r.due,r.updated].every(v=>Number.isSafeInteger(v)&&v>=0)
          || r.level>5 || r.correct>r.n || r.due>8640000000000000 || r.updated>Date.now()+day) throw Error();
        if(!merged[id] || r.updated>merged[id].updated) merged[id]={n:r.n,correct:r.correct,level:r.level,due:r.due,updated:r.updated,wrong:r.wrong===true,star:r.star===true};
      }
      const updates=progressKeys.map(k=>{
        const incoming=data.progress[k];
        if(!Array.isArray(incoming)||incoming.some(v=>!catalog.some(x=>x.raw===v))) throw Error();
        return [k,JSON.stringify([...new Set([...JSON.parse(localStorage.getItem(k)||'[]'),...incoming])])];
      });
      for(const [k,v] of updates) localStorage.setItem(k,v);
      records=merged; save(); render(); if(!volatile)location.reload();
    }catch{get('p').textContent='导入失败，请检查站点、文件格式或存储空间。'}
  };
  return ok=>{
    const id=active(), now=Date.now(), r=records[id] ||= {n:0,correct:0,level:0,due:0};
    r.n++; r.updated=now; r.wrong=!ok;
    if(!ok){r.level=0;r.due=now;}
    else {
      r.correct++;
      if(now>=r.due){r.due=now+day*[1,3,7,14,30][Math.min(r.level,4)];r.level=Math.min(5,r.level+1);}
    }
    save();
  };
}
