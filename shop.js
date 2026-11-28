import { addPhotoLayers, readPortrait, savePortrait, updatePortrait } from './portrait.js';
/* ORIEL — shop: multi-model 3D configurator + bag */
(function(){
'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.prototype.slice.call(document.querySelectorAll(s));
const eur=n=>'€'+n.toLocaleString('en-US'),stage=$('#stage');
const MD=window.ORIEL_MODELS;
const COL={blue:{n:'Deep Blue',p:0,c:'#1d4f9c'},black:{n:'Onyx',p:300,c:'#1a1a1c'},green:{n:'Emerald',p:500,c:'#1f6b4a'},champagne:{n:'Champagne',p:1000,c:'#d9c28c'}};
const STRAP={steel:{n:'Steel bracelet',d:0},leather:{n:'Black leather',d:-400}};
const qid=new URLSearchParams(location.search).get('w');
const state={m:MD[Math.max(0,MD.findIndex(m=>m.id===qid))],theme:null,strap:'steel'};
const saved=readPortrait();
let dialTint=saved.model===state.m.id?saved.theme:null;
state.theme=dialTint??state.m.theme;
state.strap=saved.model===state.m.id&&saved.strap==='steel'?'steel':'leather';
const price=(m,t,s)=>m.p+COL[t].p+STRAP[s].d;

/* bag */
let cart=[];
try{cart=JSON.parse(localStorage.getItem('oriel_cart3')||'[]')}catch(e){}
const parse=k=>{const a=String(k).split('|');return{m:MD.find(x=>x.id===a[0]),t:a[1],s:a[2]}};
cart=(Array.isArray(cart)?cart:[]).filter(x=>x&&Number.isInteger(x.q)).filter(x=>{const p=parse(x.k);return p.m&&COL[p.t]&&STRAP[p.s]&&x.q>0});
const save=()=>{try{localStorage.setItem('oriel_cart3',JSON.stringify(cart))}catch(e){}};
const drawer=$('#drawer'),veil=$('#veil'),dbody=$('#dbody');
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2400)}
function renderCart(){
  const n=cart.reduce((a,x)=>a+x.q,0),tot=cart.reduce((a,x)=>{const p=parse(x.k);return a+x.q*price(p.m,p.t,p.s)},0);
  $('#cartn').textContent=n;$('#dtot').textContent=eur(tot);
  dbody.innerHTML=cart.length?cart.map(x=>{
    const p=parse(x.k);
    return '<div class="row"><div class="dot" style="background:'+COL[p.t].c+';border-color:'+p.m.mc+'"></div><div><h4>'+p.m.n+'</h4><small>'+COL[p.t].n+' · '+STRAP[p.s].n+'</small><div class="qty"><button data-q="'+x.k+':-1">−</button><span>'+x.q+'</span><button data-q="'+x.k+':1">+</button></div></div><b>'+eur(price(p.m,p.t,p.s)*x.q)+'</b></div>';
  }).join(''):'<p class="empty">Your bag is empty.</p>';
}
const openCart=()=>{drawer.classList.add('open');veil.classList.add('open');drawer.setAttribute('aria-hidden','false')};
const closeCart=()=>{drawer.classList.remove('open');veil.classList.remove('open');drawer.setAttribute('aria-hidden','true')};
dbody.addEventListener('click',e=>{
  const b=e.target.closest('[data-q]');if(!b)return;
  const i=b.dataset.q.lastIndexOf(':'),key=b.dataset.q.slice(0,i),it=cart.find(x=>x.k===key);if(!it)return;
  it.q+=+b.dataset.q.slice(i+1);if(it.q<=0)cart=(Array.isArray(cart)?cart:[]).filter(x=>x&&Number.isInteger(x.q)).filter(x=>x!==it);
  save();renderCart();
});
$('#cartbtn').addEventListener('click',openCart);
$('#dclose').addEventListener('click',closeCart);
veil.addEventListener('click',closeCart);
addEventListener('keydown',e=>{if(e.key==='Escape')closeCart()});
$('#checkout').addEventListener('click',()=>toast(cart.length?'Concept project — no payment is taken':'Add a watch first'));
$('#add').addEventListener('click',()=>{
  const key=state.m.id+'|'+state.theme+'|'+state.strap,it=cart.find(x=>x.k===key);
  if(it)it.q++;else cart.push({k:key,q:1});
  save();renderCart();toast(state.m.n+' · '+COL[state.theme].n+' added to your bag');openCart();
});
renderCart();

/* options UI */
const portrait = $('#portrait');
addPhotoLayers(portrait);
function showView(name) {
  stage.dataset.view = name;
  $('#view-note').textContent = ({side:'Angled photo preview',back:'Movement reference photo',parts:'Photographic breakdown'})[name] ?? '';
  $$('#views button').forEach(button => {
    const selected = button.dataset.v === name;
    button.classList.toggle('on', selected);
    button.setAttribute('aria-pressed', String(selected));
  });
}
function updateWatchPhoto() {
  updatePortrait(portrait, state.m.id, dialTint, state.strap);
  portrait.querySelector('img').alt=state.m.n+' studio reference';
  savePortrait(state.m.id,dialTint,state.strap);
}


$('#sw').innerHTML=Object.keys(COL).map(k=>'<button data-c="'+k+'" aria-label="'+COL[k].n+'" style="background:'+COL[k].c+'"></button>').join('');
$('#models').innerHTML=MD.map(m=>'<button data-m="'+m.id+'">'+m.n+'</button>').join('');
function refresh(){
  $('#price').textContent=eur(price(state.m,state.theme,state.strap));
  $('#cname').textContent=COL[state.theme].n;
  $('#mname').textContent=state.m.n;$('#mlead').textContent=state.m.d;
  document.title='ORIEL — Shop · '+state.m.n;
  $$('#sw button').forEach(x=>x.classList.toggle('on',x.dataset.c===state.theme));
  $$('#models button').forEach(x=>x.classList.toggle('on',x.dataset.m===state.m.id));
  $$('#strap button').forEach(x=>x.classList.toggle('on',x.dataset.s===state.strap));
}
$('#models').addEventListener('click',e=>{
  const b=e.target.closest('[data-m]');if(!b)return;
  if(b.dataset.m===state.m.id)return;
  state.m=MD.find(m=>m.id===b.dataset.m);state.theme=state.m.theme;
  dialTint=null;
  try{history.replaceState(null,'','?w='+state.m.id)}catch(err){}
  refresh();
  updateWatchPhoto();
  showView('front');
});
$('#sw').addEventListener('click',e=>{
  const b=e.target.closest('[data-c]');if(!b)return;

  dialTint=b.dataset.c;
  state.theme=dialTint;
  updateWatchPhoto();
  refresh();
});
$('#strap').addEventListener('click',e=>{
  const b=e.target.closest('[data-s]');if(!b)return;

  state.strap=b.dataset.s;
  updateWatchPhoto();
  refresh();
});
$('#views').addEventListener('click',event=>{
  const button=event.target.closest('[data-v]');
  if(button)showView(button.dataset.v);
});
refresh();
updateWatchPhoto();
showView('front');
})();
