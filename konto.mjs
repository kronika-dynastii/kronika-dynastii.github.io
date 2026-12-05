import { campaignInvitations } from './kampanie-p2.mjs';
import { pairingCode, matchesProfile } from './profil-analyzera.mjs';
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
const settings = byId('profile-settings');
const nicknameInput = byId('settings-name');
const settingsStatus = byId('settings-status');
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) menu.open = false;
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) {
    menu.open = false;
    menu.querySelector('summary').focus();
  }
});
byId('settings-open').onclick = () => {
  if (!auth.currentUser) return;
  menu.open = false;
  nicknameInput.value = auth.currentUser.displayName || '';
  settingsStatus.textContent = '';
  settings.showModal();
  nicknameInput.focus();
};
byId('settings-close').onclick = () => settings.close();
settings.addEventListener('close', () => {
  nicknameInput.value = '';
  if (!menu.hidden) menu.querySelector('summary').focus();
});
byId('settings-form').onsubmit = async event => {
  event.preventDefault();
  const user = auth.currentUser;
  const name = nicknameInput.value.trim();
  if (!user || !name) { settingsStatus.textContent = 'Wpisz pseudonim.'; return; }
  const save = event.currentTarget.querySelector('[type=submit]');
  save.disabled = true;
  try {
    await updateProfile(user, {displayName: name});
    if (auth.currentUser?.uid === user.uid) {
      renderName(user);
      settingsStatus.textContent = 'Zapisano pseudonim.';
    }
  } catch { settingsStatus.textContent = 'Nie udało się zapisać pseudonimu.'; }
  finally { save.disabled = false; }
};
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
let timer;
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
  clearTimeout(timer);
  pairing.textContent = 'Kopiuj kod do Analyzera';
  books.replaceChildren();
  shelf.hidden = true;
  menu.open = false;
  menu.hidden = !user;
  if (settings.open) settings.close();
  const destination = location.hash;
  const profileRoute = ['#profil', '#ustawienia'].includes(destination);
  if (profileRoute) history.replaceState(null, '', location.pathname + location.search);
  if (!user) {
    if (profileRoute && !account.open) openAccount(byId('account-open'));
    byId('account-open').textContent = 'Zaloguj / Zarejestruj';
    return;
  }
  renderName(user);
  if (!registering && account.open) account.close();
  if (destination === '#ustawienia') byId('settings-open').click();
  else if (destination === '#profil') showLibrary();
  books.textContent = 'Wczytywanie kampanii…';
  let shared = new Set();
  let assigned = new Set(), reported = new Set();
  let dbFailed = false, reportFailed = false, dbReady = false, reportsReady = false;
  function render() {
    if (auth.currentUser?.uid !== user.uid) return;
    books.replaceChildren();
    for (const campaign of KD_LIBRARY) {
      if (!shared.has(campaign.slug) && !assigned.has(campaign.slug) && !reported.has(campaign.slug)) continue;
      const link = document.createElement('a');
      link.textContent = campaign.title;
      link.href = 'kronika.html?kampania=' + encodeURIComponent(campaign.slug);
      books.append(link);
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
    if (auth.currentUser?.uid !== user.uid) return;
    let catalog;
    try {
      catalog = await loadCampaignCatalog();
    } catch {
      if (auth.currentUser?.uid === user.uid) {
        reportFailed = true;
        render();
        timer = setTimeout(refreshReports, 60000);
      }
      return;
    }
    const code = await pairingCode(user.uid);
    const results = await Promise.allSettled(catalog.map(async campaign => {
      const response = await fetch(campaign.file, {cache:'no-cache'});
      if (!response.ok) throw new Error('Błąd odczytu raportu');
      const data = await response.json();
      if (data.schema !== 2 || campaignKey(data) !== String(campaign.id)) throw new Error('Inna kampania');
      return matchesProfile(code, data.profile_participants);
    }));
    if (auth.currentUser?.uid !== user.uid) return;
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
    timer = setTimeout(refreshReports, 60000);
  }
  refreshReports();
});
byId('choose').onclick = () => auth.currentUser ? showLibrary() : gate.showModal();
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
