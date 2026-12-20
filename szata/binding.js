const corner='<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" stroke="#432508" d="M1 1H62L51 9H34Q34 16 24 16Q17 16 16 24Q16 34 9 34V51L1 62Z"/><path stroke="#633908" fill="none" d="M5 45V5H45M7 25Q9 11 25 7"/><circle cx="10" cy="10" r="3" fill="#613c14" stroke="#ffeda4"/></svg>';
const flower='<svg viewBox="0 0 120 25" aria-hidden="true"><path fill="none" stroke="currentColor" d="M0 13H47Q56 13 54 7Q51 2 47 7Q46 10 50 10M120 13H73Q64 13 66 7Q69 2 73 7Q74 10 70 10M60 2L66 13L60 23L54 13ZM29 13Q45 13 51 20M91 13Q75 13 69 20"/><path fill="currentColor" d="M60 7l3 6-3 6-3-6Z"/></svg>';
function decorate(button,index,current,crest,volume){
 const cover=document.createElement('span');
 cover.className='binding';
 cover.setAttribute('aria-hidden','true');
 cover.innerHTML='<span class="mounts">'+corner.repeat(4)+'</span><span class="ribs"></span><span class="frame"><span class="vol"></span><span class="orn">'+flower+'</span><span class="writer"></span><span class="period"></span></span>';
 const portrait=button.querySelector('img');
 if(portrait||crest){
  const img=portrait||document.createElement('img');
  if(!portrait)img.src=crest;
  img.className='crest';
  cover.querySelector('.frame').prepend(img);
 }
 const number='I II III IV V VI VII VIII IX X'.split(' ')[index]||String(index+1);
 cover.querySelector('.vol').textContent='Tom '+number;
 cover.querySelector('.writer').textContent=volume.profile.character.split(' (')[0].split(' ').at(-1);
 cover.querySelector('.period').textContent=String(volume.first).match(/\d{3,4}/)?.[0]||'';
 const seal=document.createElement('span');
 seal.className=current?'mark':'wax';seal.textContent=number;
 cover.append(seal);button.prepend(cover);
}
document.addEventListener('DOMContentLoaded',()=>{
 const panel=document.querySelector('#details');
 const modal=document.createElement('dialog');
 modal.id='family-card';
 modal.setAttribute('aria-labelledby','relative-name');
 document.body.append(modal);
 function show(card){
  const name=document.createElement('h2');
  name.id='relative-name';
  name.textContent=card.querySelector('strong').textContent;
  modal.replaceChildren(name);
  const img=card.querySelector('img');
  if(img)modal.append(img.cloneNode(true));
  for(const field of card.querySelectorAll('small,span')){
   const text=document.createElement('p');
   text.textContent=field.textContent;
   modal.append(text);
  }
  const close=document.createElement('button');
  close.textContent='Wróć do drzewa';
  close.onclick=()=>modal.close();
  modal.append(close);
  modal.showModal();
 }
 new MutationObserver(()=>{
  for(const card of panel.querySelectorAll('.tree-canvas li:not([role])')){
   card.setAttribute('role','button');
   card.tabIndex=0;
   card.onclick=()=>show(card);
   card.onkeydown=e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();show(card)}
   };
  }
 }).observe(panel,{childList:true,subtree:true});
});
