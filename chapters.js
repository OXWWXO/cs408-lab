const loadingChapters=new Map();
function loadChapter(index){
  if(!loadingChapters.has(index)) loadingChapters.set(index,new Promise((resolve,reject)=>{
    const s=document.createElement('script');
    s.src='chapters/'+index+'.js';
    s.onload=()=>{s.remove();resolve()};
    s.onerror=()=>{loadingChapters.delete(index);s.remove();reject(Error('章节加载失败'))};
    document.head.append(s);
  }));
  return loadingChapters.get(index);
}
