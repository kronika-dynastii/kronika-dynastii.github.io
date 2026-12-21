import {doc, onSnapshot} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

export function follow(db,id,notify) {
  if (!/^[a-f0-9]{32}$/.test(id)) return ()=>{};
  return onSnapshot(doc(db,'liveReports',id), snapshot=>{
    if (!snapshot.exists() || snapshot.metadata.fromCache) return;
    try {
      const row = snapshot.data(), data = JSON.parse(row.payload);
      const n = k=>Number(data.players[k]?.report_number||0);
      if (data.schema!==2 || data.campaign.public_id!==id || n('P1')!==row.p1 ||
          n('P2')!==row.p2 || !Array.isArray(data.events) || !data.players.P1.profile) return;
      if (acceptLive(id,data)) notify(data);
    } catch { console.warn('Pominięto niepoprawny raport Firebase'); }
  },()=>liveReports.delete(id));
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
