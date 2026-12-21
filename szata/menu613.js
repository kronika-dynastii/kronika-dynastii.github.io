const get = selector => document.querySelector(selector);
const body=document.body, toggle=get('#toggle'), compact=get('#compact');
const links=[...document.querySelectorAll('nav a')];
const mobile=matchMedia('(max-width:850px)');
const drawer=body.dataset.menu==='B';
const dismiss=document.createElement('button');
dismiss.textContent='×';
dismiss.className='dismiss';
dismiss.setAttribute('aria-label','Zamknij menu');
if(drawer)get('#sections').prepend(dismiss);
function menu(open){
  body.classList.toggle('open',open);
  toggle.setAttribute('aria-expanded',String(open));
  dismiss.hidden=!open;
  const overlay=open&&drawer;
  for(const node of document.querySelectorAll('header,main>section,#toggle'))node.inert=overlay;
  if(overlay)dismiss.focus();
}
toggle.onclick=()=>menu(!body.classList.contains('open'));
dismiss.onclick=()=>{menu(false);toggle.focus()};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&body.classList.contains('open'))dismiss.onclick();
});
document.addEventListener('pointerdown',e=>{
  if(body.classList.contains('open')&&!e.target.closest('aside'))menu(false);
});
compact.onclick=()=>{
  const slim=body.classList.toggle('slim');
  compact.title=slim?'Rozwiń panel':'Zwiń panel';
  compact.setAttribute('aria-label',compact.title);
  compact.firstChild.textContent=slim?'»':'« ';
};
mobile.onchange=()=>{
  if(body.classList.contains('slim'))compact.click();
  menu(false);
};
function showPage(){
  if(location.hash==='#tree'){location.replace('../portal-2.4/drzewo.html?kampania='+campaignId+'&slot=P'+(cfg.slot+1)+'#drzewo');return}

  const active=links.find(link=>link.hash===location.hash)||links[0];
  for(const link of links){
    if(link===active)link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
    get(link.hash).hidden=link!==active;
  }
  get('#current').textContent=active.getAttribute('aria-label');
  menu(false);
  window.scrollTo(0,0);
}
for(const link of links)link.onclick=()=>{
  menu(false);
  if(mobile.matches)toggle.focus();
};
window.addEventListener('hashchange',showPage);
showPage();
for(const [id,book] of Object.entries(familyData.volumes)){
  const name=familyData.people.find(person=>person.id===id).name;
  const button=document.createElement('button');
  button.textContent='Tom '+book.number+' · '+name;
  get('.tomes').append(button);
  button.onclick=()=>{
    const reader=get('#reader'),content=reader.querySelector('div');
    content.replaceChildren();
    for(const [date,title,text] of book.entries){
      const h=document.createElement('h3'),p=document.createElement('p');
      h.textContent=date+' · '+title;
      p.textContent=text;
      content.append(h,p);
    }
    reader.showModal();
    reader.scrollTop=0;
  };
}
