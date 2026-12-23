import {organizeCard} from './szata/library.js?v=6621';
import {mountReader} from './szata/reader-shell.mjs?v=6179';
import {projectCard} from './szata/project-card.mjs';
import {validCard,fetchCards,cached,remember} from './szata/cards.mjs?v=6175';
import { campaignInvitations } from './kampanie-p2.mjs?v=slots77';
import {linkedSlots} from './nazwa-gracza.mjs';
import { pairingCode } from './profil-analyzera.mjs';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { sendPasswordResetEmail, getAuth, setPersistence, browserLocalPersistence, browserSessionPersistence, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, updateProfile, signOut } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, collection, onSnapshot } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

import {config, accountError} from './usluga-kont.mjs?v=6175';
const auth = window.kdSession ? await window.kdSession : getAuth(initializeApp(await config));
const db = getFirestore(auth.app);
const shelf = byId('kampanie');
const books = byId('books');
const logout = byId('logout');
const menu = byId('profile-menu');
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) menu.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});
logout.onclick = async () => {
  try { await signOut(auth); }
  catch { books.textContent = 'Wylogowanie nie powiodło się. Spróbuj ponownie.'; }
};
const pairing = byId('reset');
pairing.textContent = 'Kopiuj kod do Analyzera';

pairing.onclick = async () => {
  const user = auth.currentUser;
  if (!user) return;
  const code = await pairingCode(user.uid);
  if (auth.currentUser?.uid !== user.uid) return;
  try {
    await navigator.clipboard.writeText(code);
    pairing.textContent = 'Skopiowano kod do Analyzera';
  } catch {
    window.prompt('Skopiuj kod do Analyzera', code);
  }
};
const invitations = document.createElement('section');
shelf.querySelector('footer').before(invitations);
let invites;
let unsubscribe;
let stopReports;
let registering = false;
function showLibrary() {
  shelf.hidden = false;
  shelf.scrollIntoView();
  libraryLayout(true);shelf.querySelector('h1').focus({preventScroll:true});window.scrollTo(0,0);
}
function renderName(user) {
  byId('account-open').textContent = user.displayName || 'Mój profil';
  shelf.querySelector(':scope > small').textContent = user.displayName ? 'Kampanie gracza ' + user.displayName : 'Moje kampanie';
}
let initialCatalog = window.kdCatalogStart;
delete window.kdCatalogStart;
onAuthStateChanged(auth, user => {
  let startup = initialCatalog;
  let earlyCards=window.kdCardsStart;
  delete window.kdCardsStart;
  if(!user) remember(null);
  initialCatalog = null;
  invites?.stop();
  unsubscribe?.();
  stopReports?.();
  recentReports.clear();
  liveReports.clear();
  pairing.textContent = 'Kopiuj kod do Analyzera';
  books.replaceChildren();
  shelf.hidden = true;
  menu.open = false;
  menu.hidden = !user;
  const libraryRoute = new URLSearchParams(location.search).get('widok') === 'biblioteka';
  libraryLayout(false);
  const destination = location.hash;
  const profileRoute = ['#profil', '#ustawienia'].includes(destination);
  if (profileRoute) history.replaceState(null, '', location.pathname + location.search);
  if (!user) {
    if ((profileRoute || libraryRoute) && !account.open) openAccount(byId('account-open'));
    byId('account-open').textContent = 'Zaloguj / Zarejestruj';
    return;
  }
  renderName(user);
  if (!registering && account.open) account.close();
  if (destination === '#ustawienia') location.replace('profil.html');
  else if (destination === '#profil' || libraryRoute) showLibrary();
  books.textContent = 'Wczytywanie kampanii…';
  let active = true;
  const disposeReader=mountReader(books);
  const archives = new Map();
  let activeCatalog = [];
  // Keep the authenticated projection in memory for this session only.
  const liveCards=new WeakMap();
  const rendered=new Map();
  let privateCards=new Map(), privateVersion=0, privateFailed=false;
  const validSession=()=>active && auth.currentUser?.uid===user.uid;
  const codeReady=pairingCode(user.uid);
  const saved=libraryRoute && cached(user.uid);
  let current=false;
  async function restore(){
    if(!saved)return;
    const code=await codeReady;
    const rows=await Promise.all(saved.catalog.map(async c=>{
      const data=saved.cards[c.id];
      if(!validCard(data,c.id))return;
      const slots=await linkedSlots(code,data.profile_participants);
      if(slots.length)return {c,data,slots};
    }));
    if(current||!validSession())return;
    activeCatalog=saved.catalog;
    for(const row of rows.filter(Boolean)){
      snapshots.set(row.c.slug,row.data);
      linked.set(row.c.slug,row.slots);
      reported.add(row.c.slug);
    }
    render();
  }
  const streams = new Map();
  const snapshots = new Map(), linked = new Map();
  let shared = new Set(), guests = new Set();
  let assigned = new Set(), reported = new Set();
  let dbFailed = false, reportFailed = false, dbReady = false, reportsReady = false;
  function render() {
    if (!active || auth.currentUser?.uid !== user.uid) return;
    const visible=[];
    for (const campaign of activeCatalog) {
      if(privateCards.has(campaign.id))continue;
      if (!shared.has(campaign.slug) && !assigned.has(campaign.slug) && !reported.has(campaign.slug)) continue;
      const slots=[...(linked.get(campaign.slug)||[])];
      if(guests.has(campaign.slug))slots.push('P2');
      const names=Object.fromEntries(slots.map(slot=>[slot,user.displayName]));
      const data=snapshots.get(campaign.slug);
      const key=JSON.stringify([campaign.title,campaign.slug,names,!!data&&liveReports.get(campaign.id)===data]);
      const old=rendered.get(campaign.id);
      if(old && old.key===key && old.data===data && !old.card.querySelector('.badge')?.textContent.includes('niedostępne')){
        visible.push(old.card);
        continue;
      }
      const card=organizeCard(campaignCard(campaign,liveCards.get(data) || data,names),user.uid,campaign.id,liveCards.get(data) || data,archives);
      if(data && liveReports.get(campaign.id)===data){
        const source=document.createElement('small');
        source.textContent='Firebase · raport '+data.players.P1.report_number;
        card.querySelector('.last').append(' · ',source);
      }
      rendered.set(campaign.id,{card,data,key});
      visible.push(card);
    }
    for(const card of privateCards.values())visible.push(card);
    const keep=new Set(visible);
    for(const [id,value] of rendered)if(!keep.has(value.card))rendered.delete(id);
    for(const child of [...books.childNodes])if(!keep.has(child))child.remove();
    visible.forEach((card,i)=>{
      if(books.children[i]!==card)books.insertBefore(card,books.children[i]||null);
    });
    if (privateFailed) books.append(' Nie udało się odczytać prywatnych kampanii.');
    if (dbFailed || reportFailed) books.append(' Nie udało się odczytać części biblioteki.');
    else if (!books.childElementCount) books.textContent = dbReady && reportsReady ? 'Nie masz jeszcze przypisanych kampanii.' : 'Wczytywanie kampanii…';
  }
  restore().catch(()=>{});
  invites = campaignInvitations(db,user,invitations,(values,accepted=new Set()) => { shared = values; guests = accepted; render(); });
  unsubscribe = onSnapshot(collection(db, 'players', user.uid, 'campaigns'), snapshot => {
    assigned = new Set(snapshot.docs.map(doc => doc.id));
    dbFailed = false; dbReady = true;
    render();
  }, () => { dbFailed = true; render(); });
  const stopPrivate=onSnapshot(collection(db,'players',user.uid,'privateReports'),{includeMetadataChanges:true},async snapshot=>{
    if(snapshot.metadata?.fromCache || !validSession())return;
    const ticket=++privateVersion;
    const rows=await Promise.allSettled(snapshot.docs.map(async entry=>{
      const {readPrivate}=await import('./live.mjs?v=private715');
      const report=await readPrivate(entry.id,entry.data());
      const name=report.campaign.name;
      const title=typeof name==='string' && name.trim() ? name : 'Kronika prywatna';
      const projection=projectCard(entry.id,report);
      const link=campaignCard({title,slug:entry.id},projection,{P1:user.displayName});
      const card=organizeCard(link,user.uid,entry.id,projection,archives);
      const target=card.querySelector('h2 a');
      target.href='tom.html?kampania='+entry.id+'&private=1#home';
      card.querySelector('.last').append(' · Prywatna');
      return [entry.id,card];
    }));
    if(ticket!==privateVersion || !validSession())return;
    privateCards=new Map(rows.filter(r=>r.status==='fulfilled').map(r=>r.value));
    privateFailed=privateCards.size!==rows.length;
    render();
  },()=>{
    if(!validSession())return;
    ++privateVersion;
    privateCards.clear();
    privateFailed=true;
    render();
  });
  async function refreshReports() {
    if (!active || auth.currentUser?.uid !== user.uid) return;
    let catalog,cards;
    try {
      const early = startup;
      startup = null;
      const cardsReady=earlyCards || fetchCards(current);
      earlyCards=null;
      [catalog,cards]=await Promise.all([loadCampaignCatalog(early,current),cardsReady]);
      if (!active || auth.currentUser?.uid !== user.uid) return;
    } catch {
      if (active && auth.currentUser?.uid === user.uid) {
        reportFailed = true;
        render();
      }
      return;
    }
    const code=await codeReady;
    if(!validSession())return;
    if(!current){
      current=true;
      reported.clear();
      linked.clear();
      snapshots.clear();
    }
    activeCatalog=catalog;
    const results = await Promise.allSettled(catalog.map(async campaign => {
      async function display(data) {
        if (!active || auth.currentUser?.uid !== user.uid) return false;
        snapshots.set(campaign.slug,recentReports.get(campaign.id) || data);
        const slots=await linkedSlots(code,data.profile_participants);
        if (!active || auth.currentUser?.uid !== user.uid) return false;
        linked.set(campaign.slug,slots);
        if (!slots.includes('P1') && streams.has(campaign.id)) {
          streams.get(campaign.id)();
          streams.delete(campaign.id);
        }
        // Do not wait for unrelated campaigns before displaying a verified card.
        if (slots.length) reported.add(campaign.slug);
        else reported.delete(campaign.slug);
        if ((!reportsReady || !rendered.has(campaign.id)) && (slots.length || shared.has(campaign.slug) || assigned.has(campaign.slug)))
          render();
        if (slots.includes('P1') && !streams.has(campaign.id) && active) {
          streams.set(campaign.id,()=>{});
          import('./live.mjs?v=large714').then(({follow,measured})=>{
            if (!active || !streams.has(campaign.id)) return;
            streams.set(campaign.id,follow(db,campaign.id,report=>{
              if (!active || auth.currentUser?.uid!==user.uid) return;
              reported.add(campaign.slug);
              if(report.schema===2 && Object.values(report.players).every(p=>!p.profile?.character || p.volumes?.length)){
                const card=projectCard(campaign.id,report);
                if(validCard(card,campaign.id)){
                  liveCards.set(report,card);
                  measured(report,'Katalog');
                }
              }
              snapshots.set(campaign.slug,report);
              render();
              if (books.querySelector('a[href*="'+campaign.id+'"]') && reported.has(campaign.slug))
                measured(report,'Biblioteka');
            },{library:true}));
          }).catch(()=>streams.delete(campaign.id));
        }
        return slots.length>0;
      }
      let compact=cards[campaign.id];
      if(validCard(compact,campaign.id)){
        const previous=recentReports.get(campaign.id);
        if(previous?.summary && JSON.stringify(previous)===JSON.stringify(compact))compact=previous;
        const live=liveReports.get(campaign.id);
        const useLive=live && Object.keys(compact.players).every(slot=>
          live.players[slot] && reportOrder(live,slot)>=reportOrder(compact,slot));
        if(!useLive && (!previous || Object.keys(previous.players).filter(k=>previous.players[k].profile?.character)
            .every(k=>compact.players[k] && reportOrder(compact,k)>=reportOrder(previous,k))))
          recentReports.set(campaign.id,compact);
        return display(compact);
      }
      let first, matched;
      const data = await loadCurrentReport(campaign, snapshots.has(campaign.slug) ? null : async candidate => {
        matched = await display(candidate);
        first = candidate;
      });
      return data === first ? matched : display(data);
    }));
    if (!active || auth.currentUser?.uid !== user.uid) return;
    const mine=catalog.filter(c=>reported.has(c.slug)&&validCard(cards[c.id],c.id));
    if(results.every(r=>r.status==="fulfilled"))remember(user.uid,mine,Object.fromEntries(mine.map(c=>[c.id,cards[c.id]])));
    reportFailed = results.some((result,i) => result.status === 'rejected' &&
      !snapshots.has(catalog[i].slug) && (assigned.has(catalog[i].slug) ||
      shared.has(catalog[i].slug) || reported.has(catalog[i].slug)));
    const incomplete = results.some(result=>result.status==='rejected');
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        const slug = catalog[index].slug;
        if (result.value) reported.add(slug);
        else reported.delete(slug);
      }
    });
    invites.refresh();
    reportsReady = !incomplete;
    render();
  }
  const stop = watchReports(() => {
    if (!reportsReady || !shelf.hidden) return refreshReports();
  }, null, true, 4000);
  stopReports = () => { active = false; stopPrivate(); privateCards.clear(); disposeReader(); stop(); for (const close of streams.values()) close(); };
});
byId('choose').onclick = () => auth.currentUser ? location.assign('index.html?widok=biblioteka') : gate.showModal();
byId('account-open').onclick = event => auth.currentUser ? showLibrary() : openAccount(event.currentTarget);
const forgot = byId('forgot-password');
forgot.disabled = false;
forgot.onclick = async () => {
  const input = byId('account-email');
  if (mode !== 'login' || !input.reportValidity() || byId('account-submit').disabled) return;
  const email = input.value.trim();
  const success = 'Jeśli konto istnieje, otrzymasz e-mail z linkiem do zmiany hasła. Sprawdź też spam.';
  forgot.disabled = byId('account-submit').disabled = true;
  statusText.textContent = 'Wysyłanie prośby…';
  let message = success;
  try { await sendPasswordResetEmail(auth, email); }
  catch (error) {
    if (error.code !== 'auth/user-not-found')
      message = accountError(error, 'Nie udało się wysłać prośby. Spróbuj ponownie.');
  } finally {
    forgot.disabled = byId('account-submit').disabled = false;
    if (account.open && mode === 'login' && input.value.trim() === email) statusText.textContent = message;
  }
};
window.addEventListener('kd-auth-submit', async () => {
  const button = byId('account-submit');
  if (button.disabled) return;
  const email = byId('account-email').value.trim();
  const nickname = byId('nickname').value.trim();
  const secret = password.value;
  const remember = byId('remember-session').checked;
  registering = mode === 'register';
  if (registering && !nickname) {
    statusText.textContent = 'Wpisz pseudonim.';
    registering = false;
    return;
  }
  button.disabled = true;
  try {
    await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
    if (registering) {
      const {user} = await createUserWithEmailAndPassword(auth, email, secret);
      try { await updateProfile(user, {displayName: nickname}); }
      catch { statusText.textContent = 'Konto utworzone, ale zapis pseudonimu się nie powiódł.'; return; }
      renderName(user);
    } else {
      await signInWithEmailAndPassword(auth, email, secret);
    }
    if (account.open) account.close();
    showLibrary();
    if (remember && window.PasswordCredential && navigator.credentials?.store) {
      const credential = new PasswordCredential({id: email, password: secret});
      navigator.credentials.store(credential).catch(() => {});
    }
  } catch (error) {
    statusText.textContent = accountError(error, 'Operacja nie powiodła się. Sprawdź dane i spróbuj ponownie.');
  } finally {
    password.value = repeat.value = '';
    button.disabled = false;
    registering = false;
  }
});
window.kdAccountReady = true;
byId('account-submit').disabled = false;
if (account.open) showAccountReadiness();
