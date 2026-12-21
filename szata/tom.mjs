const id=new URLSearchParams(location.search).get('kampania');
const status=document.querySelector('#status');
const start=new URL('przyklad/portal-5.4/kronika.html',location.href);
start.searchParams.set('kampania',id);
start.searchParams.set('v','6171');
start.hash=location.hash||'home';
let frame,initial,queued;
function show(data){
 if(!data||String(data.campaign?.public_id??data.campaign?.id)!==id||data.schema!==2)return;
 const doc=frame?.contentDocument;
 const dialog=doc?.querySelector('dialog[open]');
 if(dialog){
  if(!queued)dialog.addEventListener('close',()=>{const next=queued;queued=null;show(next)},{once:true});
  queued=data;
  return;
 }
 if(frame && JSON.stringify(window.currentCampaign)===JSON.stringify(data))return;
 window.currentCampaign=data;
 if(!frame){
  frame=document.createElement('iframe');
  frame.title='Kronika kampanii';
  frame.allowFullscreen=true;
  frame.src=start.href;
  status.replaceWith(frame);
  }else{
  const fresh=frame.cloneNode(false);
  fresh.src=frame.contentWindow.location.href;
  frame.replaceWith(fresh);
  frame=fresh;
 }
}
if(/^(?:10|[a-f0-9]{32})$/.test(id)){
 // Only the two historical chronicles use an external volume archive.
 if(id==='10'||id==='e5101ed4706d4f109b91f02170d44a21'){
  window.volumeArchive=fetch('data/kampanie/kd/'+id+'/ksiegi.json',{cache:'no-cache',signal:AbortSignal.timeout(12000)})
   .then(r=>r.ok?r.json():null).catch(()=>null);
 }
 fetch('data/kampanie/kd/'+id+'/campaign.json',{cache:'no-store'}).then(r=>r.json()).then(data=>{
  initial=data;
  if(!liveReports.has(id)){recentReports.set(id,data);show(data)}
 }).catch(()=>{status.textContent='Nie udało się odczytać kampanii.'});
 if(id!=='10')import('../live.mjs').then(m=>m.followBook(id,data=>show(data||initial))).catch(()=>console.warn('Tryb lokalny kroniki'));
}else status.textContent='Nieprawidłowy identyfikator kampanii.';
