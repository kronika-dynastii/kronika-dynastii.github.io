const menuButton=document.querySelector('#menu');
const links=document.querySelector('#links');
const actions=document.querySelector('.profile-actions');
const narrow=matchMedia('(max-width:850px)');
function layout(){
 const reading=document.body.classList.contains('library-view');
 const heading=document.querySelector('#kampanie h1');
 if(reading)heading.after(actions);
 else (narrow.matches?links:menuButton.parentElement).append(actions);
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
document.querySelectorAll('main .open').forEach(link=>link.onclick=e=>{
 e.preventDefault();
 document.getElementById('choose').click();
});

function libraryLayout(enabled){
 for(const link of document.querySelectorAll('link[rel=stylesheet]'))
  link.media=link.classList.contains('shelf-css')===enabled?'all':'not all';
 document.body.classList.toggle('library-view',enabled);
 document.body.classList.toggle('A',enabled);
 document.body.classList.toggle('B',!enabled);
 document.body.dataset.view='B';
 layout();
 document.body.dataset.layout=narrow.matches?'A':'B';
 if(enabled&&!document.querySelector('.wall')) {
let seed=17;
const random=()=>((seed=seed*16807%2147483647)/2147483647);
const wall=document.createElement('div');wall.className='wall';wall.setAttribute('aria-hidden','true');
for(let i=0;i<5;i++){
 const rack=document.createElement('div');
 for(let j=0;j<90;j++){
  const book=document.createElement('i');
  book.style.cssText='width:'+(12+random()*34)+'px;height:'+(47+random()*49)+'%;background-color:'+['#773e25','#49341b','#732822','#26382f','#8a6336'][Math.floor(random()*5)]+';transform:rotate('+(random()*6-3)+'deg)';
  rack.append(book);
 }
 wall.append(rack);
}
document.body.prepend(wall);


 }
}
narrow.addEventListener('change',()=>document.body.dataset.layout=narrow.matches?'A':'B');
const accountLabel=document.querySelector('#kampanie>small');
accountLabel.setAttribute('role','button');
accountLabel.tabIndex=0;
function profilePanel(open){
 actions.classList.toggle('opened',open);
 accountLabel.setAttribute('aria-expanded',String(open));
}
profilePanel(false);
accountLabel.onclick=()=>profilePanel(!actions.classList.contains('opened'));
accountLabel.onkeydown=e=>{
 if(e.key==='Enter'||e.key===' '){e.preventDefault();accountLabel.click()}
};
document.addEventListener('keydown',e=>{if(e.key==='Escape')profilePanel(false)});
document.addEventListener('click',e=>{if(!actions.contains(e.target)&&e.target!==accountLabel)profilePanel(false)});
