import {pairingCode,matchesProfile} from './profil-analyzera.mjs';
import {friendCode} from './profil-gracza.mjs';

export async function linkedSlots(code, entries) {
  const valid = Array.isArray(entries) ? entries : [];
  const slots = [];
  for (const slot of ['P1','P2']) {
    if (await matchesProfile(code,valid.filter(row=>row?.slot===slot))) slots.push(slot);
  }
  return slots;
}

export async function observePlayer(report,apply) {
  if(report().localOnly)return;
  const sdk='https://www.gstatic.com/firebasejs/13.4.0/firebase-';
  const [app,auth,store,config]=await Promise.all([
    import(sdk+'app.js'),import(sdk+'auth.js'),import(sdk+'firestore.js'),
    fetch(new URL('./firebase-config.json',import.meta.url)).then(r=>r.json())
  ]);
  const instance=app.getApps()[0]||app.initializeApp(config);
  const session=auth.getAuth(instance);
  const db=store.getFirestore(instance);
  let generation=0;
  let listeners=[];
  return auth.onAuthStateChanged(session,async user=>{
    const current=++generation;
    listeners.forEach(stop=>stop());
    listeners=[];
    apply({});
    if (!user?.displayName) return;
    const me=(await friendCode(user.uid)).slice(3).replaceAll('-','').toLowerCase();
    const linked=await linkedSlots(await pairingCode(user.uid),report().participants);
    if(current!==generation)return;
    const names=Object.fromEntries(linked.map(slot=>[slot,user.displayName]));
    apply({...names},user.uid);
    for(const [name,field,slot] of [['campaignHosts','host','P1'],['campaignSeats','recipient','P2']]){
      if(linked.includes(slot))continue;
      const q=store.query(store.collection(db,name),store.where(field,'==',me));
      function update(rows){
        if(current!==generation)return;
        if(rows.some(row=>row.id===report().campaignId && (slot==='P1'||row.data().state==='accepted')))names[slot]=user.displayName;
        else delete names[slot];
        apply({...names},user.uid);
      }
      listeners.push(store.onSnapshot(q,s=>update(s.docs),()=>update([])));
    }
  });
}