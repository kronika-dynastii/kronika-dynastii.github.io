/** Keep the authenticated library alive while the existing reader owns the viewport. */
export function mountReader(books){
  let view;
  const timing=location.hash==='#pomiar';
  let returnStart;
  if(timing)measureLibrary(books);
  const originalTitle=document.title;
  const base=location.href;
  function close(){
    if(!view)return;
    const {dialog,link,scroll}=view;
    view=null;
    dialog.close();
    dialog.remove();

    document.title=originalTitle;
    const target=link.isConnected?link:books.querySelector('h2 a');
    if(link.isConnected)link.closest('.folio')?.markRead?.();
    target?.focus({preventScroll:true});
    window.scrollTo(0,scroll);
  }
  function returnToShelf(){
    if(!view)return;
    close();
    if(history.state?.kdBook)history.back();
  }
  function open(link){
    if(view)return;
    const dialog=document.createElement('dialog');
    dialog.className="kd-book-shell";
    dialog.setAttribute('aria-label',link.textContent);
    dialog.style.cssText='display:block;position:fixed;inset:0;margin:0;padding:0;border:0;width:100vw;height:100dvh;max-width:none;max-height:none;overflow:hidden;background:#171916';
    const frame=document.createElement('iframe');
    frame.title=link.textContent;
    frame.allowFullscreen=true;
    frame.style.cssText='display:block;width:100%;height:100%;border:0';
    frame.src=link.href;
    dialog.append(frame);
    dialog.addEventListener('cancel',e=>{e.preventDefault();returnToShelf()});
    view={dialog,frame,link,scroll:window.scrollY};
    document.title=link.textContent+' · Kronika Dynastii';

    document.body.append(dialog);
    dialog.showModal();
  }
  function click(e){
    const link=e.target.closest('h2 a');
    if(!link||view||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
    const url=new URL(link.href);
    if(url.origin!==location.origin||url.pathname!==new URL('tom.html',base).pathname)return;
    e.preventDefault();
    history.pushState({kdBook:link.href},'',link.href);
    open(link);
  }
  function pop(){
    const href=history.state?.kdBook;
    if(!href){
      close();
      if(timing && returnStart){
        const start=returnStart;
        returnStart=null;
        requestAnimationFrame(()=>requestAnimationFrame(()=>{
          const out=document.getElementById('kd-timing');
          if(out && complete(books))out.textContent+=' / '+Math.round(performance.timeOrigin+performance.now()-start);
        }));
      }
      return;
    }
    const link=[...books.querySelectorAll('h2 a')].find(a=>a.href===href);
    if(link)open(link);
    else history.replaceState(null,'',base);
  }
  function receive(event){
    if(view && event.origin===location.origin && event.source===view.frame.contentWindow &&
       event.data?.type==='kd:return-library'){
      if(timing)returnStart=event.data.start;
      returnToShelf();
    }
  }
  books.addEventListener('click',click);
  window.addEventListener('popstate',pop);
  window.addEventListener('message',receive);
  return ()=>{
    if(view){close();history.replaceState(null,'',base)}
    books.removeEventListener('click',click);
    window.removeEventListener('popstate',pop);
    window.removeEventListener('message',receive);
  };
}

// Opt-in timing for the three-card regression scenario. No telemetry or storage.
function complete(books){
  const cards=[...books.querySelectorAll('.folio:not([hidden]) .entry-count')];
  return cards.length===3 && cards.every(c=>c.getClientRects().length && /^\d+ /.test(c.textContent));
}
function measureLibrary(books){
  let first;
  const observer=new MutationObserver(()=>{
    if(!complete(books))return;
    first??=Math.round(performance.now());
    if(!books.querySelector('.last small'))return;
    observer.disconnect();
    const out=document.createElement('output');
    out.id='kd-timing';
    out.textContent='Pomiar ms · karty / Firebase / powroty · '+first+' / '+Math.round(performance.now());
    books.after(out);
    const historyPanel=document.createElement('details');
    const title=document.createElement('summary');
    title.textContent='Ostatnie pomiary synchronizacji na tym urządzeniu';
    const rows=document.createElement('ol');
    historyPanel.append(title,rows);
    out.after(historyPanel);
    function showHistory(){
      try {
        const keys=Object.keys(localStorage).filter(k=>k.startsWith('kd.timing.v1.')).sort().reverse();
        rows.replaceChildren();
        for(const key of keys.slice(0,20)){
          const record=JSON.parse(localStorage.getItem(key));
          const row=document.createElement('li');
          row.textContent=new Date(record.started).toLocaleString('pl-PL')+' · '+record.label;
          rows.append(row);
        }
      } catch {}
    }
    showHistory();
    window.addEventListener('kd:timing',showHistory);
    window.addEventListener('storage',e=>{if(e.key?.startsWith('kd.timing.v1.'))showHistory()});
  });
  observer.observe(books,{childList:true,subtree:true});
}
