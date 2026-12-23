/* Only retry startup. Never replay a password change, email or profile write. */
(() => {
  const profile = !!document.getElementById('profile-state');
  const retry = document.getElementById('retry-account');
  let failed = false;
  function failure() {
    failed = true;
    retry.hidden = false;
    if (profile) {
      document.getElementById('profile-state').textContent =
        'Nie udało się połączyć z profilem. Sprawdź połączenie z internetem.';
    } else {
      accountModuleFailed();
      if (!account.open && (new URLSearchParams(location.search).get('widok') === 'biblioteka'
          || ['#profil','#ustawienia'].includes(location.hash))) openAccount(byId('account-open'));
    }
  }
  retry.onclick = () => location.reload();
  window.addEventListener('online', () => { if (failed) location.reload(); });
  const timer = setTimeout(failure, 12000);
  const ready = profile
    ? Promise.all([import('./menu-podstrony.mjs?v=66161'), import('./gracz.mjs?v=66161')])
    : import('./konto.mjs?v=private715');
  ready.then(() => {
    retry.hidden = true;
    if (failed && !profile) showAccountReadiness();
    failed = false;
  }, failure).finally(() => clearTimeout(timer));
})();
