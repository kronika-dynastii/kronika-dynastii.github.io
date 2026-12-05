'use strict';

const KD_LIBRARY = [];

async function loadCampaignCatalog() {
  const response = await fetch('data/katalog.json', {cache: 'no-cache'});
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
