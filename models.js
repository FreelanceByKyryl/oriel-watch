window.ORIEL_MODELS=[
{id:'abyssal',glb:'assets/models/abyssal.glb',n:'Abyssal 300',t:'Diver',p:8900,theme:'blue',m:['#cfd4da','#f4f6f8'],mc:'#d9dde2',pc:'#f3f5f8',dc:['#2a63b5','#06142e'],mat:'904L steel · 42 mm',d:'A 300 m professional diver in 904L steel, with a ceramic bezel, a sapphire crystal and a movement visible through the caseback.'},
{id:'aurelia',glb:'assets/models/aurelia.glb',n:'Aurelia 36',t:'Dress',p:18900,theme:'champagne',m:['#c9953a','#f6d98a'],mc:'#e0b04c',pc:'#f6dc8e',dc:['#f4e7c2','#8f7440'],mat:'18K yellow gold · 36 mm',d:'A slim dress watch in solid gold with a champagne sunburst dial, applied indices and hand-polished hands.'},
{id:'nocturne',glb:'assets/models/nocturne.glb',n:'Nocturne 41',t:'Daily',p:9600,theme:'black',m:['#34353a','#8d9097'],mc:'#4a4c51',pc:'#a8abb2',dc:['#3b3b3f','#050506'],mat:'Black steel · 41 mm',d:'Blacked-out steel with a matte dial and a green lume that glows through the night.'},
{id:'sylva',glb:'assets/models/sylva.glb',n:'Sylva 39',t:'Daily',p:15600,theme:'green',m:['#c98a70','#f3c9b4'],mc:'#d9977e',pc:'#f0c3ae',dc:['#2f8a62','#052217'],mat:'18K rose gold · 39 mm',d:'Rose gold and a forest-green sunburst dial. Quiet, warm and made to be worn every day.'}
];
(function(){
  const c=document.createElement('div');c.className='curtain';document.body.appendChild(c);
  document.addEventListener('click',e=>{
    const a=e.target.closest('a[href]');
    if(!a||a.target||a.download||e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    const h=a.getAttribute('href');
    if(!/\.html/.test(h)||/^https?:/.test(h))return;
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
