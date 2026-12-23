'use strict';
const Lab408 = (() => {
  const integer = (n, min, max) => Number.isSafeInteger(n) && n >= min && n <= max;
  function numbers(text, label, min, max, count) {
    const parts = String(text).trim().split(/[\s,，]+/);
    if (parts.some(s => !/^-?\d+$/.test(s)) || parts.length > count) throw Error(label + '：请输入不超过 ' + count + ' 个整数，用空格或逗号分隔。');
    const a = parts.map(Number);
    if (a.some(x => !integer(x,min,max))) throw Error(label + '：数值必须在 ' + min + ' 至 ' + max + ' 之间。');
    return a;
  }
  function heap(input) {
    if (!Array.isArray(input) || !input.length || input.length > 31 || input.some(n=>!integer(n,-999,999))) throw Error('请输入 1 至 31 个整数，范围 −999 至 999。');
    const a = [...input], steps = [];
    function record(kind, note, hot=[], swaps=0) { steps.push({kind,note,hot,swaps,array:[...a]}); }
    let swaps=0;
    record('初始数组', '从最后一个非叶结点向前处理，叶结点本身已经是堆。');
    for (let i=Math.floor(a.length/2)-1;i>=0;i--) {
      let p=i; record('开始下沉','从下标 '+i+' 开始检查该子树。',[i],swaps);
      while (2*p+1<a.length) {
        let c=2*p+1;
        if (c+1<a.length && a[c+1]>a[c]) c++;
        record('比较','比较父结点 '+a[p]+' 与较大的孩子 '+a[c]+'。',[p,c],swaps);
        if (a[p]>=a[c]) {record('无需交换','父结点不小于孩子，该子树已经满足大顶堆性质。',[p,c],swaps);break;}
        [a[p],a[c]]=[a[c],a[p]];
        record('交换','交换下标 '+p+' 与 '+c+'，再从下标 '+c+' 向下检查。',[p,c],++swaps);
        p=c;
      }
    }
    record('建堆完成','每个父结点都不小于孩子。建堆得到的是堆，不是完全有序的数组。',[],swaps);
    return steps;
  }
  function bank(available,allocation,maximum, sequence=[]) {
    const n=allocation.length, m=available.length, valid=x=>integer(x,0,999);
    if (!integer(n,1,8)||!integer(m,1,5)||maximum.length!==n||available.some(x=>!valid(x))) throw Error('请给出 1 至 8 个进程、1 至 5 类资源。');
    if ([...allocation,...maximum].some(row=>!Array.isArray(row)||row.length!==m||row.some(x=>!valid(x)))) throw Error('每行的列数必须和 Available 一致，元素为 0 至 999 的整数。');
    const total=available.map((x,j)=>allocation.reduce((v,row)=>v+row[j],x));
    const need=maximum.map((row,i)=>row.map((x,j)=>{
      if (x<allocation[i][j]) throw Error('P'+i+'：Max 不能小于 Allocation。');
      if (x>total[j]) throw Error('P'+i+'：最大需求超过系统该类资源总数，不是有效的银行家输入。');
      return x-allocation[i][j];}));
    const work=[...available], finished=new Set();
    const ready=i=>!finished.has(i)&&need[i].every((x,j)=>x<=work[j]);
    for(const i of sequence) {
      if(!integer(i,0,n-1)||!ready(i)) throw Error('不能选择已完成或剩余需求超出 Work 的进程。');
      allocation[i].forEach((x,j)=>{work[j]+=x;}); finished.add(i);
    }
    const eligible=Array.from({length:n},(_,i)=>i).filter(ready);
    return {work,need,eligible,complete:finished.size===n,unsafe:finished.size<n&&!eligible.length,total};
  }
  function fragment(payload, mtu, header=20, base=0, mf=false, df=false) {
    if(!integer(header,20,60)||header%4) throw Error('首部长必须是 20 至 60 的 4 字节倍数。');
    if(!integer(payload,1,65535-header)) throw Error('载荷必须为正整数，且加首部长不能超过 65535 字节。');
    if(!integer(mtu,68,65535)) throw Error('本实验的 IPv4 链路 MTU 范围为 68 至 65535 字节。');
    if(!integer(base,0,8191)||base*8+payload+header>65535) throw Error('片偏移或重组后的总长度超出了 IPv4 上限。');
    if(mf && payload%8) throw Error('输入片 MF=1，因此其载荷必须是 8 字节的倍数。');
    if(df && (mf||base)) throw Error('本实验仅对未分片的数据报设置 DF。');
    if(payload+header>mtu && df) return {blocked:true,rows:[],stride:0};
    const stride=8*Math.floor((mtu-header)/8), rows=[];
    let p=0;
    while(p<payload) {
      const size=payload-p+header<=mtu ? payload-p : stride;
      rows.push({size,length:size+header,offset:base+p/8,mf:p+size<payload||mf,start:base*8+p,end:base*8+p+size-1});
      p+=size;
    }
    return {blocked:false,stride,rows};
  }
  return {numbers,heap,bank,fragment};
})();
if(typeof module!=='undefined' && module.exports) module.exports=Lab408;
