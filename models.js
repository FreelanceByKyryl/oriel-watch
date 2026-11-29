window.ORIEL_MODELS = [
  {
    id: 'abyssal', n: 'Abyssal 300', t: 'Open-work', p: 8900, theme: 'blue',
    glb: 'assets/models/abyssal.glb', mat: 'Rose gold · 42 mm', bezel: 'Polished rose gold',
    mc: '#dda990', pc: '#f6c7ac', m: ['#dda990','#f6c7ac'], dc: ['#ede9df','#777671'],
    d: 'An open-work dial exposes the gear train beneath a silver minute track. Its rose-gold case echoes the facets of the hands.'
  },
  {
    id: 'aurelia', n: 'Aurelia 36', t: 'Dress', p: 18900, theme: 'champagne',
    glb: 'assets/models/aurelia.glb', mat: 'Rose gold · 36 mm', bezel: 'Polished rose gold',
    mc: '#ddab91', pc: '#f9ccae', m: ['#ddab91','#f9ccae'], dc: ['#f4f0e9','#b5aca1'],
    d: 'Slender rose-gold markers follow the edge of an ivory dial. A date window at six balances the long, faceted hands.'
  },
  {
    id: 'nocturne', n: 'Nocturne 41', t: 'Chronograph', p: 9600, theme: 'black',
    glb: 'assets/models/nocturne.glb', mat: 'Steel and rose gold · 41 mm', bezel: 'Polished rose gold',
    mc: '#c9cbd0', pc: '#f3bf9a', m: ['#c9cbd0','#f3bf9a'], dc: ['#434347','#151518'],
    d: 'Three recessed counters break the vertical grain of the black dial. A rose-gold bezel meets the brushed steel lugs.'
  },
  {
    id: 'sylva', n: 'Sylva 39', t: 'Chronograph', p: 15600, theme: 'green',
    glb: 'assets/models/sylva.glb', mat: 'Rose gold · 39 mm', bezel: 'Polished rose gold',
    mc: '#c7a087', pc: '#ebc9ab', m: ['#c7a087','#ebc9ab'], dc: ['#68625a','#312e2b'],
    d: 'Silver registers interrupt a graphite sunburst dial. Two pushers flank the crown of the softly polished rose-gold case.'
  }
];
(function(){
  const c=document.createElement('div');c.className='curtain';document.body.appendChild(c);
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href]');
    if(!a||a.target||a.download||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const h=a.getAttribute('href');
    if(!/\.html/.test(h)||/^https?:/.test(h)||a.dataset.sharedTransition)return;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    e.preventDefault();c.classList.add('go');setTimeout(()=>{location.href=h},620);
  });
  addEventListener('pageshow',e=>{if(e.persisted)c.classList.remove('go')});
})();

if(matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches){
  for(const button of document.querySelectorAll('.btn, .pill')){
    let bounds;
    button.addEventListener('pointerenter',()=>{bounds=button.getBoundingClientRect()});
    button.addEventListener('pointermove',event=>{
      if(!bounds)return;
      const x=(event.clientX-bounds.left-bounds.width/2)*.08;
      const y=(event.clientY-bounds.top-bounds.height/2)*.14;
      button.style.translate=x+'px '+y+'px';
    });
    button.addEventListener('pointerleave',()=>{button.style.translate=''});
  }
}
