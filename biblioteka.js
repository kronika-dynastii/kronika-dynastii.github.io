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
    if (!stopped) timer = setTimeout(run, document.hidden ? 30000 : 10000);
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

const recentReports = new Map();
async function loadCurrentReport(campaign) {
  const {id,file} = campaign;
  if (!/^(?:[0-9]+|[a-f0-9]{32})$/.test(id) || file !== 'data/kampanie/kd/'+id+'/campaign.json')
    throw Error('Nieprawidłowa ścieżka kampanii');
  const direct = location.hostname === 'kronika-dynastii.github.io';
  const previous = recentReports.get(id);
  async function read(source, timeout) {
    const response = await fetch(source+'?v='+Math.floor(Date.now()/10000), {
      cache:'default', signal:AbortSignal.timeout(timeout)
    });
    if (!response.ok) throw Error('Brak raportu');
    const data = await response.json();
    if (data.schema !== 2 || campaignKey(data) !== String(id) || !data.players)
      throw Error('Nieprawidłowy raport');
    return data;
  }
  if (!direct) return read(file,20000);
  let data;
  try {
    data = await read('https://raw.githubusercontent.com/kronika-dynastii/kronika-dynastii.github.io/main/'+file,5000);
  } catch {
    data = await read(file,10000);
  }
  // An older Pages build must not undo an update already displayed in this tab.
  if (previous) {
    const slots = Object.entries(previous.players);
    const delta = slots.map(([slot,player]) =>
      Number(data.players[slot]?.report_number) - Number(player.report_number));
    if (slots.some(([slot]) => !data.players[slot]) || delta.some(n => n < 0)) return previous;
    if (!delta.some(n => n > 0) && previous.campaign.save_status?.pending === false &&
        data.campaign.save_status?.pending === true) return previous;
  }
  recentReports.set(id,data);
  return data;
}
