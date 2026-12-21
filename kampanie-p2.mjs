import { collection, deleteDoc, doc, onSnapshot, query, setDoc, updateDoc, where } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import { friendCode } from './profil-gracza.mjs';

export function campaignInvitations(db, user, panel, renderLibrary) {
  const friends = new Map(), hosts = new Map(), seats = new Map(), stops = [];
  let me, active = true;
  const message = document.createElement('p'), list = document.createElement('div');
  message.setAttribute('role','status');
  panel.replaceChildren(list,message);
  function button(label, action) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = label;
    b.onclick = async () => {
      b.disabled = true;
      try { await action(); }
      catch { if (active) message.textContent = 'Operacja nie powiodła się. Sprawdź dostępność miejsca P2.'; }
      finally { b.disabled = false; }
    };
    return b;
  }
  function draw() {
    list.replaceChildren();
    const shared = new Set(), guests = new Set();
    for (const c of KD_LIBRARY) {
      const id = String(c.id), seat = seats.get(id), host = hosts.get(id);
      const ref = doc(db,'campaignSeats',id);
      const row = document.createElement('p');
      if (seat?.recipient === me && seat.state === 'accepted') {
        shared.add(c.slug);
        guests.add(c.slug);
      }
      if (seat?.recipient === me && seat.state === 'pending') {
        row.append(c.title + ' · Zaproszenie do gry jako P2 ',
          button('Przyjmij', () => updateDoc(ref,{state:'accepted'})),
          button('Odrzuć', () => deleteDoc(ref)));
      } else if (seat?.sender === me) {
        row.textContent = c.title + (seat.state === 'accepted' ? ' · P2 dołączył do kampanii' : ' · Oczekuje na odpowiedź P2');
      } else if (host?.available && friends.size) {
        const select = document.createElement('select');
        select.setAttribute('aria-label','Znajomy do kampanii '+c.title);
        for (const f of friends.values()) {
          if (f.state !== 'accepted') continue;
          const other = f.sender === me;
          select.add(new Option(other ? f.recipientName : f.senderName,other ? f.recipient : f.sender));
        }
        if (select.length) row.append(c.title+' ', select, button('Zaproś jako P2', () =>
          setDoc(ref,{sender:me,recipient:select.value,state:'pending'})));
      }
      if (host) shared.add(c.slug);
      if (row.hasChildNodes()) list.append(row);
    }
    renderLibrary(shared,guests);
  }
  function listen(group, field, map) {
    stops.push(onSnapshot(query(collection(db,group),where(field,'==',me)), snap => {
      if (!active) return;
      for (const change of snap.docChanges()) {
        if (change.type === 'removed') map.delete(change.doc.id);
        else map.set(change.doc.id, change.doc.data());
      }
      draw();
    }, () => { if (active) message.textContent = 'Nie udało się odczytać zaproszeń do kampanii.'; }));
  }
  friendCode(user.uid).then(code => {
    if (!active) return;
    me = code.slice(3).replaceAll('-','').toLowerCase();
    setDoc(doc(db,'campaignHostProfiles',user.uid),{enabled:true}).catch(() => {
      if (active) message.textContent = 'Nie udało się potwierdzić profilu gospodarza.';
    });
    listen('campaignHosts','host',hosts);
    for (const field of ['sender','recipient']) {
      listen('friendships',field,friends); listen('campaignSeats',field,seats);
    }
  });
  return {refresh:draw, stop() { active=false; stops.forEach(fn=>fn()); panel.replaceChildren(); }};
}
