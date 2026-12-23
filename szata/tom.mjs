const id=new URLSearchParams(location.search).get('kampania');
const status=document.querySelector('#status');
const start=new URL('przyklad/portal-5.4/kronika.html',location.href);
start.searchParams.set('kampania',id);
start.searchParams.set('v','6621');
function bindReturn(){
 if(parent===window)return;
 const link=this.contentDocument?.querySelector('header a[href*="widok=biblioteka"]');
 link?.addEventListener('click',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.button!==0)return;
  e.preventDefault();
  parent.postMessage({type:'kd:return-library',start:this.contentWindow.performance.timeOrigin+e.timeStamp},location.origin);
 });
}
// The default section is already home. A nested #home scrolls past the return link.
start.hash=parent!==window && location.hash==='#home' ? '' : location.hash||'home';
let frame,initial,pending,measure;
function show(data){
 if(!data||String(data.campaign?.public_id??data.campaign?.id)!==id||data.schema!==2)return;
 if((frame||pending) && JSON.stringify(window.currentCampaign)===JSON.stringify(data))return;
 pending?.remove();
 window.currentCampaign=data;
 const fresh=document.createElement('iframe');
 pending=fresh;
 fresh.title='Kronika kampanii';
 fresh.allowFullscreen=true;
 fresh.style.cssText='position:absolute;inset:0;visibility:hidden;pointer-events:none';
 fresh.src=frame?.contentWindow.location.href || start.href;
 const ready=()=>{
  if(pending!==fresh)return;
  const dialog=frame?.contentDocument?.querySelector('dialog[open]');
  if(dialog){
   dialog.addEventListener('close',ready,{once:true});
   const note=dialog.querySelector('#kd-ready')||dialog.ownerDocument.createElement('small');
   note.id='kd-ready';
   note.style.cssText='position:absolute;right:1em;bottom:3em;pointer-events:none;background:#211e19;color:#ffe4ac';
   note.textContent='Raport '+data.players.P1.report_number+' gotowy w tle';
   dialog.append(note);
   if(liveReports.get(id)===data)measure?.(data,'Czytelnia');
   return;
  }
  frame?.remove();
  status.remove();
  frame=fresh;
  pending=null;
  fresh.style.cssText='';
  if(liveReports.get(id)===data)measure?.(data,'Kronika');
 };
 fresh.addEventListener('load',bindReturn);
 fresh.addEventListener('load',()=>{
  const body=fresh.contentDocument?.body;
  if(!body)return;
  const slot=new URL(fresh.src).searchParams.get('slot')==='P2'?'P2':'P1';
  const observer=new MutationObserver(check);
  const timeout=setTimeout(()=>{
   observer.disconnect();
   if(pending!==fresh)return;
   pending=null;
   fresh.remove();
   window.currentCampaign=null;
   status.textContent='Nie udało się załadować kroniki.';
   if(frame){
    status.style.cssText='position:fixed;bottom:0;background:#211e19';
    status.textContent='Nie udało się odświeżyć kroniki. Wyświetlam poprzednią wersję.';
    document.body.append(status);
   }
  },15000);
  function check(){
   if(pending!==fresh){clearTimeout(timeout);observer.disconnect();return}
   if(!body.dataset.ready || body.dataset.ready!==String(data.players[slot]?.report_number))return;
   clearTimeout(timeout);
   observer.disconnect();
   ready();
  }
  observer.observe(body,{attributes:true,attributeFilter:['data-ready']});
  check();
 },{once:true});
 document.body.append(fresh);
}
if(/^(?:[0-9]+|[a-f0-9]{32})$/.test(id)){
 if(new URLSearchParams(location.search).get('private')==='1'){
  window.volumeArchive=Promise.resolve({});
  function privateView(data){
   if(data){show(data);return}
   pending?.remove();frame?.remove();pending=frame=null;
   window.currentCampaign=null;
   status.textContent='Kronika prywatna. Wymagany dostęp właściciela.';
   if(!status.isConnected)document.body.append(status);
  }
  import('../live.mjs?v=private715').then(m=>m.followBook(id,privateView,true)).catch(()=>privateView());
 }else{
 // Older reports have separate books. Prefetch them even on direct links.
 if(/^\d+$/.test(id)||['e5101ed4706d4f109b91f02170d44a21','b12b0d054a26402481b7d1673a0fb194'].includes(id)){
  window.volumeArchive=fetch('data/kampanie/kd/'+id+'/ksiegi.json',{cache:'no-cache',signal:AbortSignal.timeout(6000)})
    .then(r=>r.ok?r.json():null).catch(()=>null);
 }
 fetch('data/kampanie/kd/'+id+'/campaign.json',{cache:'no-store'}).then(r=>r.json()).then(data=>{
  initial=data;
  if(!liveReports.has(id)){recentReports.set(id,data);show(data)}
 }).catch(()=>{status.textContent='Nie udało się odczytać kampanii.'});
 if(/^[a-f0-9]{32}$/.test(id))import('../live.mjs?v=large714').then(m=>{measure=m.measured;return m.followBook(id,data=>show(data||initial))}).catch(()=>console.warn('Tryb lokalny kroniki'));
 }
}else status.textContent='Nieprawidłowy identyfikator kampanii.';
