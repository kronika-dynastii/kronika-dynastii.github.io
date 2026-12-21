import {getFirestore} from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
import {normalizeCode, startFriends} from './znajomi.mjs?v=3';
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged, updateProfile, EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { friendCode, thumbnail } from './profil-gracza.mjs';
import {config, accountError} from './usluga-kont.mjs?v=66161';
const settings = await config;
const auth = getAuth(initializeApp(settings));
const el = id => document.getElementById(id);
const form = el('profile-editor');
const portrait = el('portrait');
const picker = el('avatar-file');
let currentPhoto = '';
let revision = 0;
let stopFriends;
const fallback = 'logo-kronika-dynastii.png';

const save = form.querySelector('[type=submit]');
const remove = el('remove-avatar'), cancel = el('cancel-avatar');
const secretForm = el('change-password'), panel = el('password-panel');
const result = el('password-result');
let original = '', session = 0;
function preview(photo, message = '') {
  currentPhoto = photo;
  portrait.src = photo || fallback;
  remove.disabled = !photo;
  cancel.hidden = photo === original;
  el('save-result').textContent = message;
}
function resetPicker() {
  revision++;
  picker.value = '';
  save.disabled = false;
}
onAuthStateChanged(auth, async user => {
  stopFriends?.();
  session++;
  form.reset();
  resetPicker();
  picker.disabled = cancel.disabled = el('display-name').disabled = false;
  secretForm.reset();
  secretForm.querySelector('button').disabled = false;
  panel.open = false;
  result.textContent = '';
  original = user?.photoURL || '';
  preview(original);
  el('friend-code').textContent = el('copy-result').textContent = '';
  el('profile-content').hidden = !user;
  el('profile-login').hidden = !!user;
  el('profile-state').textContent = user ? '' : 'Zaloguj się, aby otworzyć swój profil.';
  if (!user) return;
  el('display-name').value = user.displayName || '';
  const token = session;
  const code = await friendCode(user.uid);
  if (token !== session) return;
  el('friend-code').textContent = code;
  stopFriends = startFriends(getFirestore(auth.app), normalizeCode(code), () => user.displayName);
});
remove.onclick = () => {
  resetPicker();
  preview('', original ? 'Zapisz profil, aby usunąć miniaturkę.' : '');
};
cancel.onclick = () => { resetPicker(); preview(original); };
picker.onchange = async () => {
  const file = picker.files[0];
  if (!file) return;
  const token = ++revision;
  save.disabled = true;
  cancel.hidden = false;
  try {
    const photo = await thumbnail(file);
    if (token === revision) preview(photo, 'Podgląd miniaturki. Zapisz profil, aby zatwierdzić zmianę.');
  } catch (error) {
    if (token === revision) {
      picker.value = '';
      preview(original, error.name === 'Error' ? error.message : 'Nie udało się odczytać obrazu.');
    }
  } finally { if (token === revision) save.disabled = false; }
};
form.onsubmit = async event => {
  event.preventDefault();
  const user = auth.currentUser, token = session;
  const name = el('display-name').value.trim();
  if (save.disabled || !user) return;
  if (!name) { el('save-result').textContent = 'Wpisz nazwę gracza.'; return; }
  save.disabled = picker.disabled = remove.disabled = cancel.disabled = el('display-name').disabled = true;
  try {
    if (original && !currentPhoto) {
      // Explicitly remove the stored attribute. A null photoURL may leave it intact.
      const idToken = await user.getIdToken();
      if (token !== session) return;
      const response = await fetch('https://identitytoolkit.googleapis.com/v1/accounts:update?key=' + encodeURIComponent(settings.apiKey), {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({idToken, displayName:name, deleteAttribute:['PHOTO_URL']}),
        signal: AbortSignal.timeout(12000)
      });
      if (!response.ok) throw new Error('profile');
    } else {
      await updateProfile(user, {displayName:name, ...(currentPhoto ? {photoURL:currentPhoto} : {})});
    }
    if (token !== session) return;
    await user.reload();
    if (token !== session) return;
    if ((user.photoURL || '') !== currentPhoto || user.displayName !== name) throw new Error('profile');
    if (token !== session) return;
    el('profile-link').textContent = el('display-name').value = name;
    original = currentPhoto;
    picker.value = '';
    preview(original, 'Profil zapisany.');
  } catch (error) {
    if (token === session) el('save-result').textContent = accountError(error,'Nie udało się zapisać profilu. Spróbuj ponownie.');
  } finally {
    if (token === session) {
      save.disabled = picker.disabled = cancel.disabled = el('display-name').disabled = false;
      remove.disabled = !currentPhoto;
    }
  }
};
panel.ontoggle = () => { if (!panel.open) { secretForm.reset(); result.textContent = ''; } };
secretForm.onsubmit = async event => {
  event.preventDefault();
  const user = auth.currentUser, token = session, button = secretForm.querySelector('button');
  if (!user || button.disabled) return;
  const old = el('old-secret').value, next = el('new-secret').value;
  if (next !== el('confirm-secret').value) { result.textContent = 'Nowe hasła muszą być jednakowe.'; return; }
  if (next === old) { result.textContent = 'Nowe hasło musi różnić się od obecnego.'; return; }
  button.disabled = true;
  result.textContent = 'Trwa zmiana hasła…';
  try {
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, old));
    if (token !== session) return;
    await updatePassword(user, next);
    if (token === session) result.textContent = 'Hasło zostało zmienione.';
  } catch (error) {
    if (token === session) result.textContent = accountError(error,
      ['auth/invalid-credential','auth/wrong-password'].includes(error.code)
        ? 'Sprawdź obecne hasło.' : 'Nie udało się zmienić hasła. Spróbuj ponownie.');
  } finally {
    if (token === session) { secretForm.reset(); button.disabled = false; }
  }
};
el('copy-code').onclick = async () => {
  const code = el('friend-code').textContent;
  if (!code) return;
  try { await navigator.clipboard.writeText(code); el('copy-result').textContent = 'Skopiowano kod znajomego.'; }
  catch { el('copy-result').textContent = 'Zaznacz kod i skopiuj go ręcznie.'; }
};
