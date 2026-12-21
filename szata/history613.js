let styleId=mobile.matches?'B':'A';mobile.addEventListener('change',()=>{styleId=mobile.matches?'B':'A';drawStats()});
const archive=JSON.parse(get('#records').textContent);
const sampleYears=cfg.series||[[867,3,2],[870,5,3],[875,6,5],[880,9,4],[885,7,6],[886,10,7],[887,13,6],[888,11,8]];
let demo=!cfg.piast, dynasty=true, compare=!solo;
function renderPast(){
 const article=ledger.querySelector('article');
 if(selected!==3||!article)return;
 const player=Number(bar.dataset.active), both=demo&&compare&&!solo;
 const rows=demo?sampleYears.slice(dynasty?0:4):archive;
 const cols=both?[1,2]:[player+1];
 const unit=demo?'Rok':'Nr raportu';
 const split=demo&&dynasty&&(!player||both||cfg.slot===1);
 const options=(id,label,state)=>'<button data-cmd="'+id+'" aria-pressed="'+state+'">'+label+'</button>';
 const controls='<div class="scope">'+options('king','Władca',!dynasty)+options('house','Dynastia',dynasty)+(demo&&!solo?options('pair','Porównaj P1 i P2',both):'')+'</div>';
 const names=['',solo?'P1 · '+cfg.house:'P1 · Gardomir','P2 · Wacław'];
 const key=cols.map(j=>'<span class="ink'+j+'">'+(solo&&j===1&&!split?'P1 · '+cfg.name+'':names[j])+'</span>').join('');
 const table='<details class="record"><summary>Tabela danych</summary><table><thead><tr><th>'+unit+'</th>'+cols.map(j=>'<th>P'+j+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr><td>'+r[0]+(r[3]?' · '+r[3]:'')+'</td>'+cols.map(j=>'<td>'+r[j]+'</td>').join('')+'</tr>').join('')+'</tbody></table></details>';
 const card=(name,list,j)=>'<div><span>'+name+'</span><b>'+(list.length===1?list[0][j]:list[0][j]+' → '+list.at(-1)[j])+'</b></div>';
 const rulers=!cfg.piast? (split?card(cfg.past,rows.slice(0,4),player+1)+card(cfg.name,rows.slice(4),player+1):card(cfg.name,rows,player+1)):split?card('P1 · Siemowit',rows.slice(0,4),1)+card('P1 · '+cfg.name+'',rows.slice(4),1):cols.map(j=>card(j===1?'P1 · '+cfg.name+'':'P2',rows,j)).join('');
 let graph='';
 if(rows.length){
 const x=i=>35+i*660/Math.max(1,rows.length-1);
 const y=n=>168-10*n;
 if(styleId==='A'){
 graph='<svg class="trend" viewBox="0 0 720 200" aria-hidden="true">'+[0,5,10,15].map(t=>'<path d="M25 '+y(t)+'H708"/><text x="10" y="'+(y(t)+5)+'">'+t+'</text>').join('')+(split?'<path class="boundary" d="M365 7V169"/>':'')+rows.map((r,i)=>'<text x="'+x(i)+'" y="191">'+r[0]+'</text>').join('')+cols.map(j=>'<g class="line'+j+'"><polyline points="'+rows.map((r,i)=>x(i)+','+y(r[j])).join(' ')+'"/>'+rows.map((r,i)=>'<circle cx="'+x(i)+'" cy="'+y(r[j])+'" r="5"><title>'+r[0]+' · P'+j+' · '+r[j]+'</title></circle>').join('')+'</g>').join('')+'</svg>';
 }else{
 graph='<div class="bars">'+rows.map((r,i)=>'<div class="pairRow '+(split&&i===4?'boundary':'')+'"><b>'+r[0]+'</b><div>'+cols.map(j=>'<div class="strip s'+j+'" style="width:'+r[j]*6+'%"><b>'+r[j]+'</b></div>').join('')+'</div></div>').join('')+'</div>';
 }
 }
 article.classList.add('past');
 const source=demo?'Symulacja':'Raporty P1';
 article.innerHTML='<div class="pastHead"><h3>Historia domeny</h3>'+controls+'</div><div class="context"><span>'+source+' · Hrabstwa w domenie</span><button id="mode">'+(demo?'Pokaż raporty P1':'Pokaż symulację')+'</button></div>'+
 (rows.length?'<div class="reigns">'+rulers+'</div><div class="legend">'+unit+key+'</div>'+graph+(split?'<div class="succ">◆ &nbsp; Zmiana władcy w '+cfg.change+' r. · '+cfg.past+' → '+cfg.name+'</div>':dynasty&&!demo?'<p>Brak danych o domenie Siemowita.</p>':'')+table:'<p>Brak raportów P2.</p>')+
 '<details class="record"><summary>Statystyki państwa · '+(player?'P2':'P1')+'</summary></details>';
 const counts=article._counts;
 if(counts)article.lastElementChild.append(counts);
 article.querySelectorAll('[data-cmd]').forEach(btn=>btn.onclick=()=>{
  const cmd=btn.dataset.cmd;
  if(cmd==='pair')compare=!compare;else dynasty=cmd==='house';
  renderPast();get('[data-cmd="'+cmd+'"]').focus({preventScroll:true});
 });
 get('#mode').hidden=true;get('#mode').onclick=()=>{demo=!demo;if(!demo&&player)choose(0);else renderPast()};
}
function attachPast(){
 if(selected!==3)return;
 const a=ledger.querySelector('article');
 if(!a)return;
 a._counts=a.querySelector('.columns');
 renderPast();
}
new MutationObserver(attachPast).observe(ledger,{childList:true});
drawStats();
