'use strict';

const KD_LIBRARY = [];

async function loadCampaignCatalog(initial = null, background = false) {
  let early = initial && await initial;
  // A new campaign is committed before the Pages deployment finishes.
  if(background && location.hostname==='kronika-dynastii.github.io'){
    try {
      early=await fetch('https://raw.githubusercontent.com/kronika-dynastii/kronika-dynastii.github.io/main/data/katalog.json?v='+Math.floor(Date.now()/4000),
        {cache:'no-store',signal:AbortSignal.timeout(2500)});
    } catch { early=null; }
  }
  const response = early?.ok ? early : await fetch('data/katalog.json?v='+Date.now(), {cache: 'no-store',signal:AbortSignal.timeout(20000)});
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

function watchReports(refresh, reader, immediate = false, interval = 10000) {
  let timer, running = false, stopped = false;
  function schedule() {
    clearTimeout(timer);
    if (!stopped) timer = setTimeout(run, document.hidden ? 30000 : interval);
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
const liveReports = new Map();
// Sort the legacy "26+" counter after 26 and before 27 without changing the report.
function reportOrder(data,slot) {
  const raw=data.players[slot]?.report_number ?? 0;
  if (typeof raw !== 'string' && typeof raw !== 'number') return NaN;
  const match=/^(\d+)(_plus)?$/.exec(String(raw));
  if (!match || !Number.isSafeInteger(Number(match[1]))) return NaN;
  return Number(match[1]) + (match[2] ? 0.5 : 0);
}
function acceptLive(id,data) {
  const previous = recentReports.get(id);
  const number = reportOrder;
  if (Object.keys(data.players).some(k=>!Number.isFinite(number(data,k)))) return false;
  if (previous && Object.keys(previous.players).some(k=>!data.players[k] ||
      number(data,k)<number(previous,k))) return false;
  if (previous && previous.campaign.save_status?.pending===false &&
      data.campaign.save_status?.pending && !Object.keys(data.players).some(k=>number(data,k)>number(previous,k))) return false;
  liveReports.set(id,data);
  recentReports.set(id,data);
  return true;
}
async function loadCurrentReport(campaign, preview) {
  const {id,file} = campaign;
  if (!/^(?:[0-9]+|[a-f0-9]{32})$/.test(id) || file !== 'data/kampanie/kd/'+id+'/campaign.json')
    throw Error('Nieprawidłowa ścieżka kampanii');
  const direct = location.hostname === 'kronika-dynastii.github.io';
  const started = performance.now();
  async function read(source, timeout, retry=false) {
    const response = await fetch(source+(retry?'':'?v='+Math.floor(Date.now()/10000)), {
      cache:retry?'force-cache':'default', signal:AbortSignal.timeout(timeout)
    });
    if (!response.ok) throw Error('Brak raportu');
    const data = await response.json();
    if (data.schema !== 2 || campaignKey(data) !== String(id) || !data.players)
      throw Error('Nieprawidłowy raport');
    return data;
  }
  const sources = [direct ? read(file, 6000) : read(file,20000)];
  if (direct) sources.push(read('https://raw.githubusercontent.com/kronika-dynastii/kronika-dynastii.github.io/main/'+file, 5000));
  const settled = Promise.allSettled(sources);
  if (direct && preview && !recentReports.has(id)) {
    // Let the library verify ownership while the other mirror is in flight.
    // Keep the normal final comparison, including the latest Firebase snapshot.
    const first = await Promise.any(sources.map(async source => {
      const data = await source;
      const slots = Object.keys(data.players);
      if (!slots.length || slots.some(k => !Number.isFinite(reportOrder(data,k))))
        throw Error('Nieprawidłowa numeracja raportu');
      return data;
    })).catch(()=>null);
    if (first && !recentReports.has(id)) {
      // A late Firebase snapshot must not roll back an already visible report.
      recentReports.set(id, first);
      await preview(first);
    }
  }
  let results = await settled;
  // A stale CDN edge must not erase a valid legacy multiplayer report.
  if (!recentReports.has(id) && results.every(r=>r.status==='rejected')) {
    results = await Promise.allSettled([read(file,12000,true)]);
  }
  // Read after awaiting to guard against a slower, overlapping refresh.
  const previous = recentReports.get(id);
  let best = previous;
  for (const result of results) {
    if (result.status !== 'fulfilled') continue;
    const candidate = result.value;
    const slots = Object.keys(candidate.players);
    const number = reportOrder;
    if (!slots.length || slots.some(k => !Number.isFinite(number(candidate,k)))) continue;
    if (best) {
      const before = Object.keys(best.players);
      if (before.some(k => !candidate.players[k] || number(candidate,k)<number(best,k))) continue;
      const newer = slots.some(k => !best.players[k] || number(candidate,k)>number(best,k));
      if (!newer) {
        if (best === liveReports.get(id) && best.campaign.save_status?.pending !== true) continue;
        const pending = d => d.campaign.save_status?.pending;
        if (pending(best) === false && pending(candidate) !== false) continue;
        if (best !== previous && !(pending(best) !== false && pending(candidate) === false)) continue;
      }
    }
    best = candidate;
  }
  if (!best) throw Error('Brak poprawnego raportu');
  recentReports.set(id,best);
  if (previous && Object.keys(best.players).some(k =>
      best.players[k].report_number !== previous.players[k]?.report_number)) {
    console.info('KD · nowy raport', Object.values(best.players).map(p=>p.report_number),
      new Date().toISOString(), Math.round(performance.now()-started), 'ms odczytu');
  }
  return best;
}
