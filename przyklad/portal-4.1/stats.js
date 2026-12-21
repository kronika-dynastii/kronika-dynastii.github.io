const view=document.currentScript.dataset.view;
const groups=[
['Wojskowość','M4 3l4 1 11 14-2 2L4 7zM14 19l6-6M18 19l3 3M20 3l-4 1-4 5m-2 5-5 6-2-2 5-6M4 13l6 6M6 19l-3 3',
'wars_started Wypowiedziane wojny|wars_won Wygrane wojny|wars_lost Przegrane wojny|white_peace Białe pokoje|wars_ended Zakończone wojny|civil_wars Wojny domowe|active_civil_wars Trwające wojny domowe|battles_total Bitwy|battles_won Wygrane bitwy|battles_lost Przegrane bitwy'],
['Władza','M2 6l5 5 5-8 5 8 5-5-3 11H5zM5 20h14M12 11v2',
'titles_created Utworzone tytuły|titles_gained Zdobyte tytuły|titles_lost Utracone tytuły|titles_revoked Odebrane tytuły|primary_title_changes Zmiany głównego tytułu|rank_promotions Awanse|rank_demotions Degradacje|legitimacy Prawowitość|dread Postrach|tyranny Tyrania'],
['Dynastia','M9 2h6v5H9zM12 7v5M4 16v-4h16v4M2 16h5v5H2zM17 16h5v5h-5zM12 12v8',
'children_born Narodziny dzieci|grandchildren_born Narodziny wnuków|successions Sukcesje|marriages Małżeństwa|children_married Śluby dzieci|spouse_deaths Zgony małżonków|child_deaths Zgony dzieci|grandchild_deaths Zgony wnuków|heir_deaths Zgony dziedziców'],
['Państwo','M3 21V4h3v3h3V4h2v6h2V4h2v3h3V4h3v17zM10 21v-5a2 2 0 0 1 4 0v5',
'realm_counties Hrabstwa w państwie|personal_counties Hrabstwa w domenie|titles_granted Nadane tytuły|granted_counties Nadane hrabstwa|granted_duchies Nadane księstwa|granted_kingdoms Nadane królestwa|council_appointments Powołania do rady|council_departures Odejścia z rady'],
['Społeczeństwo','M12 3a3 3 0 1 0 .1 0M6 21v-4a6 6 0 0 1 12 0v4zM5 6a3 3 0 0 0 0 6M19 6a3 3 0 0 1 0 6M2 20v-4l2-2M22 20v-4l-2-2',
'faith_changes Zmiany wiary|culture_changes Zmiany kultury|captives_current Obecni jeńcy|executions Egzekucje|imprisonments Uwięzienia|prison_releases Zwolnienia z więzienia|captives_taken Pojmani jeńcy|captives_released Uwolnieni jeńcy|active_captive_days Dni niewoli obecnych jeńców|captive_days Dni zakończonej niewoli|captive_days_range Zakres dni niewoli|release_opinion Opinia za uwolnienie|ransom_received Otrzymany okup|ransom_releases Zwolnienia za okup|ransom_paid Zapłacony okup']
];
const totals=JSON.parse(get('#counts').textContent), ledger=get('#stats');
let selected=0;
function drawStats(){
 const second=false;
 const data=second?{}:totals;
 ledger.dataset.view=view;
 const icon=i=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+groups[i][1]+'"/></svg>';
 ledger.innerHTML='<div class="caption"><div><small>'+ ('P'+(cfg.slot+1)+' · '+cfg.name)+'</small><h1>Statystyki</h1></div><div>'+cfg.stamp+'</div></div><div class="statShelf"></div><div class="statRegister"></div><p class="note">0 = zero w raporcie &nbsp; · &nbsp; „—” = brak danych</p>';
 groups.forEach(([title,path,list],i)=>{
  const items=list.split('|');
  const rows=items.map(line=>{
   const k=line.split(' ')[0],n=data[k];
   return '<div class="entry" data-key="'+k+'"><span>'+line.slice(k.length+1)+'</span><b>'+(n==null?'<em aria-label="Brak danych">—</em>':Array.isArray(n)?n.join('–'):n.toLocaleString('pl-PL'))+'</b></div>';
  });
  const a=view==='A';
  if(!a){
   const btn=document.createElement('button');
   btn.innerHTML=icon(i)+title;
   btn.setAttribute('aria-pressed',String(i===selected));
   btn.onclick=()=>{selected=i;drawStats();get('.statShelf [aria-pressed=true]').focus({preventScroll:true})};
   get('.statShelf').append(btn);
   if(i!==selected)return;
  }
  const block=document.createElement('article');
  block.innerHTML='<h2>'+icon(i)+title+'</h2>'+(a?rows.slice(0,4).join('')+'<details><summary>Więcej ('+(rows.length-4)+')</summary>'+rows.slice(4).join('')+'</details>':'<div class="columns">'+rows.join('')+'</div>');
  get('.statRegister').append(block);
 });
}
new MutationObserver(drawStats).observe(bar,{attributes:true,attributeFilter:['data-active']});

showPage();drawStats();
