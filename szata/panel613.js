const find = selector => document.querySelector(selector);
const view = find('.viewport'), tree = find('.tree'), space = find('.space');
const mobile = matchMedia('(max-width:760px)');
const king = find('.king'), people = [...tree.querySelectorAll('[data-id]')];
const branches = [...tree.querySelectorAll('.branch')];
let scale = 1, selected = king, highlight = false;
function layout(requested) {
  document.body.className = mobile.matches ? 'B' : 'A';
  tree.style.transform = 'none';
  tree.style.width = mobile.matches ? view.clientWidth+'px' : 'max-content';
  for(const branch of branches){
    const pair = branch.firstElementChild;
    const ring = pair.querySelector('i');
    const children = branch.querySelector(':scope > .children');
    const center = el => el.getBoundingClientRect().left + el.offsetWidth/2;
    branch.style.setProperty('--child', (center(pair.firstElementChild)-branch.getBoundingClientRect().left)+'px');
    if(children){
      const anchor = center(ring || pair);
      pair.style.setProperty('--ring',(anchor-pair.getBoundingClientRect().left)+'px');
      children.style.setProperty('--parents',(anchor-children.getBoundingClientRect().left)+'px');
    }
  }
  scale = requested || (mobile.matches ? 1 : Math.min(1,(view.clientWidth-12)/tree.offsetWidth,(view.clientHeight-12)/tree.offsetHeight));
  const padX = mobile.matches ? Math.max(0,(view.clientWidth-tree.offsetWidth*scale)/2) : view.clientWidth/2;
  const padY = view.clientHeight/2;
  tree.style.left = padX+'px';
  tree.style.top = padY+'px';
  space.style.width = Math.ceil(tree.offsetWidth*scale+padX*2)+'px';
  space.style.height = Math.ceil(tree.offsetHeight*scale+padY*2)+'px';
  tree.style.transform = 'scale('+scale+')';
  space.style.overflow='hidden';
  find('output').textContent = Math.round(scale*100)+'%';
  find('#minus').disabled=scale<=.35;
  find('#plus').disabled=scale>=2;
}
function zoom(step){
  const before=tree.getBoundingClientRect(), box=view.getBoundingClientRect();
  const x=(box.left+view.clientWidth/2-before.left)/scale;
  const y=(box.top+view.clientHeight/2-before.top)/scale;
  layout(Math.max(.35,Math.min(2,scale+step)));
  view.scrollTo(tree.offsetLeft+x*scale-view.clientWidth/2,tree.offsetTop+y*scale-view.clientHeight/2);
}
function mark(){
  const family=selected.closest('.branch');
  for(const branch of branches){
    const spouse=selected!==family.firstElementChild.firstElementChild;
    const onPath=highlight && (family.contains(branch)||(!spouse&&branch.contains(family)));
    branch.classList.toggle("spouse-focus",spouse&&branch===family);
    branch.classList.toggle('path',onPath);
    branch.classList.toggle('muted',highlight&&!onPath);
  }
  for(const person of people)person.classList.toggle('selected',highlight&&person===selected);
  find('#line').setAttribute('aria-pressed',String(highlight));
}
function fold(group,closed){
  group.hidden=closed;
  const button=group.previousElementSibling.querySelector('.fold');
  button.textContent=closed?'+'+group.children.length:'−';
  button.setAttribute('aria-expanded',String(!closed));
  button.setAttribute('aria-label',(closed?'Rozwiń':'Zwiń')+' potomstwo · '+group.previousElementSibling.querySelector('b').textContent);
}
function go(person){
  selected=person;
  for(const group of tree.querySelectorAll('.children'))if(group.contains(person))fold(group,false);
  layout(Math.max(1,scale));
  mark();
  const box=person.getBoundingClientRect(),frame=view.getBoundingClientRect();
  view.scrollBy(box.left-frame.left+box.width/2-view.clientWidth/2,box.top-frame.top+box.height/2-view.clientHeight/2);
}
function reset(){
  for(const group of tree.querySelectorAll('.children'))fold(group,false);
  selected=king;highlight=false;mark();layout();
  view.scrollTo((space.offsetWidth-view.clientWidth)/2,Math.min(tree.offsetTop,tree.offsetHeight*scale/2));
}
for(const group of tree.querySelectorAll('.children')){
  const button=document.createElement('button');
  button.className='fold';
  group.previousElementSibling.append(button);
  fold(group,false);
  button.onclick=()=>{
    const old=button.getBoundingClientRect();
    fold(group,!group.hidden);
    if(group.hidden&&group.contains(selected))selected=group.previousElementSibling.querySelector('[data-id]');
    layout(scale);mark();
    const now=button.getBoundingClientRect();
    view.scrollBy(now.left-old.left,now.top-old.top);
  };
}
for(const person of people){
  person.tabIndex=0;
  person.setAttribute('role','button');
  person.onclick=()=>{highlight=selected!==person||!highlight;selected=person;mark()};
  person.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();person.click()}};
}
if(find('#families')){
  for(const id of familyData.branches){
    const person=find('[data-id="'+id+'"]');
    if(!person)continue;const button=document.createElement('button');
    if(person.querySelector('img'))button.append(person.querySelector('img').cloneNode());button.append(person.querySelector('b').textContent);
    button.onclick=()=>{highlight=true;go(person)};
    find('#families').append(button);
  }
}
find('#king').onclick=()=>go(king);
find('#line').onclick=()=>{highlight=!highlight;mark()};
find('#reset').onclick=reset;
find('#minus').onclick=()=>zoom(-.15);
find('#plus').onclick=()=>zoom(.15);
let drag;
view.onpointerdown=e=>{
  if(e.pointerType!=='mouse'||e.button!==0||e.target.closest('button'))return;
  drag={x:e.clientX,y:e.clientY,left:view.scrollLeft,top:view.scrollTop};
};
view.onpointermove=e=>{
  if(!drag||!e.buttons)return;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
  view.setPointerCapture(e.pointerId);
  view.scrollTo(drag.left+drag.x-e.clientX,drag.top+drag.y-e.clientY);
};
view.onpointerup=view.onpointercancel=()=>{drag=null};
document.fonts.ready.then(reset);
window.addEventListener('resize',()=>{layout(scale);go(selected)});
