'use strict';
(() => {
  const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)];
  const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
  const set=(id,v)=>{$(id).textContent=v;}, fmt=v=>'['+v.join(', ')+']';
  all('[data-go]').forEach(btn=>btn.onclick=()=>{all('[data-go]').forEach(b=>{const active=b===btn;b.setAttribute('aria-pressed',String(active));$(b.dataset.go).hidden=!active;});});
  function wire(id,run,fail) {
    const f=$(id+'form'), err=id+'error';
    function exec(){try {run();set(err,'');} catch(e) {set(err,e.message);fail();}}
    f.onsubmit=e=>{e.preventDefault();exec();};
    exec();return exec;
  }
  let steps=[],step=0;
  function drawHeap() {
    const s=steps[step];set('heapstate',s.kind);set('heapcount','第 '+(step+1)+' / '+steps.length+' 步 · 交换 '+s.swaps+' 次');
    set('heapnote',s.note); const tree=$('tree');tree.replaceChildren();let i=0,level=0;
    while(i<s.array.length){const row=el('div');row.className='level';const k=2**level++;row.style.setProperty('--slots',k);
      for(let j=0;j<k && i<s.array.length;j++,i++){const box=el('span');box.className='node'+(s.hot.includes(i)?' hot':'');box.append(el('strong',s.array[i]),el('small','#'+i));row.append(box);}tree.append(row);}
    $('prev').disabled=step===0;$('next').disabled=$('last').disabled=step===steps.length-1;
  }
  wire('heap',()=>{steps=Lab408.heap(Lab408.numbers($('heapinput').value,'数组',-999,999,31));step=0;drawHeap();$('tree').closest('.board').hidden=false;},()=>{$('tree').closest('.board').hidden=true;});
  $('prev').onclick=()=>{if(step>0){step--;drawHeap();}};$('next').onclick=()=>{if(step<steps.length-1){step++;drawHeap();}};$('last').onclick=()=>{step=steps.length-1;drawHeap();};
  let avail,alloc,max,seq=[];
  function drawBank(){
    const s=Lab408.bank(avail,alloc,max,seq);set('work','Work = '+fmt(s.work));set('sequence',seq.length?'序列：'+seq.map(i=>'P'+i).join(' → '):'尚未选择进程');
    const body=$('bankrows'); body.replaceChildren();
    alloc.forEach((row,i)=>{const tr=el('tr');tr.append(el('th','P'+i),el('td',fmt(s.need[i])),el('td',fmt(row)));const td=el('td');
      const ok=s.eligible.includes(i), picked=seq.includes(i), btn=el('button',picked?'已完成':ok?'选 P'+i:'资源不足');btn.disabled=!ok;
      btn.onclick=()=>{seq.push(i);drawBank();const dest=$('bankrows').querySelector('button:not(:disabled)')||$('undo');dest.focus();};td.append(btn);tr.append(td);body.append(tr);});
    set('banknote',s.complete?'找到一条安全序列。最终 Work 等于系统资源总量 '+fmt(s.total)+'。':s.unsafe?'没有可继续的进程：这组输入不安全，但不能据此断定已经死锁。':'可选：'+s.eligible.map(i=>'P'+i).join('、')+'。模拟完成一个进程后，Work 增加它原先占有的 Allocation。');
    $('undo').disabled=!seq.length;$('auto').disabled=s.complete||s.unsafe;return s;
  }
  const rows=(id)=>$(id).value.trim().split(/\r?\n/).map((line,i)=>Lab408.numbers(line,'第 '+(i+1)+' 行',0,999,5));
  wire('bank',()=>{const a=Lab408.numbers($('avail').value,'Available',0,999,5),b=rows('alloc'),c=rows('max');Lab408.bank(a,b,c);[avail,alloc,max,seq]=[a,b,c,[]];drawBank();$('work').closest('.board').hidden=false;},()=>{$('work').closest('.board').hidden=true;});
  $('undo').onclick=()=>{seq.pop();drawBank();};$('auto').onclick=()=>{let s=Lab408.bank(avail,alloc,max,seq);while(s.eligible.length){seq.push(s.eligible[0]);s=Lab408.bank(avail,alloc,max,seq);}drawBank();};
  const calc=wire('ip',()=>{const [p,m,h,b]=['payload','mtu','header','offset'].map(id=>Number($(id).value));
    const r=Lab408.fragment(p,m,h,b,$('mf').checked,$('df').checked);
    set('ipstate',r.blocked?'禁止分片 · 无法转发':r.rows.length===1?'可直接转发，无需分片':'输出 '+r.rows.length+' 个分片');
    set('ipnote',r.blocked?'数据报总长 '+(p+h)+' 大于 MTU '+m+'，且 DF=1。路由器丢弃该报并通常返回 ICMP「需要分片」。':r.rows.length===1?'输入总长不超过 MTU，保留原片偏移与 MF。':'满载非末片载荷 = ⌊('+m+' − '+h+') / 8⌋ × 8 = '+r.stride+'。输出片偏移 = 输入片偏移 + 本片前已拆分载荷 / 8。');
    const body=$('iprows');body.replaceChildren();const frag=document.createDocumentFragment();r.rows.forEach((x,i)=>{const row=el('tr');[i+1,x.start+'–'+x.end,x.size,x.length,x.offset,Number(x.mf)].forEach((v,k)=>row.append(el(k===0?'th':'td',v)));frag.append(row);});body.append(frag);$('ipstate').closest('.board').hidden=false;
  },()=>{$('ipstate').closest('.board').hidden=true;});
  $('refrag').onclick=()=>{[['payload',1480],['mtu',620],['header',20],['offset',185]].forEach(([k,v])=>$(k).value=v);$('mf').checked=true;$('df').checked=false;calc();};
})();
