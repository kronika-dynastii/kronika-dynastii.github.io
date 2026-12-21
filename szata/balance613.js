const design=document.currentScript.dataset.design;
function balance(data,active){
 const {wars_ended:n,wars_won:w,wars_lost:l,white_peace:p}=data;
 const valid=[n,w,l,p].every(x=>Number.isInteger(x)&&x>=0)&&n===w+l+p&&n>0;
 const share=valid?Math.round(100*w/n)+'%':'—';
 const chart=valid?'conic-gradient(#35634c 0 '+100*w/n+'%,#a98949 0 '+100*(w+p)/n+'%,#913329 0)':'#b9a98c';
 const results=[['Wygrane',w],['Białe pokoje',p],['Przegrane',l]].map(([label,val])=>'<div><i></i>'+label+'<b>'+(val??'—')+'</b></div>').join('');
 const feats=[['Wygrane wojny',w,0],['Zdobyte tytuły',data.titles_gained,1],['Utworzone tytuły',data.titles_created,3]].map(([label,val,index])=>
 '<div class="feat"><strong><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+groups[index][1]+'"/></svg></strong><b>'+(val??'—')+'</b><span>'+label+'</span></div>').join('');
 return '<div class="summary '+design+'"><div class="laurels"><h3>Osiągnięcia</h3>'+feats+'</div><div class="score"><h3>Bilans zakończonych wojen <b>· '+(n??'—')+'</b></h3><div class="breakdown"><div class="sealRate" style="--chart:'+chart+'"><div><b>'+share+'</b>zwycięstw</div></div><div class="outcomes">'+results+'</div></div><div class="ongoing">Trwające wojny kampanii <b>'+(active??'—')+'</b></div></div></div>';
}
function enhance(){
 const sheet=ledger.querySelector('article');
 if(!sheet||selected!==0)return;
 sheet.classList.add('military');
 const info=document.createElement('details');
 info.innerHTML='<summary>Szczegółowe statystyki wojskowe</summary>';
 info.append(sheet.querySelector('.columns'));
 sheet.innerHTML=balance(totals,cfg.active);
 sheet.append(info);
}
new MutationObserver(enhance).observe(ledger,{childList:true});
enhance();
