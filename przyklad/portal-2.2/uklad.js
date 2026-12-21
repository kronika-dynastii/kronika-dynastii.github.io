const mobile = matchMedia('(max-width:760px)');
function switchLayout() {
  document.body.className = mobile.matches ? 'B' : 'A';
}
switchLayout();
mobile.addEventListener('change',switchLayout);
const viewport = document.querySelector('.viewport');
const center = element => element.getBoundingClientRect().left + element.offsetWidth/2;
function alignTree(){
  for(const branch of document.querySelectorAll('.branch')){
    const pair = branch.firstElementChild;
    const ring = pair.querySelector('i');
    const children = branch.querySelector(':scope > .children');
    const left = branch.getBoundingClientRect().left;
    branch.style.setProperty('--child', (center(pair.firstElementChild)-left)+'px');
    if(children){
      const anchor = center(ring || pair);
      pair.style.setProperty('--ring',(anchor-pair.getBoundingClientRect().left)+'px');
      children.style.setProperty('--parents',(anchor-children.getBoundingClientRect().left)+'px');
    }
  }
}
document.fonts.ready.then(()=>{
  alignTree();
  viewport.scrollLeft=(viewport.scrollWidth-viewport.clientWidth)/2;
  new ResizeObserver(alignTree).observe(document.querySelector('.tree'));
});
