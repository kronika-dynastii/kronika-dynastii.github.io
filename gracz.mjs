import {getFirestore} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {normalizeCode, startFriends} from './znajomi.mjs?v=3';
import { getApps, initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged, updateProfile } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { friendCode, thumbnail } from './profil-gracza.mjs';
const config = await (await fetch('./firebase-config.json')).json();
const auth = getAuth(getApps()[0] || initializeApp(config));
const el = id => document.getElementById(id);
const form = el('profile-editor');
const portrait = el('portrait');
const picker = el('avatar-file');
let currentPhoto = '';
let revision = 0;
let stopFriends;
const fallback = 'logo-kronika-dynastii.png';

onAuthStateChanged(auth, async user => {
  stopFriends?.();
  revision++;
  form.reset();
  form.querySelector('button').disabled = picker.disabled = false;
  currentPhoto = '';
  portrait.src = fallback;
  el('friend-code').textContent = el('copy-result').textContent = el('save-result').textContent = '';
  el('profile-content').hidden = !user;
  el('profile-login').hidden = !!user;
  el('profile-state').textContent = user ? '' : 'Zaloguj się, aby otworzyć swój profil.';
  if (!user) return;
  el('display-name').value = user.displayName || '';
  currentPhoto = user.photoURL || '';
  portrait.src = currentPhoto || fallback;
  const code = await friendCode(user.uid);
  if (auth.currentUser?.uid !== user.uid) return;
  el('friend-code').textContent = code;
  stopFriends = startFriends(getFirestore(auth.app), normalizeCode(code), () => user.displayName);
});
picker.onchange = async () => {
  const token = ++revision;
  const file = picker.files[0];
  if (!file) return;
  const submit = form.querySelector('button');
  submit.disabled = true;
  try {
    const result = await thumbnail(file);
    if (token !== revision) return;
    currentPhoto = result;
    portrait.src = result;
    el('save-result').textContent = 'Miniatura gotowa do zapisania.';
  } catch (error) {
    if (token === revision) el('save-result').textContent = error.name === 'Error' ? error.message : 'Nie udało się odczytać obrazu.';
  } finally { if (token === revision) submit.disabled = false; }
};
form.onsubmit = async event => {
  event.preventDefault();
  const user = auth.currentUser;
  const name = el('display-name').value.trim();
  if (!user || !name) { el('save-result').textContent = 'Wpisz nazwę gracza.'; return; }
  const submit = form.querySelector('button');
  submit.disabled = picker.disabled = true;
  try {
    await updateProfile(user, {displayName:name, photoURL:currentPhoto || null});
    if (auth.currentUser?.uid !== user.uid) return;
    el('profile-link').textContent = name;
    el('save-result').textContent = 'Profil zapisany.';
  } catch { el('save-result').textContent = 'Nie udało się zapisać profilu. Spróbuj ponownie.'; }
  finally { submit.disabled = picker.disabled = false; }
};
el('copy-code').onclick = async () => {
  const code = el('friend-code').textContent;
  if (!code) return;
  try { await navigator.clipboard.writeText(code); el('copy-result').textContent = 'Skopiowano kod znajomego.'; }
  catch { el('copy-result').textContent = 'Zaznacz kod i skopiuj go ręcznie.'; }
};
