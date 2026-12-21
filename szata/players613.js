const bar=get('#players'),card=get('.profile'),solo=cfg.solo;
bar.hidden=solo;
function layout(){card.className='profile '+(mobile.matches?'styleB':'styleA')}
layout();mobile.addEventListener('change',layout);
function choose(i){
 if(i===cfg.slot)return;
 const dest=new URL(location.href);
 dest.searchParams.set('slot','P'+(i+1));dest.searchParams.delete('czytaj');
 location.assign(dest);
}
bar.dataset.active=String(cfg.slot);
if(!solo)cfg.players.forEach(({name,crest},i)=>{
 const btn=document.createElement('button');
 const img=document.createElement('img');img.src=crest;img.alt='';
 const label=document.createElement('b');label.textContent='P'+(i+1);
 const text=document.createElement('span');text.textContent=name;
 btn.append(img,label,text);
 btn.setAttribute('aria-pressed',String(i===cfg.slot));
 btn.onclick=()=>choose(i);bar.append(btn);
});
