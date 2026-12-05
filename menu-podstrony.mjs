import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

const config = await fetch('./firebase-config.json');
if (!config.ok) throw new Error('Brak konfiguracji kont');
const auth = getAuth(initializeApp(await config.json()));
const menu = document.getElementById('page-menu');
const profile = document.getElementById('profile-link');
onAuthStateChanged(auth, user => {
  menu.hidden = !user;
  menu.open = false;
  profile.textContent = user ? user.displayName || 'Mój profil' : 'Zaloguj / Zarejestruj';
});
document.getElementById('page-logout').onclick = async () => {
  try { await signOut(auth); profile.focus(); }
  catch { window.alert('Nie udało się wylogować. Spróbuj ponownie.'); }
};
document.addEventListener('click', event => { if (!menu.contains(event.target)) menu.open = false; });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.open) { menu.open = false; menu.querySelector('summary').focus(); }
});
