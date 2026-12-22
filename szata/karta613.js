const card = find('#card'), volume = find('#volume');
const relatives = new Map(familyData.people.map(person=>[person.id,person]));
function add(parent,tag,text='',cls=''){
  const node=document.createElement(tag);
  node.className=cls;
  node.textContent=text;
  parent.append(node);
  return node;
}
function dateLabel(value){
  const [year,month,day]=value.split('.').map(Number);
  const months='stycznia lutego marca kwietnia maja czerwca lipca sierpnia września października listopada grudnia'.split(' ');
  return day+' '+months[month-1]+' '+year+' r.';
}
function closeButton(dialog){
  const close=add(dialog,'button','×','close');
  close.setAttribute('aria-label','Zamknij');
  close.onclick=()=>dialog.close();
}
function showPerson(id){
  const person=relatives.get(id);
  const node=find('[data-id="'+id+'"]');
  const book=familyData.volumes[id];
  card.replaceChildren();
  closeButton(card);
  const portrait=add(card,'div','','portrait');
  const photo=node.querySelector('img');
  const frame=add(portrait,'div','','frame');
  if(photo)frame.append(photo.cloneNode());
  else frame.textContent=person.name[0];
  if(person.death)frame.classList.add('deceased');
  const identity=add(portrait,'div','','identity');
  add(identity,'small',node.classList.contains('king')?'Władca · '+cfg.title+'':node.classList.contains('heir')?'Dziedzic':person.death?'Zmarły władca':'Rodzina '+cfg.gen+'');
  add(identity,'h2',person.name).id='name';
  if(person.birth)add(identity,'div','Ur. '+dateLabel(person.birth),'date');
  if(person.death)add(identity,'div','† '+dateLabel(person.death),'date');
  const details=add(card,'div','','relations');
  add(details,'h3','Najbliższa rodzina');
  function kin(label,ids){
    if(!ids.length)return;
    const row=add(details,'div','','kin');
    add(row,'small',label);
    const links=add(row,'div');
    for(const key of ids){
      if(!relatives.has(key))continue;
      const button=add(links,'button',relatives.get(key).name);
      button.onclick=()=>showPerson(key);
    }
  }
  kin(person.parents?.length===1?'Znany rodzic':'Rodzice',person.parents||[]);
  kin('Małżeństwo',person.spouse_id?[person.spouse_id]:[]);
  kin('Dzieci',familyData.people.filter(p=>p.parents?.includes(id)).map(p=>p.id));
  if(book){
    const block=add(details,'div','','book-link');
    add(block,'small','Kronika postaci · Tom '+book.number);
    add(block,'div',book.first+' – '+book.last,'period');
    const open=add(block,'button','Otwórz tom '+book.number+'　→','read');
    open.onclick=()=>location.href='../portal-5.4/kronika.html?kampania='+campaignId+'&slot=P'+(cfg.slot+1)+'&czytaj='+familyData.volumes[id].index+'#books';
  }
  const jump=add(details,'button','Pokaż na drzewie','locate');
  jump.onclick=()=>{card.close();highlight=true;go(node)};
  if(!card.open)card.showModal();
  else card.querySelector('.close').focus();
  card.scrollTop=0;
}
function readVolume(person,book){
  let index=0;
  volume.replaceChildren();
  closeButton(volume);
  add(volume,'h2',person.name+' · Tom '+book.number).id='bookName';
  const page=add(volume,'div','','leaf');
  const bar=add(volume,'div','','bar');
  const prev=add(bar,'button','← Wstecz'),counter=add(bar,'span'),next=add(bar,'button','Dalej →');
  function draw(){
    page.replaceChildren();
    for(const [date,title,text] of book.entries.slice(index,index+3)){
      const entry=add(page,'div');
      add(entry,'small',date);
      add(entry,'h3',title);
      add(entry,'p',text);
    }
    prev.disabled=index===0;
    next.disabled=index+3>=book.entries.length;
    counter.textContent=(index+1)+'–'+Math.min(index+3,book.entries.length)+' / '+book.entries.length;
    volume.scrollTop=0;
  }
  prev.onclick=()=>{index-=3;draw()};
  next.onclick=()=>{index+=3;draw()};
  draw();
  volume.showModal();
}
for(const person of people){
  person.onclick=()=>showPerson(person.dataset.id);
}
for(const dialog of [card,volume])dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
});
document.fonts.ready.then(()=>{
  if(location.hash!=='#drzewo'){
    go(king);
    showPerson(king.dataset.id);
  }
});
