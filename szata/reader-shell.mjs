/** Keep the authenticated library alive while the existing reader owns the viewport. */
export function mountReader(books){
  let view;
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
    if(!href){close();return}
    const link=[...books.querySelectorAll('h2 a')].find(a=>a.href===href);
    if(link)open(link);
    else history.replaceState(null,'',base);
  }
  function receive(event){
    if(view && event.origin===location.origin && event.source===view.frame.contentWindow &&
       event.data==='kd:return-library')returnToShelf();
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
