import { access, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const [indexHtml, scriptJs, campaignText] = await Promise.all([
  readFile(resolve(root, 'kronika.html'), 'utf8'),
  readFile(resolve(root, 'script.js'), 'utf8'),
  readFile(resolve(root, 'data/campaign.json'), 'utf8'),
]);

function validateCampaign(text) {
  let campaign;
  try {
    campaign = JSON.parse(text);
  } catch (error) {
    throw new Error(`Eksport kampanii nie jest prawidłowym JSON-em: ${error.message}`);
  }

  assert([1, 2].includes(Number(campaign.schema)), 'Obsługiwane są wyłącznie schema 1 i 2.');
  assert(campaign.campaign && typeof campaign.campaign === 'object', 'Brakuje sekcji campaign.');
  assert(campaign.players && typeof campaign.players === 'object', 'Brakuje sekcji players.');

  const eventIds = new Map();
  const warnings = [];
  for (const player of ['P1', 'P2']) {
    const playerData = campaign.players[player];
    assert(playerData && typeof playerData === 'object', `Brakuje sekcji players.${player}.`);
    assert(playerData.profile && typeof playerData.profile === 'object', `Brakuje players.${player}.profile.`);
    assert(playerData.statistics && typeof playerData.statistics === 'object', `Brakuje players.${player}.statistics.`);
    assert(typeof playerData.report_date === 'string', `Brakuje players.${player}.report_date.`);
    const events = playerData.events;
    assert(Array.isArray(events), `Brakuje tablicy players.${player}.events.`);
    for (const event of events) {
      assert(event && typeof event === 'object', `${player}: wydarzenie nie jest obiektem.`);
      assert(typeof event.event_id === 'string' && event.event_id.length > 0, `${player}: wydarzenie bez event_id.`);
      const scopedId = `${player}:${event.event_id}`;
      const previous = eventIds.get(scopedId);
      if (previous) {
        const sameEvent = previous.date === event.date && previous.type === event.type;
        assert(!sameEvent, `${player}: zduplikowane wydarzenie ${event.event_id} z datą ${event.date}.`);
        warnings.push(`${player}: identyfikator ${event.event_id} występuje dla różnych dat.`);
      } else {
        eventIds.set(scopedId, event);
      }
    }
  }

  for (const [slot, player] of Object.entries(campaign.players)) {
    if (player.report_number) {
      assert(player.profile.character && player.profile.character_id && player.report_date, slot + ': niepełny profil raportu.');
    }
    for (const event of player.events) {
      assert(event.player === slot && campaign.events.some(e => e.player === slot &&
        e.event_id === event.event_id && e.date === event.date), slot + ': niespójna oś wydarzeń.');
    }
    for (const id of Object.keys(player.portraits || {})) {
      assert(/^\d+$/.test(id) && player.portraits[id].startsWith('data:image/jpeg;base64,/9j/'), slot + ': błędny portret.');
    }
  }
  for (const warning of warnings) console.warn(warning);
  return campaign;
}

validateCampaign(campaignText);
const catalog = JSON.parse(await readFile(resolve(root, 'data/katalog.json'), 'utf8'));
assert(new Set(catalog.map(x => x.slug)).size === catalog.length, 'Powtórzony adres kroniki.');
assert(new Set(catalog.map(x => x.file)).size === catalog.length, 'Kroniki współdzielą plik danych.');
for (const entry of catalog) {
  const snapshot = validateCampaign(await readFile(resolve(root, entry.file), 'utf8'));
  assert(String(snapshot.campaign.public_id ?? snapshot.campaign.id) === entry.id, 'Eksport innej kampanii: ' + entry.slug);
}
const loader = await readFile(resolve(root, 'biblioteka.js'), 'utf8');
assert(scriptJs.includes('loadCurrentReport(selectedCampaign)') &&
  loader.includes('campaignKey(data) !== String(id)') && loader.includes('read(file,20000)'), 'Kronika musi pobrać własny eksport.');
assert(/validateAnalyzerExport/.test(scriptJs), 'script.js nie waliduje danych Analyzera.');
assert(/playerDynastyCardMarkup/.test(scriptJs), 'script.js nie renderuje kart dynastii graczy.');

const localAssets = [...indexHtml.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map(([, value]) => value.split(/[?#]/, 1)[0])
  .filter(value => value && !/^(?:https?:|data:|#)/.test(value));

for (const asset of localAssets) {
  await access(resolve(root, asset));
}

console.log('Walidacja PASS: sprawdzono kroniki i zasoby strony.');
