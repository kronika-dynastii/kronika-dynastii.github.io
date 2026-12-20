'use strict';

let campaignData = null;
let analyzerData = null;
let accountLabels = {};
const playerCaption = slot => accountLabels[slot] || 'Gracz '+slot;
const requestedSlug = new URLSearchParams(location.search).get('kampania');
let selectedCampaign;
const ANALYZER_STORAGE_KEY = 'kronikaDynastii.analyzerExport.v2.' + (requestedSlug || '');

const formatNumber = new Intl.NumberFormat('pl-PL');
const formatDecimal = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

async function loadCampaign() {
  try {
    if (!window.KD_CAMPAIGN_DATA) throw new Error('Brakuje pliku data/campaign-data.js');
    campaignData = window.KD_CAMPAIGN_DATA;
    renderAll();
    document.getElementById('loading').hidden = true;
    document.getElementById('app-content').hidden = false;
  } catch (error) {
    document.getElementById('loading').hidden = true;
    const box = document.getElementById('error');
    box.hidden = false;
    box.innerHTML = `<h2>Nie udało się wczytać kampanii</h2><p>Sprawdź, czy wszystkie pliki zostały rozpakowane i zachowano strukturę folderów.</p><small>${escapeHtml(error.message)}</small>`;
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[char]));
}

function panel(title, content, action = '') {
  return `<article class="panel"><div class="panel-title"><h3>${title}</h3>${action ? `<button type="button">${action}</button>` : ''}</div>${content}</article>`;
}

function crest(dynasty) {
  return `<div class="crest ${dynasty.color}">${dynasty.symbol}</div>`;
}

function playerHouseCrest(playerData = {}) {
  const profile = playerData.profile || {};
  const house = String(profile.house || '').trim().toLowerCase();
  const design = playerData.house_crest;
  if (design?.design === 'piast-eagle-red') {
    return '<span class="crest" role="img" aria-label="Herb rodu '+escapeHtml(profile.house || '')+'" style="background:center/cover url(heraldry/piast-eagle-red.png)"></span>';
  }
  let houseCrest = '';
  if (design && /^#[0-9a-f]{6}$/i.test(design.background)) {
    const symbols = ["ce_rurikid", "ce_ordinary_chevron_3", "ce_ordinary_cross_5", "ce_ordinary_cross_4", "ce_ordinary_bend_sinister_5"];
    const mask = symbols.includes(design.emblem) && /^#[0-9a-f]{6}$/i.test(design.foreground)
      ? `<span style="width:100%;height:100%;background:${design.foreground};mask:url(heraldry/${design.emblem}.png) center/contain no-repeat"></span>` : '';
    if (mask || !design.emblem) houseCrest = `<span class="crest" role="img" aria-label="Herb rodu ${escapeHtml(profile.house || '')}" style="background:${design.background}">${mask}</span>`;
  } else if (design === 'rurikid-blue-yellow' || (!Object.hasOwn(playerData, 'house_crest') && ['rurykowicz', 'rurikid'].includes(house))) {
    houseCrest = '<span class="crest" role="img" aria-label="Herb rodu Rurykowicz" style="background:center/cover url(herb-rurykowicz.png)"></span>';
  }
  return houseCrest;
}

function currentRulerProfile(players, slot) {
  const own = players?.[slot];
  const other = players?.[slot === 'P1' ? 'P2' : 'P1'];
  if (own?.profile?.character_id && own.profile.character_id === other?.profile?.character_id &&
      gameDateKey(other.report_date) > gameDateKey(own.report_date)) return other.profile;
  return own?.profile || {};
}

function playerDynastyCardMarkup(playerId, playerData = {}) {
  const profile = playerData.profile || {};
  const statistics = playerData.statistics || {};
  const dynasty = profile.dynasty || `Dynastia · ${playerCaption(playerId)}`;
  const ruler = profile.character || 'Dane władcy pojawią się po wygenerowaniu nowego raportu CK3.';
  const houseCrest = playerHouseCrest(playerData);
  const metrics = [
    ['children_born', 'Dzieci'],
    ['grandchildren_born', 'Wnuki'],
    ['successions', 'Sukcesje'],
    ['wars_won', 'Wygrane wojny'],
    ['titles_gained', 'Zdobyte tytuły'],
    ['titles_created', 'Utworzone tytuły'],
  ];
  return `
    <article class="dynasty-profile-card ${playerId.toLowerCase()}">
      <div class="dynasty-profile-heading">
        ${houseCrest}
        <div><span class="eyebrow">${escapeHtml(playerCaption(playerId))}</span><h2>${escapeHtml(dynasty)}</h2><p>${escapeHtml(ruler)}</p></div>
      </div>
      <dl class="dynasty-profile-details">
        <div><dt>Ród</dt><dd>${escapeHtml(profile.house || '—')}</dd></div>
        <div><dt>Główny tytuł</dt><dd>${escapeHtml(profile.primary_title || '—')}</dd></div>
        <div><dt>Wiara</dt><dd>${escapeHtml(profile.faith || '—')}</dd></div>
        <div><dt>Kultura</dt><dd>${escapeHtml(profile.culture || '—')}</dd></div>
        <div><dt>Stan raportu</dt><dd>${escapeHtml(playerData.report_date || '—')}</dd></div>
      </dl>
      <div class="dynasty-profile-metrics">${metrics.map(([key, label]) => `<div><b>${escapeHtml(statistics[key] ?? 0)}</b><span>${label}</span></div>`).join('')}</div>
    </article>`;
}

function renderAll() {
  const d = campaignData;
  const liveRulerName = currentRulerProfile(analyzerData?.players, 'P1').character;
  const rulerName = liveRulerName || (analyzerData ? playerCaption('P1') : d.ruler.name);
  document.getElementById('ruler-name').textContent = rulerName;
  document.getElementById('ruler-initial').textContent =
    (rulerName.trim().charAt(0) || d.ruler.initial).toUpperCase();
  document.getElementById('view-home').innerHTML = renderHome(d);
  document.getElementById('view-dynasties').innerHTML = renderDynasties(d);
  document.getElementById('view-characters').innerHTML = renderCharacters(d);
  document.getElementById('view-chronicle').innerHTML = renderChronicle(d);
  document.getElementById('view-players').innerHTML = renderPlayersData() + (analyzerData?.players?.P1?.report_number != null
    ? '<details class="panel"><summary>Porównanie raportów P1</summary>' + renderCampaignHome(analyzerData) + '</details>' : '');
  document.getElementById('view-map').innerHTML = renderMap(d);
  document.getElementById('view-wars').innerHTML = renderWars(d);
  document.getElementById('view-downloads').innerHTML = renderDownloads();
  bindDynamicActions();
}

function renderHome(d) {
  if (analyzerData) return renderCampaignHome(analyzerData);
  const recentEvents = d.events.slice(0, 4).map(event => `<div class="event"><span class="dot"></span><time>${event.dateLabel}</time><h4>${event.title}</h4><p>${event.description}</p></div>`).join('');
  const dynasties = d.dynasties.map(item => `<button class="dynasty-card card-link" data-open="dynasties">${crest(item)}<h4>${item.name}</h4><p>${item.head}</p><b>Prestiż ${item.prestige}</b></button>`).join('');
  const characters = d.characters.slice(0, 3).map(item => `<button class="character-card card-link" data-open="characters"><div class="portrait">${item.symbol}</div><h4>${item.name}</h4><p>${item.title}</p><div class="traits">${item.skills.join(' · ')}</div></button>`).join('');
  const wars = d.wars.map(war => `<div><span>${war.name}<small>przeciwko: ${war.opponent}</small></span><b class="${war.score >= 0 ? 'positive' : 'negative'}">${war.score > 0 ? '+' : ''}${war.score}%</b></div>`).join('');
  return `
      <p class="eyebrow">Kampania przykładowa</p><section class="stats-grid">
      <article class="stat-card campaign"><span class="eyebrow">Aktywna kampania</span><div class="campaign-row"><div class="crest red">♔</div><div><h2>${d.campaign.name}</h2><p>${d.campaign.realm}</p></div></div></article>
      <article class="stat-card"><span class="eyebrow">Data rozpoczęcia</span><strong>${d.campaign.startDateLabel}</strong><small>${d.campaign.startDate}</small></article>
      <article class="stat-card"><span class="eyebrow">Aktualny rok</span><strong>${d.campaign.currentYear}</strong><small>${d.campaign.yearsOfHistory} lat historii</small></article>
      <article class="stat-card wide"><span class="eyebrow">Kluczowe statystyki</span><div class="mini-stats"><div><b>${d.stats.prestige}</b><span>Prestiż</span></div><div><b>${d.stats.dynasties}</b><span>Dynastie</span></div><div><b>${d.stats.counties}</b><span>Hrabstwa</span></div><div><b>${d.stats.wars}</b><span>Wojny</span></div></div></article>
    </section>
    <section class="dashboard-grid">
      <article class="panel timeline-panel"><div class="panel-title"><h3>Ostatnie wydarzenia</h3><button data-open="chronicle">Zobacz kronikę</button></div><div class="parchment timeline">${recentEvents}</div></article>
      <article class="panel dynasties-panel"><div class="panel-title"><h3>Dynastie</h3><button data-open="dynasties">Zobacz wszystkie</button></div><div class="dynasty-grid">${dynasties}</div></article>
      <article class="panel map-panel"><div class="panel-title"><h3>Mapa świata</h3><button data-open="map">Otwórz mapę</button></div>${mapMarkup(d)}</article>
      <article class="panel characters-panel"><div class="panel-title"><h3>Wybitne postacie</h3><button data-open="characters">Zobacz wszystkie</button></div><div class="character-grid">${characters}</div></article>
      <article class="panel wars-panel"><div class="panel-title"><h3>Wojny i królestwo</h3><button data-open="wars">Zobacz wszystkie</button></div><div class="war-list">${wars}</div><div class="realm-info"><span>Stolica: ${d.realm.capital}</span><span>Wojska: ${formatNumber.format(d.realm.troops)}</span><span>Dochód: +${formatDecimal.format(d.realm.income)}</span><span>Stabilność: ${d.realm.stability}</span></div></article>
    </section>
    <footer class="footer-panel"><div><h3>Podsumowanie kampanii</h3><p>${d.campaign.summary}</p></div><div class="seal">KD</div></footer>`;
}

const gameMonths = 'stycznia lutego marca kwietnia maja czerwca lipca sierpnia września października listopada grudnia'.split(' ');

function gameDateKey(raw) {
  const match = /^(\d{1,2})\s+(\S+)\s+(\d{1,4})(?:\s+r\.?)?$/u.exec(String(raw || '').trim().toLowerCase());
  if (!match) return null;
  const day = Number(match[1]);
  const month = gameMonths.indexOf(match[2]) + 1;
  const year = Number(match[3]);
  if (!month || !year || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) return null;
  return year * 10000 + month * 100 + day;
}

function renderCampaignHome(data) {
  const player = data.players?.P1 || {};
  const profile = player.profile || {};
  const number = player.report_number;
  const report = ['Raport P1' + (number != null ? ' nr ' + number : ''), player.report_date]
    .filter(Boolean).map(escapeHtml).join(' · ');
  const labels = {children_born:'Narodziny dzieci', grandchildren_born:'Narodziny wnuków',
    successions:'Sukcesje', wars_won:'Wygrane wojny', white_peace:'Białe pokoje',
    titles_gained:'Zdobyte tytuły', titles_created:'Utworzone tytuły',
    faith_changes:'Zmiany wiary', culture_changes:'Zmiany kultury'};
  let changes = 'Brak porównania z poprzednim raportem.';
  const validPair = pair => Array.isArray(pair) && pair.length === 2
    && pair.every(name => typeof name === 'string' && name.trim());
  const hasCultureChange = validPair(player.culture_change);
  const hasTitleChange = validPair(player.primary_title_change);
  if (hasCultureChange || hasTitleChange || (player.changes && typeof player.changes === 'object')) {
    const rows = Object.entries(labels).filter(([key]) => Array.isArray(player.changes?.[key])
      && !(hasCultureChange && key === 'culture_changes'))
      .map(([key, label]) => `<li>${label}: ${player.changes[key].map(escapeHtml).join(' → ')}</li>`);
    if (hasTitleChange) {
      rows.unshift(`<li>Główny tytuł w raporcie: ${player.primary_title_change.map(escapeHtml).join(' → ')}</li>`);
    }
    if (hasCultureChange) {
      rows.unshift(`<li>Kultura władcy: ${player.culture_change.map(escapeHtml).join(' → ')}</li>`);
    }
    changes = rows.length ? `<ul>${rows.join('')}</ul>` : 'Porównane liczniki dynastii bez zmian.';
    if (player.previous_report_date && player.report_date) {
      const numbers = player.previous_report_number != null && number != null
        ? ` nr ${escapeHtml(player.previous_report_number)} i ${escapeHtml(number)}` : '';
      changes += `<p>Porównano raporty${numbers} · ${escapeHtml(player.previous_report_date)} – ${escapeHtml(player.report_date)}</p>`;
    }
  }
  const cutoff = gameDateKey(player.report_date);
  const emptyEvents = cutoff === null ? 'Do porównania wydarzeń potrzebna jest pełna data raportu P1.'
    : `Brak datowanych wydarzeń P1 do ${escapeHtml(player.report_date)} r.`;
  const events = (Array.isArray(data.events) ? data.events : player.events || [])
    .filter(event => event && !event.is_test && (event.player_slot || event.player || 'P1') === 'P1')
    .map(event => ({event, date: gameDateKey(event.date)}))
    .filter(item => cutoff !== null && item.date !== null && item.date <= cutoff)
    .sort((a, b) => b.date - a.date)
    .slice(0, 4).map(({event}) => `<div class="event"><time>${escapeHtml(event.date || '')}</time>
      <h4>${escapeHtml(event.chronicle?.title || event.type_label || event.type || 'Wydarzenie')}</h4>
      <p>${escapeHtml(event.chronicle?.text || '')}</p></div>`).join('');
  return pageHeader('Aktywna kampania', escapeHtml(data.campaign?.name || 'Kampania P1'))
    + panel(escapeHtml(profile.primary_title || playerCaption('P1')),
      `<p>${[profile.character, profile.dynasty].filter(Boolean).map(escapeHtml).join(' · ')}</p>
       <p>${player.report_date || number != null ? report : 'Brak datowanego raportu P1.'}</p>`)
    + panel('Od ostatniego raportu', changes)
    + panel('Ostatnie wydarzenia P1', `<div class="parchment timeline">${events || emptyEvents}</div>
      <button data-open="players">Zobacz dane P1</button>`);
}

function renderDynasties(d) {
  if (analyzerData && analyzerData.players) {
    const cards = ['P1', 'P2'].filter(hasCampaignPlayer)
      .map(playerId => playerDynastyCardMarkup(playerId, analyzerData.players[playerId]))
      .join('');
    return pageHeader('Karty dynastii', 'Rzeczywiste dane z ostatnich raportów CK3.') + `<div class="dynasty-profile-grid">${cards}</div>`;
  }
  const cards = d.dynasties.map(item => `<article class="detail-card dynasty-detail">${crest(item)}<div><span class="eyebrow">Dynastia</span><h2>${item.name}</h2><p><strong>Głowa rodu:</strong> ${item.head}</p><p><strong>Prestiż:</strong> ${item.prestige}</p><blockquote>„${item.motto}”</blockquote></div></article>`).join('');
  return pageHeader('Dynastie', 'Rody, które kształtują losy kampanii.') + `<div class="detail-grid">${cards}</div>`;
}

function renderCharacters(d) {
  const cards = d.characters.map(item => `<article class="detail-card character-detail"><div class="portrait large">${item.symbol}</div><div><span class="eyebrow">${item.dynasty}</span><h2>${item.name}</h2><p>${item.title} · wiek ${item.age}</p><div class="tag-row">${item.traits.map(t => `<span>${t}</span>`).join('')}</div><div class="skill-row">${item.skills.map((v,i) => `<div><b>${v}</b><small>${['Dypl.','Woj.','Zarz.','Intryga','Nauka'][i]}</small></div>`).join('')}</div></div></article>`).join('');
  return pageHeader('Postacie', 'Najważniejsi ludzie zapisani na kartach kroniki.') + `<div class="detail-grid two-columns">${cards}</div>`;
}

function renderChronicle(d) {
  const filters = ['wszystkie','wojna','dynastia','królestwo','narodziny','religia'];
  return pageHeader('Kronika wydarzeń', 'Chronologiczny zapis dziejów kampanii.') + `<div class="filter-bar">${filters.map((f,i) => `<button class="filter-button ${i===0?'active':''}" data-filter="${f}">${f}</button>`).join('')}</div><article class="panel chronicle-full"><div class="parchment timeline" id="chronicle-list">${chronicleEvents(d.events)}</div></article>`;
}

function chronicleEvents(events) {
  return events.map(event => `<div class="event" data-type="${event.type}"><span class="dot ${event.importance}"></span><time>${event.dateLabel}</time><span class="event-type">${event.type}</span><h4>${event.title}</h4><p>${event.description}</p></div>`).join('');
}

function renderMap(d) {
  return pageHeader('Mapa świata', 'Poglądowa mapa polityczna aktualnej kampanii.') + `<article class="panel map-full"><div class="panel-title"><h3>Europa Środkowa</h3><span class="map-date">Stan na ${d.campaign.currentDate}</span></div>${mapMarkup(d, true)}<div class="map-legend">${d.mapRegions.map(region => `<span><i class="legend-color ${region.className}"></i>${region.name}</span>`).join('')}</div></article>`;
}

function mapMarkup(d, full = false) {
  return `<div class="map-placeholder ${full ? 'large-map' : ''}">${d.mapRegions.map(region => `<div class="region ${region.className}">${region.name}</div>`).join('')}</div>`;
}

function renderWars(d) {
  const rows = d.wars.map(war => `<article class="war-card"><div><span class="eyebrow">${war.status}</span><h2>${war.name}</h2><p>Przeciwnik: ${war.opponent}</p></div><div class="war-score ${war.score >= 0 ? 'positive' : 'negative'}">${war.score > 0 ? '+' : ''}${war.score}%<small>wynik wojny</small></div></article>`).join('');
  return pageHeader('Wojny i królestwo', 'Konflikty zbrojne oraz stan domeny monarchy.') + `<div class="wars-layout"><div>${rows}</div>${panel('Informacje o królestwie', `<dl class="realm-list"><div><dt>Forma rządu</dt><dd>${d.realm.government}</dd></div><div><dt>Religia</dt><dd>${d.realm.faith}</dd></div><div><dt>Stolica</dt><dd>${d.realm.capital}</dd></div><div><dt>Wojska</dt><dd>${formatNumber.format(d.realm.troops)}</dd></div><div><dt>Dochód miesięczny</dt><dd>+${formatDecimal.format(d.realm.income)}</dd></div><div><dt>Stabilność</dt><dd>${d.realm.stability}</dd></div></dl>`)}</div>`;
}



async function loadAnalyzerData() {
  const catalog = await loadCampaignCatalog();
  selectedCampaign = catalog.find(entry => entry.slug === requestedSlug);
  if (!selectedCampaign) throw new Error('Nieznana kampania. Wybierz księgę w bibliotece.');
  const response = await fetch(selectedCampaign.file, { cache: 'no-store' });
  if (!response.ok) throw new Error('Nie udało się pobrać kroniki (' + response.status + ').');
  const published = validateAnalyzerExport(await response.json());
  if (campaignKey(published) !== selectedCampaign.id) throw new Error('Eksport należy do innej kampanii.');
  analyzerData = published;
  import('./nazwa-gracza.mjs').then(m=>m.observePlayer(()=>({
    participants:analyzerData.profile_participants,campaignId:String(selectedCampaign.id)
  }),names=>{
    if(JSON.stringify(names)===JSON.stringify(accountLabels))return;
    accountLabels=names;
    if(document.getElementById('loading').hidden)showView(location.hash.slice(1)||'home');
  })).catch(()=>console.warn('Tryb bez nazwy profilu'));
  analyzerData.__source = 'public';
  document.title = selectedCampaign.title + ' · Kronika Dynastii';
}

function validateAnalyzerExport(data) {
  if (!data || typeof data !== 'object') throw new Error('Plik nie zawiera obiektu JSON.');
  if (![1, 2].includes(Number(data.schema))) throw new Error('Nieobsługiwany schemat eksportu. Obsługiwane są schema = 1 oraz schema = 2.');
  if (!data.campaign || !data.players) throw new Error('Brakuje sekcji campaign lub players.');
  for (const player of ['P1', 'P2']) {
    if (!data.players[player] || !Array.isArray(data.players[player].events)) {
      throw new Error(`Brakuje listy wydarzeń gracza ${player}.`);
    }
  }
  return data;
}

function analyzerEventDescription(event) {
  const attrs = event.attributes || {};
  const ignored = new Set(['schema', 'mod', 'category', 'test_package']);
  const details = Object.entries(attrs)
    .filter(([key, value]) => !ignored.has(key) && value !== '' && value !== null && value !== undefined)
    .slice(0, 6)
    .map(([key, value]) => `${escapeHtml(key)}: ${escapeHtml(value)}`)
    .join(' · ');
  return details || (event.is_test ? 'Wydarzenie z pakietu testowego.' : 'Wydarzenie zapisane przez Kronika Analyzer.');
}

function playerEventsMarkup(playerId, events) {
  if (!events.length) return '<div class="empty-player-state">Brak wydarzeń tego gracza.</div>';
  const sorted = [...events].sort((a, b) => {
    const ak = [a.year || 0, a.month || 0, a.day || 0];
    const bk = [b.year || 0, b.month || 0, b.day || 0];
    return bk[0]-ak[0] || bk[1]-ak[1] || bk[2]-ak[2];
  });
  return sorted.map(event => `
    <article class="player-event">
      <div class="player-event-meta">
        <span class="player-badge ${playerId.toLowerCase()}">${playerId}</span>
        <time>${escapeHtml(event.date || `${event.year || '—'}`)}</time>
        <span>${escapeHtml(event.category_label || event.category || 'Inne')}</span>
        ${event.is_test ? '<span class="test-badge">TEST</span>' : ''}
      </div>
      <h4>${escapeHtml(event.type_label || event.type || 'Wydarzenie')}</h4>
      <p>${analyzerEventDescription(event)}</p>
      <small>ID: ${escapeHtml(event.event_id || 'brak')}</small>
    </article>`).join('');
}

function renderPlayersData() {
  if (!analyzerData) {
    return pageHeader('Dane P1/P2', 'Import eksportu JSON z programu Kronika Analyzer.') + `
      <section class="import-panel panel">
        <div class="import-dropzone">
          <div class="import-symbol">⇧</div>
          <h3>Wczytaj eksport kampanii</h3>
          <p>Wybierz plik JSON utworzony przez Kronika Analyzer. Dane zostaną zapisane w tej przeglądarce.</p>
          <label class="download-button import-button">Wybierz plik JSON<input id="analyzer-file-input" type="file" accept="application/json,.json" hidden></label>
        </div>
        <div id="import-message" class="import-message" aria-live="polite"></div>
      </section>
      <aside class="security-note"><strong>Etap testowy</strong><p>Ta wersja zapisuje kampanię lokalnie w przeglądarce. Publikację wspólną dla P1 i P2 dodamy w kolejnym etapie przez internetową bazę danych.</p></aside>`;
  }

  const campaign = analyzerData.campaign || {};
  const p1Data = analyzerData.players.P1 || {};
  const p2Data = analyzerData.players.P2 || {};
  const p1 = p1Data.events || [];
  const p2 = p2Data.events || [];
  const total = p1.length + p2.length;
  const isPublic = analyzerData.__source === 'public';
  return pageHeader(hasCampaignPlayer('P2')?'Dane P1/P2':'Dane P1', isPublic ? 'Wspólne dane kampanii opublikowane na stronie.' : 'Lokalny podgląd eksportu z Kronika Analyzer.') + `
    <aside class="security-note"><strong>${isPublic ? 'Dane publiczne' : 'Podgląd lokalny'}</strong><p>${isPublic ? 'Te same wydarzenia widzą P1 i P2. Aktualizacja następuje automatycznie po opublikowaniu raportu tej kampanii przez Kronika Analyzer.' : 'Ten import jest widoczny tylko w tej przeglądarce i nie zmienia publicznej strony.'}</p></aside>
    <section class="player-summary-grid">
      <article class="stat-card campaign"><span class="eyebrow">Kampania</span><strong>${escapeHtml(campaign.name || 'Bez nazwy')}</strong><small>ID: ${escapeHtml(campaign.id ?? '—')}</small></article>
      <article class="stat-card"><span class="eyebrow">${escapeHtml(playerCaption('P1'))}</span><strong>${p1.length}</strong><small>wydarzeń</small></article>
      ${hasCampaignPlayer('P2') ? `<article class="stat-card"><span class="eyebrow">${escapeHtml(playerCaption('P2'))}</span><strong>${p2.length}</strong><small>wydarzeń</small></article>` : ''}
      <article class="stat-card"><span class="eyebrow">Łącznie</span><strong>${total}</strong><small>ostatni import: ${escapeHtml(campaign.last_import_at || '—')}</small></article>
    </section>
    <div class="player-toolbar">
      <label class="download-button import-button">Podgląd lokalnego JSON<input id="analyzer-file-input" type="file" accept="application/json,.json" hidden></label>
      <a class="download-button secondary" href="aktualizator.html">Przygotuj aktualizację strony</a>
      ${isPublic ? '' : '<button id="clear-analyzer-data" class="danger-button" type="button">Usuń podgląd lokalny</button>'}
    </div>
    <div id="import-message" class="import-message" aria-live="polite"></div>
    <section class="players-columns">
      <article class="panel player-panel"><div class="panel-title"><h3>${escapeHtml(playerCaption('P1'))}</h3><span>${p1.length} wydarzeń</span></div>${playerDynastyCardMarkup('P1', p1Data)}<div class="player-events">${playerEventsMarkup('P1', p1)}</div></article>
      ${hasCampaignPlayer('P2') ? `<article class="panel player-panel"><div class="panel-title"><h3>${escapeHtml(playerCaption('P2'))}</h3><span>${p2.length} wydarzeń</span></div>${playerDynastyCardMarkup('P2', p2Data)}<div class="player-events">${playerEventsMarkup('P2', p2)}</div></article>` : ''}
    </section>`;
}

async function importAnalyzerFile(file) {
  const message = document.getElementById('import-message');
  try {
    if (!file) return;
    const text = await file.text();
    const parsed = validateAnalyzerExport(JSON.parse(text));
    if (campaignKey(parsed) !== selectedCampaign.id) throw new Error('Wybierz eksport tej kampanii.');
    localStorage.setItem(ANALYZER_STORAGE_KEY, JSON.stringify(parsed));
    analyzerData = parsed;
    analyzerData.__source = 'local';
    renderAll();
    showView('players');
  } catch (error) {
    if (message) {
      message.textContent = `Nie udało się wczytać pliku: ${error.message}`;
      message.className = 'import-message error';
    }
  }
}

function renderDownloads() {
  const analyzerHash = 'ec96872a458103eedc97a553a6450280263156198ca9939f2321c417a1ffcc35';
  const modHash = '619bfc3ced7290a61f6e42605a30ec4012f90977d39aa8dfde918e7da4fbde4e';
  return pageHeader('Pobierz', 'Oficjalne pliki projektu Kronika Dynastii.') + `
    <section class="download-grid">
      <article class="download-card featured">
        <div class="download-icon">KA</div>
        <div class="download-content">
          <span class="release-badge beta">Wersja beta</span>
          <h2>Kronika Analyzer</h2>
          <p class="version-line">Wersja 0.1-beta · Windows x64</p>
          <p>Program automatycznie odczytuje raporty i wydarzenia z moda, zarządza kampaniami oraz eksportuje dane do JSON.</p>
          <ul>
            <li>Instalator Windows</li>
            <li>Instalacja dla bieżącego użytkownika</li>
            <li>Opcjonalny skrót na pulpicie</li>
            <li>Nie wymaga Pythona ani Inno Setup</li>
          </ul>
          <a class="download-button" href="downloads/KronikaAnalyzer_Setup_0.1-beta.exe" download>Pobierz Analyzer 0.1 beta</a>
          <details class="checksum"><summary>SHA-256</summary><code>${analyzerHash}</code></details>
          <a class="download-button secondary" href="downloads/KronikaAnalyzer_Setup_1.0.1.exe" download>Pobierz Analyzer 1.0.1 (wersja stabilna)</a>
          <a class="download-button secondary" href="downloads/KronikaAnalyzer_Setup_1.3.0-test14.exe" download>Pobierz Analyzer 1.3.0-test14 (wersja testowa)</a>
        </div>
      </article>

      <article class="download-card">
        <div class="download-icon mod">KD</div>
        <div class="download-content">
          <span class="release-badge beta">Wersja beta</span>
          <h2>Kronika Dynastii — mod CK3</h2>
          <p class="version-line">Wersja 0.12.0-a · Crusader Kings III</p>
          <p>Mod eksportuje raporty i wydarzenia P1/P2 do pliku debug.log, który jest odczytywany przez Kronika Analyzer.</p>
          <ul>
            <li>Rejestracja graczy P1 i P2</li>
            <li>Wydarzenia dynastyczne, wojenne i terytorialne</li>
            <li>Zmiany wiary, kultury i tytułów</li>
            <li>Pakiet zawiera instrukcję instalacji</li>
          </ul>
          <a class="download-button secondary" href="downloads/Kronika_Dynastii_v0.12.0-a_PACZKA_PUBLIKACYJNA.zip" download>Pobierz mod</a>
          <details class="checksum"><summary>SHA-256</summary><code>${modHash}</code></details>
        </div>
      </article>
    </section>

    <section class="install-guide">
      <article class="panel">
        <div class="panel-title"><h3>Instalacja Analyzera</h3></div>
        <ol>
          <li>Pobierz i uruchom instalator.</li>
          <li>Wybierz folder instalacji.</li>
          <li>Opcjonalnie utwórz skrót na pulpicie.</li>
          <li>Po instalacji uruchom Kronika Analyzer.</li>
        </ol>
      </article>
      <article class="panel">
        <div class="panel-title"><h3>Instalacja moda</h3></div>
        <ol>
          <li>Rozpakuj pobraną paczkę.</li>
          <li>Uruchom instalator moda z paczki albo skopiuj pliki ręcznie.</li>
          <li>Włącz „Kronika Dynastii - Rdzeń” w launcherze Paradox.</li>
          <li>Obaj gracze muszą używać tej samej wersji moda.</li>
        </ol>
      </article>
    </section>

    <aside class="security-note">
      <strong>Weryfikacja pobrania</strong>
      <p>Sumy SHA-256 pozwalają sprawdzić, czy pliki nie zostały zmienione. Nie wyłączaj programu antywirusowego podczas instalacji.</p>
    </aside>`;
}

function pageHeader(title, subtitle) {
  return `<header class="page-header"><span class="eyebrow">Archiwum kampanii</span><h2>${title}</h2><p>${subtitle}</p></header>`;
}

function hasCampaignPlayer(slot){
  const player=analyzerData?.players?.[slot];
  return !analyzerData || Boolean(player?.profile?.character || player?.report_number || player?.events?.length);
}
function showView(viewName) {
  document.querySelectorAll('.view').forEach(view => view.classList.toggle('active', view.id === `view-${viewName}`));
  document.querySelectorAll('.nav-tabs [data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === viewName));
  window.location.hash = viewName === 'home' ? '' : viewName;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function bindDynamicActions() {
  document.querySelectorAll('[data-open]').forEach(button => button.addEventListener('click', () => showView(button.dataset.open)));
  document.querySelectorAll('.filter-button').forEach(button => button.addEventListener('click', () => {
    document.querySelectorAll('.filter-button').forEach(item => item.classList.remove('active'));
    button.classList.add('active');
    const filter = button.dataset.filter;
    document.querySelectorAll('#chronicle-list .event').forEach(event => event.hidden = filter !== 'wszystkie' && event.dataset.type !== filter);
  }));
  const analyzerInput = document.getElementById('analyzer-file-input');
  if (analyzerInput) analyzerInput.addEventListener('change', event => importAnalyzerFile(event.target.files[0]));
  const clearButton = document.getElementById('clear-analyzer-data');
  if (clearButton) clearButton.addEventListener('click', () => {
    localStorage.removeItem(ANALYZER_STORAGE_KEY);
    location.reload();
  });
}

document.querySelectorAll('.nav-tabs [data-view]').forEach(button => button.addEventListener('click', () => showView(button.dataset.view)));
document.querySelector('.mobile-menu').addEventListener('click', () => document.querySelector('.nav-tabs').classList.toggle('open'));
window.addEventListener('hashchange', () => showView(location.hash.slice(1) || 'home'));

loadAnalyzerData().then(loadCampaign).then(() => showView(location.hash.slice(1) || 'home')).catch(error => {
  document.getElementById('loading').hidden = true;
  const box = document.getElementById('error');
  box.hidden = false;
  box.textContent = error.message;
});
