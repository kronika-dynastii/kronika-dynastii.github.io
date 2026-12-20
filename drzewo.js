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
  for(const [id,person] of people){
    const partner=String(person.spouse_id);
    if(!person.external_spouse || !people.has(partner) || parents.get(id).length)continue;
    const source=levels[depths.get(id)];
    source.splice(source.indexOf(id),1);
    depths.set(id,depths.get(partner));
    const row=levels[depths.get(id)];
    row.splice(row.indexOf(partner)+1,0,id);
  }
  const width = Math.max(...levels.map(level => level.length)) * 200;
  const height = levels.length * 208;
  const positions = new Map();
  levels.forEach((level, row) => level.forEach((id, i) =>
    positions.set(id, {x:(width-level.length*200)/2 + i*200 + 100, y:row*208+12})));
  // Centre siblings below their parents if there is enough room on the row.
  for(const row of levels){
    const groups = new Map();
    for(const id of row){
      const ids=parents.get(id);
      if(ids.length!==2)continue;
      const key=[...ids].sort().join(',');
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(id);
    }
    const proposed=new Map(row.map(id=>[id,positions.get(id).x]));
    for(const group of groups.values()){
      const [a,b]=parents.get(group[0]).map(id=>positions.get(id));
      group.forEach((id,i)=>proposed.set(id,(a.x+b.x)/2+(i-(group.length-1)/2)*200));
    }
    const xs=[...proposed.values()].sort((a,b)=>a-b);
    if(xs.every((x,i)=>x>=100 && x<=width-100 && (!i||x-xs[i-1]>=200))){
      for(const [id,x] of proposed)positions.get(id).x=x;
    }
  }
  const lines = [];
  const cards = [];
  for (const [id, person] of people) {
    const {x,y} = positions.get(id);
    const spouseId=String(person.spouse_id);
    const mate=positions.get(spouseId);
    if(mate && mate.y===y && mate.x-x===200)lines.push('<path stroke-width="3" d="M'+(x+90)+' '+(y+77)+' h20"/>');
    const names = parents.get(id).map(key => {
      const start = positions.get(key);
      const mid = y - 25;
      lines.push('<path d="M'+start.x+' '+(start.y+154)+' C'+start.x+' '+mid+' '+x+' '+mid+' '+x+' '+y+'"/>');
      const name = people.get(key).name;
      return ck3TreeNames.get(name) ?? name;
    });
    const spouse=people.get(String(person.spouse_id));
    const details = names.length ? 'Rodzice: ' + names.join(', ') : 'Brak wskazanych rodziców';
    const image = person.portrait ? '<img loading="lazy" src="'+escapeHtml(person.portrait)+'" alt="">' :
      portraitFor(id,person,parents);
    cards.push('<li style="left:'+(x-90)+'px;top:'+y+'px" title="'+escapeHtml(details)+'">'+(image||'<span class="portrait-pending">Brak portretu</span>')+'<strong>'+escapeHtml(ck3TreeNames.get(person.name) ?? (person.name || 'Nieznana osoba'))+'</strong>'+(person.heir_note?'<small class="heir-note">'+escapeHtml(person.heir_note)+'</small>':'')+'<span>'+(spouse?'Ślub · '+escapeHtml(spouse.name):names.length===2?escapeHtml(names.join(' i ')):'Pokolenie '+(depths.get(id)+1))+'</span><span class="tree-reader">'+escapeHtml(details)+'</span></li>');
  }
  const note = demo ? '<p>Obecny raport kampanii nie zawiera genealogii. Poniżej pokazano przykładowe powiązania rodzinne.</p>' : '';
  return header + '<article class="panel family-panel">'+note+'<div class="tree-scroll" tabindex="0" role="region" aria-label="Drzewo dynastii '+slot+'"><div class="tree-canvas" style="width:'+width+'px;height:'+height+'px"><svg aria-hidden="true" width="'+width+'" height="'+height+'">'+lines.join('')+'</svg><ul>'+cards.join('')+'</ul></div></div></article>';
}
