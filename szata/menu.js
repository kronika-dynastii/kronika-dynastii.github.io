const menuButton=document.querySelector('#menu');
const links=document.querySelector('#links');
const actions=document.querySelector('.profile-actions');
const narrow=matchMedia('(max-width:850px)');
function layout(){
 (narrow.matches?links:menuButton.parentElement).append(actions);
 toggleMenu(false);
}
function toggleMenu(show){
 document.body.classList.toggle('expanded',show);
 menuButton.setAttribute('aria-expanded',String(show));
}
menuButton.onclick=()=>toggleMenu(!document.body.classList.contains('expanded'));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.body.classList.contains('expanded')){toggleMenu(false);menuButton.focus()}});
document.addEventListener('click',e=>{if(!e.target.closest('header'))toggleMenu(false)});
narrow.addEventListener('change',layout);
layout();
const shelfFilters=document.createElement('div');
shelfFilters.id='filters';
const library=document.querySelector('#kampanie');
const items=document.querySelector('#books');
items.before(shelfFilters);
const filterHeading=document.createElement('h3');
filterHeading.textContent='Skryptorium';
const search=document.createElement('input');
search.type='search';search.placeholder='Tytuł lub władca';search.setAttribute('aria-label','Szukaj kampanii');
const sort=document.createElement('select');
sort.setAttribute('aria-label','Sortuj kampanie');
sort.append(new Option('Ostatni raport','report'),new Option('Tytuł A–Z','title'));
shelfFilters.append(filterHeading,search);
let chosen='all';
function organize(){
 const cards=[...items.querySelectorAll('.folio')];
 const term=search.value.trim().toLocaleLowerCase('pl');
 const title=card=>card.querySelector('h3').textContent;
 cards.sort((a,b)=>(sort.value==='report'?b.dataset.report-a.dataset.report:0)||title(a).localeCompare(title(b),'pl'));
 cards.forEach((card,i)=>{
  card.style.order=i;
  card.hidden=(chosen!=='all'&&!card.classList.contains(chosen))||!card.querySelector('a').textContent.toLocaleLowerCase('pl').includes(term);
 });
 for(const b of shelfFilters.querySelectorAll('button')){
  const key=b.dataset.key;
  b.setAttribute('aria-pressed',String(key===chosen));
  b.textContent=b.dataset.title+' · '+cards.filter(c=>key==='all'||c.classList.contains(key)).length;
 }
 items.classList.toggle('no-match',cards.length>0&&cards.every(c=>c.hidden));
}
for(const [list,title] of [['all','Wszystkie'],['star','Ulubione'],['archive','Archiwum']]){
 const tab=document.createElement('button');
 tab.dataset.title=title;tab.dataset.key=list;
 tab.onclick=()=>{chosen=list;organize()};
 shelfFilters.append(tab);
}
shelfFilters.append(sort);
search.oninput=sort.onchange=organize;
items.addEventListener('reorder',organize);
new MutationObserver(organize).observe(items,{childList:true});
organize();
