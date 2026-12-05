function rolePortrait(slot, reportedName, exampleName, image) {
  if (reportedName) return '<p><strong>'+slot+'</strong> · '+escapeHtml(reportedName)+'</p>';
  return '<div class="kd-pair kd-role"><figure><img src="'+image+'" width="384" height="512" alt=""><figcaption><small>'+slot+' · Postać przykładowa</small>'+exampleName+'</figcaption></figure></div>';
}
function reportPortrait(player, id) {
  const image = player.portraits?.[id];
  return typeof image === 'string' && image.length < 540000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(image)
    ? '<img src="'+image+'" width="292" height="390" alt="">' : '';
}
function renderHome(sample) {
  const live = analyzerData;
  const player = live?.players?.P1 || {};
  const profile = currentRulerProfile(live?.players, 'P1');
  const paragraph = value => '<p>' + escapeHtml(value) + '</p>';
  const entries = live
    ? (live.events || Object.values(live.players).flatMap(slot => slot.events || []))
        .filter(event => event && !event.is_test && gameDateKey(event.date) !== null)
        .sort((a, b) => gameDateKey(b.date) - gameDateKey(a.date))
        .map(event => [event.date, event.chronicle?.title || event.type_label || event.type, event.chronicle?.text])
    : sample.events.map(event => [event.dateLabel, event.title, event.description]);
  const timeline = entries.slice(0, 4).map(([date, title, description]) =>
    '<div class="event"><time>' + escapeHtml(date) + '</time><h4>' + escapeHtml(title || 'Wydarzenie') +
    '</h4>' + (description ? paragraph(description) : '') + '</div>').join('');
  const head = live ? (profile.dynasty_head || 'Brak danych w raporcie P1') : sample.dynasties[0]?.head;
  const heir = live ? (profile.heir || 'Brak danych w raporcie P1') : sample.ruler.heir;
  const wars = live ? (live.campaign?.active_wars ?? player.active_wars) : sample.wars;
  const warText = Array.isArray(wars)
    ? wars.map(war => {
        if (typeof war === 'string' || !war?.start_date) return paragraph(typeof war === 'string' ? war : war?.name || '');
        const battle = war.last_battle;
        const details = [['Atakujący', war.attacker], ['Obrońca', war.defender], ['Początek wojny', war.start_date], ['Stan zapisu', war.as_of],
          ['Zwycięzca ostatniej bitwy', battle?.winner], ['Straty w ostatniej bitwie', battle ? 'Atakujący: '+battle.attacker_losses+' · Obrońca: '+battle.defender_losses : '']]
          .filter(([, value]) => value).map(([label, value]) => '<div><dt>' + label + '</dt><dd>' + escapeHtml(value) + '</dd></div>').join('');
        return '<h4>' + escapeHtml(war.name) + '</h4><dl class="realm-list">' + details + '</dl>';
      }).join('') || paragraph('Brak aktywnych wojen.')
    : paragraph('Brak listy aktualnych wojen w raporcie.');
  const realm = live
    ? [['Dynastia', profile.dynasty], ['Ród', profile.house], ['Główny tytuł', profile.primary_title], ['Wiara władcy', profile.faith], ['Kultura władcy', profile.culture]]
    : [['Królestwo', sample.campaign.realm], ['Stolica', sample.realm.capital], ['Forma rządu', sample.realm.government]];
  const rows = realm.filter(([, value]) => value).map(([label, value]) =>
    '<div><dt>' + label + '</dt><dd>' + escapeHtml(value) + '</dd></div>').join('');
  const ruler = live
    ? '<figure>'+reportPortrait(player, profile.character_id)+'<figcaption><small>P1 · Władca</small><strong>' +
      escapeHtml(profile.character || 'Brak imienia w raporcie') + '</strong></figcaption></figure>'
    : '<figure><img src="portret-p1.jpg" width="768" height="1024" alt=""><figcaption><small>P1 · Postać przykładowa</small>Aldona Wysocka</figcaption></figure>';
  const second = live?.players?.P2 || {};
  const secondProfile = currentRulerProfile(live?.players, 'P2');
  function secondImage(id) {
    return id ? reportPortrait(second, id) || reportPortrait(player, id) : '';
  }
  function secondRole(field, example, image) {
    if (!live) return rolePortrait('P2', '', example, image);
    const name = secondProfile[field] || 'Brak danych w raporcie P2';
    return '<div class="kd-pair kd-role"><figure>' + secondImage(secondProfile[field + '_id']) +
      '<figcaption><small>P2</small>' + escapeHtml(name) + '</figcaption></figure></div>';
  }
  const secondRuler = live
    ? '<figure>' + secondImage(secondProfile.character_id) + '<figcaption><small>P2 · Władca</small><strong>' +
      escapeHtml(secondProfile.character || 'Brak danych w raporcie P2') + '</strong></figcaption></figure>'
    : '<figure><img src="portret-p2.jpg" width="768" height="1024" alt=""><figcaption><small>P2 · Postać przykładowa</small>Milena Jeziorańska</figcaption></figure>';
  const portraits = '<section class="kd-leads"><h3>Główne postacie</h3><div class="kd-pair">' + ruler + secondRuler + '</div></section>';
  return pageHeader(live ? 'Aktywna kampania' : 'Kampania przykładowa', escapeHtml((live || sample).campaign.name)).replace('</header>', portraits + '</header>')
    + panel('Aktualna głowa dynastii', (reportPortrait(player, profile.dynasty_head_id) ? '<div class="kd-pair kd-role"><figure>'+reportPortrait(player, profile.dynasty_head_id)+'<figcaption><small>P1</small>'+escapeHtml(head)+'</figcaption></figure></div>' : rolePortrait('P1', head, 'Aldona Wysocka', 'portret-p1.jpg'))
      + secondRole('dynasty_head', 'Milena Jeziorańska', 'portret-p2.jpg'))
    + panel('Dziedzic', (reportPortrait(player, profile.heir_id) ? '<div class="kd-pair kd-role"><figure>'+reportPortrait(player, profile.heir_id)+'<figcaption><small>P1</small>'+escapeHtml(heir)+'</figcaption></figure></div>' : rolePortrait('P1', heir, 'Kazimierz Wysocki', 'portret-dziedzic.jpg'))
      + secondRole('heir', 'Sambor Jeziorański', 'portret-dziedzic-p2.jpg'))
    + panel('Najnowsze wydarzenia', '<div class="parchment timeline">' + (timeline || 'Brak datowanych wydarzeń.') + '</div>')
    + panel('Aktualne wojny', warText)
    + panel('Informacje o królestwie', rows ? '<dl class="realm-list">' + rows + '</dl>' : paragraph('Brak informacji o królestwie w raporcie.'));
}
const exampleTrees = {
  P1: {name:'Wysoccy',members:[
    {id:'a',name:'Aldona Wysocka',portrait:'portret-p1.jpg'},
    {id:'b',name:'Mirosław Wysocki',portrait:'rod-miroslaw.jpg'},
    {id:'c',name:'Dobrawa Wysocka',parents:['a','b'],portrait:'rod-dobrawa.jpg'},
    {id:'d',name:'Kazimierz Wysocki',parents:['a','b'],portrait:'portret-dziedzic.jpg'},
    {id:'e',name:'Helena Wysocka',parents:['c'],portrait:'rod-helena.jpg'},
    {id:'f',name:'Witold Wysocki',parents:['c'],portrait:'rod-witold.jpg'},
    {id:'g',name:'Anna Wysocka',parents:['d'],portrait:'rod-anna.jpg'}
  ]},
  P2: {name:'Jeziorańscy',members:[
    {id:'a',name:'Milena Jeziorańska',portrait:'portret-p2.jpg'},
    {id:'b',name:'Bogdan Ostrowski',portrait:'rod-bogdan.jpg'},
    {id:'c',name:'Sambor Jeziorański',parents:['a'],portrait:'portret-dziedzic-p2.jpg'},
    {id:'d',name:'Radomiła Jeziorańska',parents:['b'],portrait:'rod-radomila.jpg'},
    {id:'e',name:'Ludmiła Jeziorańska',parents:['c','d'],portrait:'rod-ludmila.jpg'}
  ]}
};
let selectedTree = 'P1';
function selectedFamilyTree() {
  const slot = selectedTree;
  const saved = analyzerData?.players?.[slot]?.genealogy || analyzerData?.genealogy?.[slot]
    || (slot === 'P1' ? analyzerData?.genealogy : null);
  if (!analyzerData) return renderFamilyTree(slot, exampleTrees[slot], true);
  if (!Array.isArray(saved?.members) || !saved.members.length) {
    return pageHeader('Drzewo genealogiczne '+slot, 'Brak genealogii dla tego gracza w danych kampanii.');
  }
  return renderFamilyTree(slot, saved, false);
}
function renderCharacters() {
  const switches = ['P1','P2'].map(slot =>
    '<button type="button" aria-controls="kd-tree" data-tree="'+slot+'" aria-pressed="'+(slot===selectedTree)+'">'+slot+'</button>').join('');
  return '<div class="tree-switch" role="group" aria-label="Wybór gracza">'+switches+'</div><div id="kd-tree">'+selectedFamilyTree()+'</div>';
}
document.getElementById('view-characters').addEventListener('click', event => {
  const button = event.target.closest('button[data-tree]');
  if (!button || button.dataset.tree === selectedTree) return;
  selectedTree = button.dataset.tree;
  const view = event.currentTarget;
  for (const item of view.querySelectorAll('button[data-tree]')) {
    item.setAttribute('aria-pressed', String(item === button));
  }
  view.querySelector('#kd-tree').innerHTML = selectedFamilyTree();
});
const ck3TreeNames = new Map([
  ['CirzpisL_awa', 'Cirzpisława'],
  ['GrzymisL_awa', 'Grzymisława'],
  ['PrzybyczeS_C_', 'Przybycześć'],
  ['SlezasL_aw', 'Slezasław'],
  ['WacL_aw', 'Wacław']
]);

function renderFamilyTree(slot, tree, demo) {
  const members = tree.members;
  const people = new Map(members.map(person => [String(person.id), person]));
  const parents = new Map();
  const children = new Map();
  const remaining = new Map();
  const depths = new Map();
  const queue = [];
  for (const [id, person] of people) {
    const ids = [...new Set((person.parents || []).map(String))].filter(key => people.has(key));
    parents.set(id, ids);
    remaining.set(id, ids.length);
    depths.set(id, 0);
    if (!ids.length) queue.push(id);
    for (const key of ids) {
      if (!children.has(key)) children.set(key, []);
      children.get(key).push(id);
    }
  }
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    for (const child of children.get(id) || []) {
      depths.set(child, Math.max(depths.get(child), depths.get(id) + 1));
      remaining.set(child, remaining.get(child) - 1);
      if (!remaining.get(child)) queue.push(child);
    }
  }
  const header = pageHeader('Drzewo genealogiczne '+slot, escapeHtml(tree.name || 'Dynastia kampanii') + (demo ? ' · genealogia przykładowa' : ''));
  if (queue.length !== people.size) return header + panel('Błąd genealogii', 'Powiązania rodziców i dzieci tworzą cykl.');
  const levels = [];
  for (const id of queue) (levels[depths.get(id)] ||= []).push(id);
  const width = Math.max(...levels.map(level => level.length)) * 200;
  const height = levels.length * 208;
  const positions = new Map();
  levels.forEach((level, row) => level.forEach((id, i) =>
    positions.set(id, {x:(width-level.length*200)/2 + i*200 + 100, y:row*208+12})));
  const lines = [];
  const cards = [];
  for (const [id, person] of people) {
    const {x,y} = positions.get(id);
    const names = parents.get(id).map(key => {
      const start = positions.get(key);
      const mid = y - 25;
      lines.push('<path d="M'+start.x+' '+(start.y+154)+' C'+start.x+' '+mid+' '+x+' '+mid+' '+x+' '+y+'"/>');
      const name = people.get(key).name;
      return ck3TreeNames.get(name) ?? name;
    });
    const details = names.length ? 'Rodzice: ' + names.join(', ') : 'Brak wskazanych rodziców';
    const image = person.portrait ? '<img loading="lazy" src="'+escapeHtml(person.portrait)+'" alt="">' :
      (demo ? '' : reportPortrait(analyzerData.players[slot] || {}, id) ||
        reportPortrait(analyzerData.players[slot === 'P1' ? 'P2' : 'P1'] || {}, id) ||
        (analyzerData.campaign?.name === 'Kampania Ruryka' && id === '50634' &&
         person.birth === '867.10.25' && parents.get(id).includes('17480')
          ? '<img loading="lazy" src="bjorn-50634.jpg" alt="Portret Björna z CK3">' : ''));
    cards.push('<li style="left:'+(x-90)+'px;top:'+y+'px" title="'+escapeHtml(details)+'">'+image+'<strong>'+escapeHtml(ck3TreeNames.get(person.name) ?? (person.name || 'Nieznana osoba'))+'</strong><span>Pokolenie '+(depths.get(id)+1)+'</span><span class="tree-reader">'+escapeHtml(details)+'</span></li>');
  }
  const note = demo ? '<p>Obecny raport kampanii nie zawiera genealogii. Poniżej pokazano przykładowe powiązania rodzinne.</p>' : '';
  return header + '<article class="panel family-panel">'+note+'<div class="tree-scroll" tabindex="0" role="region" aria-label="Drzewo dynastii '+slot+'"><div class="tree-canvas" style="width:'+width+'px;height:'+height+'px"><svg aria-hidden="true" width="'+width+'" height="'+height+'">'+lines.join('')+'</svg><ul>'+cards.join('')+'</ul></div></div></article>';
}
const chroniclePages = [
  ['3 maja 1067', 'Pieczęć nad brodem', 'Rankiem Aldona przyjęła od przewoźnika miedziany klucz do komory celnej. W zamian obiecała utrzymać prom także po pierwszych przymrozkach. Pisarz odcisnął pieczęć rodu na umowie. Był to pierwszy dokument złożony w skrzyni nowej kancelarii.'],
  ['19 grudnia 1069', 'Imię dla córki', 'Gdy zamarzła rzeka, na dwór przybyła siostra księżnej. To ona trzymała do chrztu małą Dobrawę. Pod datą narodzin ojciec dopisał na marginesie tylko jedno zdanie: „Ma oczy matki”.'],
  ['8 lipca 1088', 'Posag z sadu', 'Dobrawa poślubiła syna kasztelana znad jeziora. Wśród pozycji posagu znalazły się trzy ule i dwanaście młodych grusz. O srebrnych pucharach kronikarz wspomniał mimochodem, lecz odmiany grusz wymienił wszystkie.'],
  ['24 marca 1091', 'Most po roztopach', 'Wielka woda zabrała dwa przęsła. Zamiast znów sprowadzać prom, Dobrawa otworzyła spichlerz dla cieśli. Przed żniwami pierwszym wozem przez odbudowany most przejechał stary przewoźnik, wioząc drewno na własny dom.'],
  ['12 września 1112', 'Klucz wraca do skrzyni', 'Witold przejął pieczęć z rąk matki. Na dnie skrzyni znalazł miedziany klucz, choć po komorze celnej od dawna nie było śladu. Kazał przywiązać do niego kartkę z imieniem Aldony i wsunął go między najstarsze dokumenty rodu.']
];
const books = {
  P1: [...chroniclePages, ['8 listopada 1115', 'Karta dla następców', 'Witold oddał księgę córce. Na ostatniej karcie zostawił odcisk pieczęci i wolne miejsce na imię następcy. Dziewczynka wpisała najpierw własne.']],
  P2: [
    ['17 marca 1072', 'Dwór nad jeziorem', 'Milena wybrała na dwór wzgórze przy starym młynie. Z okna izby widziała łodzie wracające z połowu i po ich liczbie poznawała, czy wszyscy zeszli już z wody.'],
    ['6 lipca 1074', 'Pierwszy targ', 'Na brzegu wytyczono plac targowy. Bednarz zapłacił za pierwsze stoisko małą beczką śledzi. Przez wiele lat poborca zaczynał od niej spis należności.'],
    ['2 lutego 1081', 'Zimowa przeprawa', 'Gdy lód pękł pod wozem gońca, rybacy wyciągnęli z wody konie i skrzynię listów. Milena podarowała im suchy magazyn na sieci, tuż przy bramie dworu.'],
    ['11 maja 1093', 'Ślub w sadzie', 'Syn Mileny, Sambor, poślubił Radomiłę. Deszcz zagnał gości pod dach młyna. Nazajutrz młynarz znalazł między workami złotą spinkę panny młodej.'],
    ['29 sierpnia 1104', 'Dzwon z przystani', 'Radomiła zawiesiła przy pomoście dzwon. Gdy mgła zakrywała brzeg, jego głos wskazywał przewoźnikom drogę do domu.'],
    ['4 kwietnia 1118', 'Nowa przystań', 'Wnuczka Mileny otworzyła drugi pomost. Stary dzwon przeniesiono na środek nabrzeża, tak aby było go słychać z obu przystani.']
  ]
};
function pagesForPlayer(slot) {
  if (!analyzerData) return books[slot];
  const events = analyzerData.players?.[slot]?.events ?? (analyzerData.events || []).filter(event => event.player === slot);
  return events.filter(event => !event.is_test && gameDateKey(event.date) !== null)
    .sort((a, b) => gameDateKey(a.date) - gameDateKey(b.date))
    .map(event => [event.date, event.chronicle?.title || event.type_label || event.type, event.chronicle?.text || '']);
}
function bookCoverContent(slot) {
  const crest = playerHouseCrest(analyzerData?.players?.[slot]);
  return crest + '<span class="kd-cover-slot">'+slot+'</span><strong>Kronika rodu</strong>';
}
let openBook = null;
const bookmarks = {P1:0, P2:0};
function renderChronicle() {
  if (!openBook) {
    return pageHeader('Kronika', 'Wybierz księgę gracza') + '<div class="kd-shelf">' +
      Object.keys(books).map(slot => '<button class="kd-cover" type="button" data-book="'+slot+'" aria-label="Otwórz księgę gracza '+slot+'">'+bookCoverContent(slot)+'</button>').join('')+'</div>';
  }
  const pages = pagesForPlayer(openBook);
  const lastSpread = Math.max(0, Math.floor((pages.length - 1) / 2) * 2);
  const start = bookmarks[openBook] = Math.min(bookmarks[openBook], lastSpread);
  const leaves = [0, 1].map(offset => {
    const entry = pages[start + offset];
    if (!entry) {
      if (!pages.length && offset === 0) return '<article class="kd-leaf"><p>Brak zarejestrowanych wydarzeń dla '+openBook+'.</p></article>';
      return '<article class="kd-leaf" aria-hidden="true"></article>';
    }
    const [date, title, story] = entry;
    return '<article class="kd-leaf"><time>'+escapeHtml(date)+'</time><h3>'+escapeHtml(title)+'</h3><p>'+escapeHtml(story)+'</p><span class="kd-folio">— '+(start+offset+1)+' —</span></article>';
  }).join('');
  return pageHeader('Kronika gracza '+openBook, analyzerData ? escapeHtml(analyzerData.campaign.name) : 'Opowieść przykładowa') +
    '<section class="kd-volume" data-slot="'+openBook+'" tabindex="-1" aria-label="Księga '+openBook+', strony '+(start+1)+' i '+(start+2)+'"><div class="kd-spread">'+leaves+'</div><div class="kd-turn">'+
    '<button type="button" data-turn="-1" '+(start===0?'disabled':'')+'>Poprzednie strony</button><button type="button" data-close>Zamknij księgę</button>'+
    '<button type="button" data-turn="1" '+(start+2>=pages.length?'disabled':'')+'>Następne strony</button></div></section>';
}
const chronicleView = document.getElementById('view-chronicle');
function refreshBook(focus) {
  chronicleView.innerHTML = renderChronicle();
  chronicleView.querySelector(focus)?.focus({preventScroll:true});
}
let bookMoving = false;
function motionAllowed() {
  return typeof Element.prototype.animate === 'function' && !matchMedia('(prefers-reduced-motion: reduce)').matches;
}
function placeOver(layer, original) {
  Object.assign(layer.style, {
    left: original.offsetLeft+'px', top: original.offsetTop+'px',
    width: original.offsetWidth+'px', height: original.offsetHeight+'px'
  });
  layer.setAttribute('aria-hidden','true');
  layer.inert = true;
}
async function swing(stage, original, front, back, angle, duration, reverse = false) {
  const hinge = document.createElement('div');
  hinge.className = 'kd-hinge';
  placeOver(hinge, original);
  hinge.style.transformOrigin = angle < 0 ? 'left center' : 'right center';
  hinge.append(front, back);
  stage.append(hinge);
  try {
    await hinge.animate([
      {transform:'rotateY(0deg)'},
      {transform:'rotateY('+angle+'deg)'}
    ], {duration,direction:reverse?'reverse':'normal',easing:'cubic-bezier(.42,.04,.22,1)',fill:'forwards'}).finished;
  } finally { hinge.remove(); }
}
async function moveBook(update) {
  if (!document.startViewTransition) {
    await chronicleView.animate([{opacity:1},{opacity:0}], {duration:120,fill:'forwards'}).finished.then(() => {
      update();
      chronicleView.getAnimations().forEach(animation => animation.cancel());
    });
    await chronicleView.animate([{opacity:0},{opacity:1}], {duration:160}).finished;
    return;
  }
  await document.startViewTransition(update).finished;
}
function coverOnSpread(slot) {
  const stage = chronicleView.querySelector('.kd-spread');
  const [left,right] = stage.querySelectorAll('.kd-leaf');
  const stacked = left.offsetTop !== right.offsetTop;
  const page = stacked ? left : right;
  const cover = document.createElement('div');
  cover.className = 'kd-cover kd-board';
  cover.dataset.book = slot;
  cover.innerHTML = bookCoverContent(slot);
  placeOver(cover,page);
  stage.append(cover);
  return {stage,page,cover,stacked};
}
async function swingBoard(board, closing) {
  const {stage,page,cover,stacked} = board;
  const front = cover.cloneNode(true);
  front.classList.remove('kd-board');
  const lining = document.createElement('div');
  lining.className = 'kd-lining';
  cover.style.visibility = 'hidden';
  const rest = stage.querySelectorAll('.kd-leaf')[stacked ? 1 : 0];
  const frames = [{opacity:0},{opacity:1}];
  const fade = rest.animate(frames,{duration:700,direction:closing?'reverse':'normal',fill:'both'});
  try {
    await swing(stage,page,front,lining,stacked?-95:-178,700,closing);
  } finally {
    fade.cancel();
    rest.style.opacity = closing ? '0' : '';
    cover.style.visibility = '';
  }
}
async function openCover(button) {
  if (bookMoving) return;
  bookMoving = true;
  const slot = button.dataset.book;
  let board;
  try {
    const open = () => {openBook = slot; refreshBook('.kd-volume');};
    if (!motionAllowed()) {open(); return;}
    button.style.viewTransitionName = 'kd-moving-cover';
    await moveBook(() => {
      open();
      board = coverOnSpread(slot);
      board.cover.style.viewTransitionName = 'kd-moving-cover';
      board.stage.querySelectorAll('.kd-leaf')[board.stacked?1:0].style.opacity = '0';
    });
    await swingBoard(board,false);
  } finally {board?.cover.remove(); bookMoving = false;}
}
async function closeBook() {
  if (!openBook || bookMoving) return;
  const slot = openBook;
  const selector = '[data-book="'+slot+'"]';
  bookMoving = true;
  let board;
  try {
    const close = () => {openBook = null; refreshBook(selector);};
    if (!motionAllowed()) {close(); return;}
    board = coverOnSpread(slot);
    await swingBoard(board,true);
    board.cover.style.viewTransitionName = 'kd-moving-cover';
    await moveBook(() => {
      close();
      chronicleView.querySelector(selector).style.viewTransitionName = 'kd-moving-cover';
    });
  } finally {
    board?.cover.remove();
    chronicleView.querySelector(selector)?.style.removeProperty('view-transition-name');
    bookMoving = false;
  }
}
function curlSheet(stage, page, front, back, direction, stacked) {
  const width = page.offsetWidth;
  const height = page.offsetHeight;
  const count = 10;
  const stripWidth = width/count;
  const layer = document.createElement('div');
  layer.className = 'kd-paper-motion';
  placeOver(layer,page);
  stage.append(layer);
  const duration = 860;
  const timing = {duration,fill:'both',easing:'cubic-bezier(.36,.03,.24,1)'};
  const animations = [];
  const strips = [];
  for (let i=0;i<count;i++) {
    const strip = document.createElement('div');
    strip.className = 'kd-paper-strip';
    strip.style.width = (stripWidth+.4)+'px';
    const offset = (direction>0?i:count-1-i)*stripWidth;
    strip.style.transformOrigin = direction>0?'left center':'right center';
    for (const [source,reverse] of [[front,false],[back,true]]) {
      const face = document.createElement('div');
      face.className = reverse?'kd-paper-face verso':'kd-paper-face';
      const text = source.cloneNode(true);
      Object.assign(text.style,{width:width+'px',height:height+'px',
        left:-(reverse?width-offset-stripWidth:offset)+'px'});
      face.append(text);
      strip.append(face);
    }
    layer.append(strip);
    strips.push({strip,frames:[]});
  }
  // Integrate adjoining facets from the binding outwards so the text bends with the paper.
  for(let frame=0;frame<=32;frame++) {
    const t=frame/32;
    let x=direction>0?0:width, z=0;
    for(let i=0;i<count;i++) {
      const bend=0.48*Math.sin(Math.PI*t)*((i+.5)/count-.32);
      const angle=Math.PI*t+bend;
      const start=x-(direction<0?stripWidth:0);
      strips[i].frames.push({transform:'translate3d('+start+'px,0,'+z+'px) rotateY('+(-direction*angle)+'rad)'});
      x+=direction*stripWidth*Math.cos(angle);
      z+=stripWidth*Math.sin(angle);
    }
  }
  const shade=document.createElement('div');
  shade.className='kd-page-shadow';
  placeOver(shade,page);
  shade.style.background='linear-gradient('+(direction>0?'90':'270')+'deg,#39251588,transparent 85%)';
  stage.append(shade);
  animations.push(shade.animate([{opacity:0},{opacity:.75,offset:.46},{opacity:0}],timing));
  for (const {strip,frames} of strips) animations.push(strip.animate(frames,timing));
  if(stacked) layer.style.clipPath='inset(-20% 0)';
  return Promise.all(animations.map(a=>a.finished)).finally(()=>{
    animations.forEach(a=>a.cancel()); layer.remove(); shade.remove();
  });
}
async function turnBook(direction) {
  if (bookMoving || !openBook) return;
  const next=bookmarks[openBook]+direction*2;
  if(next<0 || next>=pagesForPlayer(openBook).length) return;
  const old=[...chronicleView.querySelectorAll('.kd-spread > .kd-leaf')];
  bookmarks[openBook]=next;
  refreshBook('.kd-volume');
  if(!motionAllowed()) return;
  bookMoving=true;
  const stage=chronicleView.querySelector('.kd-spread');
  const pages=[...stage.children];
  const stacked=pages[0].offsetTop!==pages[1].offsetTop;
  const from=direction>0?1:0, to=1-from;
  const rest=old[to].cloneNode(true);
  try {
    if(stacked) {
      await Promise.all(pages.map((page,i)=>curlSheet(stage,page,old[i],page,direction,true)));
    } else {
      placeOver(rest,pages[to]);
      rest.classList.add('kd-rest');
      stage.append(rest);
      await curlSheet(stage,pages[from],old[from],pages[to],direction,false);
    }
  } finally {rest.remove();bookMoving=false;}
}
chronicleView.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.disabled || bookMoving) return;
  if (button.dataset.book) {
    openCover(button);
  } else if (button.hasAttribute('data-close')) {
    closeBook();
  } else if (button.dataset.turn) turnBook(Number(button.dataset.turn));
});
chronicleView.addEventListener('keydown', event => {
  if (!openBook || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault();
    turnBook(event.key === 'ArrowRight' ? 1 : -1);
  }
});
if (campaignData) renderAll();
