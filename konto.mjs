import {organizeCard} from './szata/library.js';
import { campaignInvitations } from './kampanie-p2.mjs';
import {linkedSlots} from './nazwa-gracza.mjs';
import { pairingCode } from './profil-analyzera.mjs';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, setPersistence, browserLocalPersistence, browserSessionPersistence, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, updateProfile, signOut } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, collection, onSnapshot } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const response = await fetch('./firebase-config.json', {cache: 'no-store'});
if (!response.ok) throw new Error('Brak konfiguracji kont');
const app = initializeApp(await response.json());
const auth = getAuth(app);
const db = getFirestore(app);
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
const pairing = document.createElement('button');
pairing.textContent = 'Kopiuj kod do Analyzera';
shelf.append(pairing);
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
shelf.append(invitations);
let invites;
let unsubscribe;
let stopReports;
let registering = false;
function showLibrary() {
  shelf.hidden = false;
  shelf.scrollIntoView();
  shelf.querySelector('h2').focus();
}
function renderName(user) {
  byId('account-open').textContent = user.displayName || 'Mój profil';
  shelf.querySelector('h2').textContent = user.displayName ? 'Kampanie gracza ' + user.displayName : 'Moje kampanie';
}
onAuthStateChanged(auth, user => {
  invites?.stop();
  unsubscribe?.();
  stopReports?.();
  pairing.textContent = 'Kopiuj kod do Analyzera';
  books.replaceChildren();
  shelf.hidden = true;
  menu.open = false;
  menu.hidden = !user;
  const libraryRoute = new URLSearchParams(location.search).get('widok') === 'biblioteka';
  document.body.classList.toggle('library-view',libraryRoute);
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
  const snapshots = new Map(), linked = new Map();
  let shared = new Set();
  let assigned = new Set(), reported = new Set();
  let dbFailed = false, reportFailed = false, dbReady = false, reportsReady = false;
  function render() {
    if (!active || auth.currentUser?.uid !== user.uid) return;
    books.replaceChildren();
    for (const campaign of KD_LIBRARY) {
      if (!shared.has(campaign.slug) && !assigned.has(campaign.slug) && !reported.has(campaign.slug)) continue;
      const slots=[...(linked.get(campaign.slug)||[])];
      if(shared.has(campaign.slug))slots.push('P2');
      const names=Object.fromEntries(slots.map(slot=>[slot,user.displayName]));
      books.append(organizeCard(campaignCard(campaign,snapshots.get(campaign.slug),names),user.uid,campaign.id,snapshots.get(campaign.slug)));
    }
    if (dbFailed || reportFailed) books.append(' Nie udało się odczytać części biblioteki.');
    else if (!books.childElementCount) books.textContent = dbReady && reportsReady ? 'Nie masz jeszcze przypisanych kampanii.' : 'Wczytywanie kampanii…';
  }
  invites = campaignInvitations(db,user,invitations,values => { shared = values; render(); });
  unsubscribe = onSnapshot(collection(db, 'players', user.uid, 'campaigns'), snapshot => {
    assigned = new Set(snapshot.docs.map(doc => doc.id));
    dbReady = true;
    render();
  }, () => { dbFailed = true; render(); });
  async function refreshReports() {
    if (!active || auth.currentUser?.uid !== user.uid) return;
    let catalog;
    try {
      catalog = await loadCampaignCatalog();
    } catch {
      if (active && auth.currentUser?.uid === user.uid) {
        reportFailed = true;
        render();
      }
      return;
    }
    const code = await pairingCode(user.uid);
    const results = await Promise.allSettled(catalog.map(async campaign => {
      const response = await fetch(campaign.file+'?v='+Date.now(), {cache:'no-store',signal:AbortSignal.timeout(20000)});
      if (!response.ok) throw new Error('Błąd odczytu raportu');
      const data = await response.json();
      if (data.schema !== 2 || campaignKey(data) !== String(campaign.id)) throw new Error('Inna kampania');
      snapshots.set(campaign.slug,data);
      const slots=await linkedSlots(code,data.profile_participants);
      linked.set(campaign.slug,slots);
      return slots.length>0;
    }));
    if (!active || auth.currentUser?.uid !== user.uid) return;
    reportFailed = results.some(result => result.status === 'rejected');
    results.forEach((result, index) => {
      if (result.status === 'fulfilled') {
        const slug = catalog[index].slug;
        if (result.value) reported.add(slug);
        else reported.delete(slug);
      }
    });
    invites.refresh();
    reportsReady = true;
    render();
  }
  const stop = watchReports(() => {
    if (!reportsReady || !shelf.hidden) return refreshReports();
  }, null, true);
  stopReports = () => { active = false; stop(); };
});
byId('choose').onclick = () => auth.currentUser ? location.assign('index.html?widok=biblioteka') : gate.showModal();
byId('account-open').onclick = event => auth.currentUser ? showLibrary() : openAccount(event.currentTarget);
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
    statusText.textContent = error.code === 'auth/weak-password' ? 'Wybierz silniejsze hasło.' : 'Operacja nie powiodła się. Sprawdź dane i spróbuj ponownie.';
  } finally {
    password.value = repeat.value = '';
    button.disabled = false;
    registering = false;
  }
});
window.kdAccountReady = true;
byId('account-submit').disabled = false;
if (account.open) showAccountReadiness();
