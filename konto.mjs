import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, updateProfile, signOut } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, collection, onSnapshot } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

const response = await fetch('./firebase-config.json', {cache: 'no-store'});
if (!response.ok) throw new Error('Brak konfiguracji kont');
const app = initializeApp(await response.json());
const auth = getAuth(app);
const db = getFirestore(app);
const shelf = byId('kampanie');
const books = byId('books');
const logout = document.createElement('button');
logout.textContent = 'Wyloguj się';
shelf.append(logout);
logout.onclick = async () => {
  try { await signOut(auth); }
  catch { books.textContent = 'Wylogowanie nie powiodło się. Spróbuj ponownie.'; }
};
let unsubscribe;
let registering = false;
function showLibrary() {
  shelf.scrollIntoView();
  shelf.querySelector('h2').focus();
}
function renderName(user) {
  byId('account-open').textContent = user.displayName || 'Mój profil';
  shelf.querySelector('h2').textContent = user.displayName ? 'Kampanie gracza ' + user.displayName : 'Moje kampanie';
}
onAuthStateChanged(auth, user => {
  unsubscribe?.();
  books.replaceChildren();
  shelf.hidden = !user;
  if (!user) {
    byId('account-open').textContent = 'Zaloguj / Zarejestruj';
    return;
  }
  renderName(user);
  if (!registering && account.open) account.close();
  books.textContent = 'Wczytywanie kampanii…';
  unsubscribe = onSnapshot(collection(db, 'players', user.uid, 'campaigns'), snapshot => {
    if (auth.currentUser?.uid !== user.uid) return;
    books.replaceChildren();
    for (const entry of snapshot.docs) {
      const campaign = KD_LIBRARY.find(item => item.slug === entry.id);
      if (!campaign) continue;
      const link = document.createElement('a');
      link.textContent = campaign.title;
      link.href = 'kronika.html?kampania=' + encodeURIComponent(campaign.slug);
      books.append(link);
    }
    if (!books.childElementCount) books.textContent = 'Nie masz jeszcze przypisanych kampanii.';
  }, () => {
    if (auth.currentUser?.uid === user.uid) books.textContent = 'Nie udało się odczytać biblioteki.';
  });
});
byId('choose').onclick = () => auth.currentUser ? showLibrary() : gate.showModal();
byId('account-open').onclick = event => auth.currentUser ? showLibrary() : openAccount(event.currentTarget);
window.addEventListener('kd-auth-submit', async () => {
  const button = byId('account-submit');
  if (button.disabled) return;
  const email = byId('account-email').value.trim();
  const nickname = byId('nickname').value.trim();
  const secret = password.value;
  registering = mode === 'register';
  if (registering && !nickname) {
    statusText.textContent = 'Wpisz pseudonim.';
    registering = false;
    return;
  }
  button.disabled = true;
  try {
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
  } catch (error) {
    statusText.textContent = error.code === 'auth/weak-password' ? 'Wybierz silniejsze hasło.' : 'Operacja nie powiodła się. Sprawdź dane i spróbuj ponownie.';
  } finally {
    password.value = repeat.value = '';
    button.disabled = false;
    registering = false;
  }
});
window.kdAccountReady = true;
