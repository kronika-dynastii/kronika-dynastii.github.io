const binding=document.currentScript.dataset.cover;
const shelf=get('.tomes');
shelf.dataset.cover=binding;
get('#books h2').innerHTML='<small>P'+(cfg.slot+1)+' · '+cfg.house+'</small>Kroniki';
function ordinal(value){
 const weights={I:1,V:5,X:10,L:50,C:100,D:500,M:1000};
 return Number(value)||[...value].reduce((sum,c,i)=>sum+weights[c]*(weights[c]<weights[value[i+1]]?-1:1),0);
}
const sourceIds=Object.keys(familyData.volumes);
const rulerIds=[...sourceIds].sort((a,b)=>ordinal(familyData.volumes[a].number)-ordinal(familyData.volumes[b].number));
const volumes=rulerIds.map(id=>familyData.volumes[id]);
const houseIndex=volumes.length;
const starts=volumes.map(v=>Number(v.first.split(' ').pop()));
const ends=volumes.map((v,i)=>starts[i+1]??Math.max(cfg.year,Number(v.last.split(' ').pop())));
const dynastyBook=document.createElement('button');
shelf.append(dynastyBook);
dynastyBook.onclick=()=>{
 const content=get('#reader div');
 content.replaceChildren();
 volumes.forEach((v,i)=>{
  const heading=document.createElement('h2');
  heading.textContent=['I · Siemowit','II · Czcibór'][i];content.append(heading);
  for(const [date,title,text] of v.entries){
   const h=document.createElement('h3'),p=document.createElement('p');
   h.textContent=date+' · '+title;p.textContent=text;content.append(h,p);
  }
 });
 get('#reader').showModal();get('#reader').scrollTop=0;
};
const corner='<svg viewBox="0 0 64 64" aria-hidden="true"><path fill="currentColor" stroke="#432508" d="M1 1H62L51 9H34Q34 16 24 16Q17 16 16 24Q16 34 9 34V51L1 62Z"/><path stroke="#633908" fill="none" d="M5 45V5H45M7 25Q9 11 25 7"/><circle cx="10" cy="10" r="3" fill="#613c14" stroke="#ffeda4"/></svg>';
const flower='<svg viewBox="0 0 120 25" aria-hidden="true"><path fill="none" stroke="currentColor" d="M0 13H47Q56 13 54 7Q51 2 47 7Q46 10 50 10M120 13H73Q64 13 66 7Q69 2 73 7Q74 10 70 10M60 2L66 13L60 23L54 13ZM29 13Q45 13 51 20M91 13Q75 13 69 20"/><path fill="currentColor" d="M60 7l3 6-3 6-3-6Z"/></svg>';
const titles=rulerIds.map(id=>familyData.people.find(p=>p.id===id).name).concat(cfg.house);
const states=volumes.map((v,i)=>i===houseIndex-1?'Tom bieżący':'Tom zamknięty').concat('Kronika dynastii');
[...shelf.children].forEach((btn,i)=>{
 const label=i===houseIndex?'Dzieje rodu':'Tom '+volumes[i].number;
 const years=i===houseIndex?'od '+(starts[0]??cfg.year):i===houseIndex-1?'od '+starts[i]:starts[i]+' – '+ends[i];
 btn.setAttribute('aria-label','Otwórz · '+label+' · '+titles[i]+' · '+states[i]);
 btn.innerHTML='<span class="binding"><span class="mounts">'+corner.repeat(4)+'</span><span class="ribs"></span><span class="frame"><span class="vol">'+label+'</span><span class="orn">'+flower+'</span><span class="crest"></span><span class="writer">'+titles[i]+'</span><span class="period">'+years+'</span><span class="orn">'+flower+'</span></span>'+
 (i===houseIndex?'<span class="clasp">❖</span>':'<span class="'+(i===houseIndex-1?'mark':'wax')+'">'+volumes[i].number+'</span>')+'</span><span class="state">'+states[i]+'</span>';
});

showPage();
