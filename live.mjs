import {doc, onSnapshot, getDocFromServer} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

// Only oversized snapshots use kd-gz1. Bound output before JSON parsing.
export async function expandReport(payload) {
  if (payload.length > 950000) throw Error('payload limit');
  const bytes = Uint8Array.from(atob(payload.slice(7)), c=>c.charCodeAt(0));
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder = new TextDecoder('utf-8',{fatal:true});
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 16*1024*1024) throw Error('report limit');
      chunks.push(decoder.decode(value,{stream:true}));
    }
    chunks.push(decoder.decode());
    return JSON.parse(chunks.join(''));
  } finally {
    await reader.cancel().catch(()=>{});
  }
}

export function follow(db,id,notify,{library=false}={}) {
  if (!/^[a-f0-9]{32}$/.test(id)) return ()=>{};
  const ref = doc(db,'liveReports',id);
  let current, stopped=false, unsubscribe, retry, failures=0, checking=false, lastRead=0;
  let generation=0;
  const receive = async snapshot=>{
    if (stopped) return;
    if (snapshot.metadata.fromCache) return;
    const ticket=++generation;
    if (!snapshot.exists()) {
      current=null;
      liveReports.delete(id);
      return;
    }
    lastRead=Date.now();
    try {
      const row = snapshot.data();
      const data = row.payload.startsWith('kd-gz1:') ? await expandReport(row.payload) : JSON.parse(row.payload);
      if (stopped || ticket!==generation) return;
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
      if (error.code==='permission-denied') { ++generation; current=null; liveReports.delete(id); }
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

export async function readPrivate(id,row){
  if(!/^[a-f0-9]{32}$/.test(id))throw Error('private id');
  const data=row.payload.startsWith('kd-gz1:') ? await expandReport(row.payload) : JSON.parse(row.payload);
  if(data.schema!==2 || data.campaign?.public_id!==id || !data.players?.P1?.profile?.character ||
     !Array.isArray(data.events) || Number(data.players.P1.report_number)!==row.p1 ||
     Number(data.players.P2?.report_number||0)!==row.p2)throw Error('private report');
  return data;
}

export async function followBook(id,refresh,privateOnly=false) {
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
    if(privateOnly){
      refresh();
      if(!user){stop=null;return}
      let ticket=0;
      const off=onSnapshot(doc(getFirestore(app),'players',user.uid,'privateReports',id),
        {includeMetadataChanges:true},async snap=>{
          if(snap.metadata.fromCache)return;
          const version=++ticket;
          let data=null;
          try{if(snap.exists())data=await readPrivate(id,snap.data())}catch{}
          if(version===ticket && getAuth(app).currentUser?.uid===user.uid)refresh(data);
        },()=>{++ticket;refresh()});
      stop=()=>{++ticket;off()};
      return;
    }
    stop = user ? follow(getFirestore(app),id,refresh) : null;
  });
}
