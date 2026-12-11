const ck3TreeNames = new Map([
  ['CirzpisL_awa', 'Cirzpisława'],
  ['GrzymisL_awa', 'Grzymisława'],
  ['PrzybyczeS_C_', 'Przybycześć'],
  ['SlezasL_aw', 'Slezasław'],
  ['WacL_aw', 'Wacław']
]);

function familyTreeMarkup(slot, tree, demo, portraitFor, header, escapeHtml) {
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
  if (queue.length !== people.size) return header + '<p>Powiązania rodziców i dzieci tworzą cykl.</p>';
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
      portraitFor(id,person,parents);
    cards.push('<li style="left:'+(x-90)+'px;top:'+y+'px" title="'+escapeHtml(details)+'">'+image+'<strong>'+escapeHtml(ck3TreeNames.get(person.name) ?? (person.name || 'Nieznana osoba'))+'</strong><span>Pokolenie '+(depths.get(id)+1)+'</span><span class="tree-reader">'+escapeHtml(details)+'</span></li>');
  }
  const note = demo ? '<p>Obecny raport kampanii nie zawiera genealogii. Poniżej pokazano przykładowe powiązania rodzinne.</p>' : '';
  return header + '<article class="panel family-panel">'+note+'<div class="tree-scroll" tabindex="0" role="region" aria-label="Drzewo dynastii '+slot+'"><div class="tree-canvas" style="width:'+width+'px;height:'+height+'px"><svg aria-hidden="true" width="'+width+'" height="'+height+'">'+lines.join('')+'</svg><ul>'+cards.join('')+'</ul></div></div></article>';
}
