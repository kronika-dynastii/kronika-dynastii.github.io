const rail=get('aside'), quick=document.createElement('div');
quick.id='quick';
const direct=rail.dataset.mode==='B'&&!solo;
if(direct){
 quick.setAttribute('role','group');
 quick.setAttribute('aria-label','Zmień gracza');
 for(const [i,button] of [...bar.children].entries()){
  const copy=button.cloneNode(true);
  copy.onclick=()=>{choose(i);refreshPlayer()};
  copy.title=button.textContent;
  quick.append(copy);
 }
 rail.prepend(quick);
}else{
 quick.setAttribute('aria-live','polite');
 rail.prepend(quick);
}
function refreshPlayer(){
 const i=Number(bar.dataset.active);
 if(direct){
  [...quick.children].forEach((el,j)=>el.setAttribute('aria-pressed',String(i===j)));
 }else{
  const name=get('.name strong').textContent;
  quick.innerHTML='<img alt="" src="'+cfg.crest+'"><b>P'+(i+1)+'</b><span></span>';
  quick.querySelector('span').textContent=name;
  quick.title=name;
 }
}
bar.addEventListener('click',refreshPlayer);
new MutationObserver(()=>quick.inert=body.classList.contains('open')).observe(body,{attributes:true,attributeFilter:['class']});
refreshPlayer();
