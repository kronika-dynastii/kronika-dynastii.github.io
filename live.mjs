import {doc, onSnapshot, getDocFromServer} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

export function follow(db,id,notify,{library=false}={}) {
  if (!/^[a-f0-9]{32}$/.test(id)) return ()=>{};
  const ref = doc(db,'liveReports',id);
  let current, stopped=false, unsubscribe, retry, failures=0, checking=false, lastRead=0;
  const receive = snapshot=>{
    if (stopped) return;
    if (snapshot.metadata.fromCache) return;
    if (!snapshot.exists()) {
      current=null;
      liveReports.delete(id);
      return;
    }
    lastRead=Date.now();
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
  function connect(){
    if (stopped) return;
    clearTimeout(retry);
    unsubscribe?.();
    unsubscribe=onSnapshot(ref,{includeMetadataChanges:true},snapshot=>{
      if (!snapshot.metadata.fromCache) failures=0;
      receive(snapshot);
    },error=>{
      if (stopped) return;
      // Keep the last validated report during transient connection loss.
      if (error.code==='permission-denied') { current=null; liveReports.delete(id); }
      const delay=error.code==='permission-denied' ? 60000 : Math.min(60000,1500*2**Math.min(failures++,6));
      retry=setTimeout(connect,delay);
    });
  }
  connect();
  async function resume(){
    if(stopped || document.hidden) return;
    if (!library && current && recentReports.get(id)===current) notify(current);
    if(checking || Date.now()-lastRead<3000) return;
    checking=true;
    try { receive(await getDocFromServer(ref)); }
    catch { /* The listener retries independently. */ }
    finally { checking=false; }
  }
  window.addEventListener('online',resume);
  window.addEventListener('pageshow',resume);
  window.addEventListener('focus',resume);
  document.addEventListener('visibilitychange',resume);
  return ()=>{
    stopped=true;
    clearTimeout(retry);
    window.removeEventListener('online',resume);
    window.removeEventListener('pageshow',resume);
    window.removeEventListener('focus',resume);
    unsubscribe?.();
    document.removeEventListener('visibilitychange',resume);
  };
}

export function measured(data,view){
  const n=Number(data.players.P1.report_number);
  const started=data.syncReplayMs || data.syncLogMs || data.syncDetectedMs;
  const now=Date.now();
  if (!Number.isSafeInteger(started) || started>now || now-started>300000) return;
  const key='kd.sync.'+view+'.'+data.campaign.public_id+(data.syncReplayMs?'.replay':'');
  const marker=n+'|'+started+'|';
  const elapsed=((now-started)/1000).toFixed(1);
  const label='Firebase · '+view+' · R'+n+' · '+elapsed+' s od '+(data.syncReplayMs?'powtórzenia':data.syncLogMs?'logu CK3':'wykrycia');
  try {
    if (sessionStorage.getItem(key)?.startsWith(marker)) return;
    sessionStorage.setItem(key,marker+label);
  } catch {}
  try {
    // Separate keys prevent simultaneous tabs overwriting each other's results.
    const prefix='kd.timing.v1.';
    const name=prefix+started+'.'+view+'.'+n;
    if(!localStorage.getItem(name)){
      localStorage.setItem(name,JSON.stringify({view,report:n,started,elapsedMs:now-started,label}));
      const old=Object.keys(localStorage).filter(k=>k.startsWith(prefix)).sort().slice(0,-90);
      for(const k of old)localStorage.removeItem(k);
      window.dispatchEvent(new Event('kd:timing'));
    }
  } catch {}
  console.info(label);
  const badge=document.getElementById('kd-sync') || document.createElement('small');
  badge.id='kd-sync';
  badge.textContent=label;
  badge.style.cssText='position:fixed;bottom:0;right:0;z-index:9999;pointer-events:none;display:block;text-align:center;padding:6px;color:#dac698;background:#211e19';
  if (!badge.isConnected) document.body.append(badge);
  setTimeout(()=>{if(badge.textContent===label)badge.remove()},15000);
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
