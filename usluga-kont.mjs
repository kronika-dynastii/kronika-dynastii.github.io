export const config = window.kdConfig || fetch('./firebase-config.json', {
  cache:'no-store', signal:AbortSignal.timeout(10000)
}).then(response => {
  if (!response.ok) throw new Error('Brak konfiguracji kont');
  return response.json();
});

export function accountError(error, fallback) {
  switch(['TimeoutError','TypeError'].includes(error?.name) ? 'auth/network-request-failed' : error?.code) {
    case 'auth/network-request-failed':
    case 'auth/timeout':
      return 'Nie udało się połączyć z usługą kont. Sprawdź internet i spróbuj ponownie.';
    case 'auth/too-many-requests': return 'Zbyt wiele prób. Spróbuj ponownie później.';
    case 'auth/weak-password':
    case 'auth/password-does-not-meet-requirements': return 'Wybierz silniejsze hasło.';
    case 'auth/requires-recent-login': return 'Zaloguj się ponownie, aby zmienić hasło.';
    default: return fallback;
  }
}
