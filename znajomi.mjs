import { collection, doc, getDoc, getDocs, onSnapshot, query, setDoc, updateDoc, deleteDoc, where } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

export function normalizeCode(value) {
  const match = /^KD-([A-F0-9]{6})-([A-F0-9]{6})-([A-F0-9]{6})-([A-F0-9]{6})$/i.exec(value.trim());
  return match ? match.slice(1).join('').toLowerCase() : '';
}

export function startFriends(db, me, name) {
  let active = true;
  const subscriptions = [];
  const records = new Map();
  const el = id => document.getElementById(id);
  const form = el('friend-invite');
  const submit = form.querySelector('button');
  const status = text => { if (active) el('friend-status').textContent = text; };
  const displayName = () => name() || 'Gracz';
  const register = () => setDoc(doc(db, 'friendDirectory', me), {name:displayName()});
  const clear = () => ['incoming','outgoing','friends'].forEach(id => el(id).replaceChildren());
  const loaded = new Set();
  let readFailed = false;
  const listState = el('friends-state');
  listState.textContent = 'Wczytywanie listy…';
  const dialog = el('campaign-picker');
  const choice = el('campaign-choice');
  const inviteForm = el('campaign-invite-form');
  const send = inviteForm.querySelector('[type=submit]');
  const feedback = el('campaign-invite-status');
  let generation = 0;
  let recipient = '';
  async function pickCampaign(code, friendName) {
    const current = ++generation;
    recipient = code;
    choice.replaceChildren();
    send.disabled = true;
    el('campaign-recipient').textContent = 'Gracz P2: ' + friendName;
    feedback.textContent = 'Wczytywanie kampanii…';
    dialog.showModal();
    try {
      const [catalog, hosts, seats] = await Promise.all([
        loadCampaignCatalog(),
        getDocs(query(collection(db,'campaignHosts'),where('host','==',me))),
        getDocs(query(collection(db,'campaignSeats'),where('sender','==',me)))
      ]);
      if (!active || current !== generation || !dialog.open) return;
      const available = new Set(hosts.docs.filter(d => d.data().available).map(d => d.id));
      for (const seat of seats.docs) available.delete(seat.id);
      for (const campaign of catalog) {
        if (available.has(String(campaign.id))) choice.add(new Option(campaign.title,campaign.id));
      }
      send.disabled = choice.length === 0;
      feedback.textContent = send.disabled ? 'Nie masz kampanii z wolnym miejscem P2.' : '';
    } catch {
      if (active && current === generation) feedback.textContent = 'Nie udało się wczytać kampanii.';
    }
  }
  el('close-campaign-picker').onclick = () => dialog.close();
  inviteForm.onsubmit = async event => {
    event.preventDefault();
    if (send.disabled || !choice.value) return;
    const current = generation;
    send.disabled = true;
    try {
      await setDoc(doc(db,'campaignSeats',choice.value),{sender:me,recipient,state:'pending'});
      if (active && current === generation) feedback.textContent = 'Wysłano zaproszenie do kampanii.';
    } catch {
      if (active && current === generation) feedback.textContent = 'Nie udało się wysłać zaproszenia. Otwórz ponownie wybór kampanii, aby odświeżyć dostępne miejsca.';
    }
  };
  clear();
  form.reset();
  submit.disabled = true;
  status('Wczytywanie znajomych…');
  function render() {
    clear();
    const accepted = [];
    for (const [id, row] of records) {
      const received = row.recipient === me;
      const item = document.createElement('li');
      item.textContent = received ? row.senderName : row.recipientName;
      if (row.state === 'accepted') {
        const name = item.textContent;
        const invite = document.createElement('button');
        invite.type = 'button';
        invite.textContent = 'Zaproś do kampanii';
        invite.onclick = () => pickCampaign(received ? row.sender : row.recipient,name);
        item.append(' ',invite);
        accepted.push(item);
        continue;
      }
      el(received ? 'incoming' : 'outgoing').append(item);
      if (!received) continue;
      for (const [text, accept] of [['Przyjmij',true],['Odrzuć',false]]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = text;
        button.onclick = async () => {
          item.querySelectorAll('button').forEach(b => b.disabled = true);
          const ref = doc(db,'friendships',id);
          try {
            if (accept) await updateDoc(ref,{state:'accepted'}); else await deleteDoc(ref);
            status(accept ? 'Zaproszenie przyjęte.' : 'Zaproszenie odrzucone.');
          } catch { status('Nie udało się zmienić zaproszenia.'); if (active) render(); }
        };
        item.append(' ',button);
      }
    }
    accepted.sort((a,b) => a.textContent.localeCompare(b.textContent,'pl'));
    el('friends').append(...accepted);
    listState.textContent = readFailed ? 'Nie udało się odczytać całej listy znajomych.'
      : loaded.size < 2 ? 'Wczytywanie listy…'
      : accepted.length ? '' : 'Nie masz jeszcze znajomych.';
  }
  async function connect() {
    try {
      await register();
      if (!active) return;
      submit.disabled = false;
      status('');
    } catch { status('Nie udało się przygotować wysyłania zaproszeń. Odśwież profil, aby spróbować ponownie.'); }
  }
  form.onsubmit = async event => {
    event.preventDefault();
    const recipient = normalizeCode(el('invite-code').value);
    if (!recipient || recipient === me) { status('Wpisz poprawny kod innego gracza.'); return; }
    submit.disabled = true;
    try {
      const other = await getDoc(doc(db,'friendDirectory',recipient));
      if (!active) return;
      if (!other.exists()) { status('Nie znaleziono gracza. Poproś go o otwarcie profilu i sprawdzenie kodu.'); return; }
      await register();
      const id = [me,recipient].sort().join('_');
      if (records.has(id)) { status('Ta osoba jest już na liście znajomych lub zaproszeń.'); return; }
      await setDoc(doc(db,'friendships',id),{sender:me,recipient,senderName:displayName(),recipientName:other.data().name,state:'pending'});
      if (active) form.reset();
      status('Wysłano zaproszenie.');
    } catch { status('Nie udało się wysłać zaproszenia. Sprawdź listę i spróbuj ponownie.'); }
    finally { if (active) submit.disabled = false; }
  };
  for (const field of ['sender','recipient']) {
    const requests = query(collection(db,'friendships'),where(field,'==',me));
    subscriptions.push(onSnapshot(requests, snapshot => {
      if (!active) return;
      for (const change of snapshot.docChanges()) {
        if (change.type === 'removed') records.delete(change.doc.id);
        else records.set(change.doc.id, change.doc.data());
      }
      loaded.add(field);
      render();
    }, () => { if (active) { readFailed = true; render(); } }));
  }
  connect();
  return () => { active = false; if (dialog.open) dialog.close(); inviteForm.onsubmit = null; subscriptions.forEach(stop => stop()); clear(); form.onsubmit = null; submit.disabled = true; };
}
