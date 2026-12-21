import {doc, onSnapshot} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

export function follow(db,id,notify) {
  if (!/^[a-f0-9]{32}$/.test(id)) return ()=>{};
  const ref = doc(db,'liveReports',id);
  let current, stopped=false;
  const receive = snapshot=>{
    if (stopped) return;
    if (!snapshot.exists() || snapshot.metadata.fromCache) return;
    try {
      const row = snapshot.data(), data = JSON.parse(row.payload);
      const n = k=>Number(data.players[k]?.report_number||0);
      if (data.schema!==2 || data.campaign.public_id!==id || n('P1')!==row.p1 ||
          n('P2')!==row.p2 || !Array.isArray(data.events) || !data.players.P1.profile) return;
      if (acceptLive(id,data)) {
        current=data;
        notify(data);
      }
    } catch { console.warn('Pominięto niepoprawny raport Firebase'); }
  };
  const unsubscribe=onSnapshot(ref,{includeMetadataChanges:true},receive,()=>{
    current=null;
    liveReports.delete(id);
  });
  function resume(){
    if (!document.hidden && current && recentReports.get(id)===current) notify(current);
  }
  document.addEventListener('visibilitychange',resume);
  return ()=>{
    stopped=true;
    unsubscribe();
    document.removeEventListener('visibilitychange',resume);
  };
}

export function measured(data,view){
  const n=Number(data.players.P1.report_number);
  const started=data.syncLogMs || data.syncDetectedMs;
  const now=Date.now();
  if (!Number.isSafeInteger(started) || started>now || now-started>300000) return;
  const key='kd.sync.'+view+'.'+data.campaign.public_id;
  const elapsed=((now-started)/1000).toFixed(1);
  const label='Firebase · '+view+' · R'+n+' · '+elapsed+' s od '+(data.syncLogMs?'logu CK3':'wykrycia');
  try {
    if (sessionStorage.getItem(key)?.startsWith(n+'|')) return;
    sessionStorage.setItem(key,n+'|'+label);
  } catch {}
  console.info(label);
  const badge=document.getElementById('kd-sync') || document.createElement('small');
  badge.id='kd-sync';
  badge.textContent=label;
  badge.style.cssText='display:block;text-align:center;padding:6px;color:#dac698;background:#211e19';
  if (!badge.isConnected) document.body.append(badge);
}

export async function followBook(id,refresh) {
  const [{initializeApp,getApps},{getAuth,onAuthStateChanged},{getFirestore}] = await Promise.all([
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js'),
    import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js')
  ]);
  const app = getApps().find(a=>a.name==='[DEFAULT]') ||
    initializeApp(await (await fetch('./firebase-config.json')).json());
  let stop;
  onAuthStateChanged(getAuth(app), user=>{
    if (stop) {
      stop();
      liveReports.delete(id);
      recentReports.delete(id);
      refresh();
    }
    stop = user ? follow(getFirestore(app),id,refresh) : null;
  });
}
