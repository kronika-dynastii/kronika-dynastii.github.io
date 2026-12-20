const stages=[
 ['Mod CK3','Podczas gry mod zapisuje w dzienniku CK3 daty wydarzeń, uczestników i oznaczenia graczy P1 oraz P2.',
 'M10 55H54M14 54V23H10V12H16V17H21V12H27V23H23V31H41V23H37V12H43V17H48V12H54V23H50V54M26 54V44Q32 34 38 44V54M18 29V36M46 29V36M32 30V6L42 9L32 13'],
 ['Kronika Analyzer','Po rozgrywce Analyzer odczytuje dziennik, pomija powtórzenia i przypisuje wpisy do właściwej kampanii.',
 'M17 49V13Q17 8 12 8H45Q51 8 51 15V28M17 22H7V13Q7 8 12 8M28 53H12Q7 53 7 47V43H26M24 17H44M24 24H36M24 31H30M45 32A10 10 0 1 0 45 52A10 10 0 1 0 45 32M52 49L59 56M41 42L44 45L50 39'],
 ['Portal','Po opublikowaniu raportu otwórz kampanię w bibliotece. Przeczytaj kronikę, sprawdź statystyki i zobacz drzewo genealogiczne.',
 'M32 18Q19 10 7 14V49Q19 45 32 53Q45 45 57 49V14Q45 10 32 18V53M13 21L25 24M13 28L25 31M13 35L22 37M39 24L51 21M39 31L51 28M39 38L48 35M32 10V4M26 11L23 6M38 11L41 6']
];
const side=document.body.dataset.show==='B';
stages.forEach(([title,copy,path],i)=>{
 const stage=document.createElement(side?'details':'div');
 stage.className='stage';
 const heading=side?'summary':'div';
 stage.innerHTML='<'+heading+' class="stageTitle"><span class="medal"><svg aria-hidden="true" viewBox="0 0 64 64"><path d="'+path+'"/></svg></span><span><em>Etap '+['I','II','III'][i]+'</em>'+title+'</span></'+heading+'><p>'+copy+'</p>';
 if(side){stage.name='steps';stage.open=i===0}
 document.querySelector('.steps').append(stage);
});
