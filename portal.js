'use strict';
const legacyViews = ['home','dynasties','characters','chronicle','players','wars','map','downloads'];
if (legacyViews.includes(location.hash.slice(1))) location.replace('kronika.html?kampania=slezanie' + location.hash);
loadCampaignCatalog().then(catalog => {
  for (const entry of catalog) {
    const link = document.createElement('a');
    link.className = 'book';
    link.href = 'kronika.html?kampania=' + entry.slug;
    const text = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = entry.title;
    const meta = document.createElement('p');
    meta.className = 'meta';
    const open = document.createElement('span');
    open.className = 'open';
    open.textContent = 'Otwórz kronikę →';
    text.append(title, meta, open);
    link.append(text);
    document.getElementById('books').append(link);
    fetch(entry.file, {cache:'no-store'}).then(response => {
      if (!response.ok) throw new Error();
      return response.json();
    }).then(data => {
      if (campaignKey(data) !== entry.id) throw new Error('Niezgodny identyfikator kampanii');
      const player = data.players.P1;
      meta.textContent = [player.profile.character, player.report_date].filter(Boolean).join(' · ');
      const portrait = player.portraits?.[player.profile.character_id];
      if (typeof portrait === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(portrait)) {
        const img = document.createElement('img'); img.alt = ''; img.src = portrait; link.append(img);
      }
    }).catch(() => {meta.textContent = 'Dane kampanii chwilowo niedostępne';});
  }
}).catch(() => { document.getElementById('books').textContent = 'Nie udało się pobrać katalogu kampanii.'; });
