'use strict';

const KD_LIBRARY = [];

async function loadCampaignCatalog() {
  const response = await fetch('data/katalog.json?v='+Date.now(), {cache: 'no-store',signal:AbortSignal.timeout(20000)});
  if (!response.ok) throw new Error('Nie udało się pobrać katalogu kampanii.');
  const catalog = await response.json();
  const ids = new Set(), slugs = new Set();
  for (const entry of catalog) {
    if (!/^(?:[0-9]+|[a-f0-9]{32})$/.test(entry.id) ||
        !/^[a-z0-9-]+$/.test(entry.slug) || typeof entry.title !== 'string' ||
        entry.file !== 'data/kampanie/kd/' + entry.id + '/campaign.json' ||
        ids.has(entry.id) || slugs.has(entry.slug)) throw new Error('Nieprawidłowy katalog kampanii.');
    ids.add(entry.id);
    slugs.add(entry.slug);
  }
  KD_LIBRARY.splice(0, KD_LIBRARY.length, ...catalog);
  return catalog;
}

function campaignKey(data) {
  return String(data.campaign.public_id ?? data.campaign.id);
}

function watchReports(refresh, reader, immediate = false) {
  let timer, running = false, stopped = false;
  function schedule() {
    clearTimeout(timer);
    if (!stopped) timer = setTimeout(run, document.hidden ? 60000 : 30000);
  }
  async function run() {
    if (stopped || running) return;
    if (reader?.open) return schedule();
    running = true;
    try { await refresh(); }
    catch (error) { console.warn('Ponowimy odczyt raportu', error); }
    finally { running = false; schedule(); }
  }
  function resume() {
    if (!document.hidden) run();
  }
  window.addEventListener('focus', resume);
  document.addEventListener('visibilitychange', resume);
  reader?.addEventListener('close', run);
  if (immediate) run(); else schedule();
  return () => {
    stopped = true;
    clearTimeout(timer);
    window.removeEventListener('focus', resume);
    document.removeEventListener('visibilitychange', resume);
    reader?.removeEventListener('close', run);
  };
}
