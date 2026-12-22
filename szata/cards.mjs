export function validCard(card,id){
  return !!(card?.campaign?.id===id && card.players?.P1?.profile?.character &&
    Object.keys(card.players).every(k=>['P1','P2'].includes(k) && /^\d+(_plus)?$/.test(card.players[k]?.report_number)) &&
    Array.isArray(card.profile_participants) && Number.isSafeInteger(card.summary?.entries) && card.summary.entries>=0 &&
    Array.isArray(card.summary.years) && card.summary.years.every(Number.isFinite));
}
export async function fetchCards(background=false){
  try {
    // The archive workflow may publish its commit before Pages rebuilds.
    const path=background && location.hostname==='kronika-dynastii.github.io'
      ? 'https://raw.githubusercontent.com/kronika-dynastii/kronika-dynastii.github.io/main/data/karty.json'
      : 'data/karty.json';
    const response=await fetch(path,{cache:'no-cache',signal:AbortSignal.timeout(3000)});
    const payload=response.ok && await response.json();
    if(payload.version===1 && payload.cards)return payload.cards;
  } catch {}
  return background ? fetchCards(false) : {};
}
// Only the public projection is cached. Never store an authenticated live report.
const key='kd:library:1';
export function cached(uid){
  try {
    const value=JSON.parse(sessionStorage.getItem(key));
    if(value?.uid===uid && Date.now()-value.time<300000 && Array.isArray(value.catalog))
      return value;
  } catch {}
}
export function remember(uid,catalog,cards){
  try {
    if(!uid)sessionStorage.removeItem(key);
    else sessionStorage.setItem(key,JSON.stringify({uid,time:Date.now(),catalog,cards}));
  } catch {}
}
