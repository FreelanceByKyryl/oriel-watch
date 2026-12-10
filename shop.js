import { readPortrait, savePortrait, updatePortrait } from './portrait.js';
/* VALDOR — shop: multi-model 3D configurator + bag */
(function(){
'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.from(document.querySelectorAll(s));
const eur=n=>'€'+n.toLocaleString('en-US'),stage=$('#stage');
const MD=window.ORIEL_MODELS;
const COL={blue:{n:'Deep Blue',p:0,c:'#1d4f9c'},black:{n:'Onyx',p:300,c:'#1a1a1c'},green:{n:'Emerald',p:500,c:'#1f6b4a'},champagne:{n:'Champagne',p:1000,c:'#d9c28c'}};
const FINISH={original:{n:'Original finish',p:0,c:'#b6a58a'},...COL};
const STRAP={steel:{n:'Steel bracelet',d:0},leather:{n:'Black leather',d:-400}};
const qid=new URLSearchParams(location.search).get('w');
const saved=readPortrait();
const state={m:MD.find(m=>m.id===qid) ?? MD.find(m=>m.id===saved.model) ?? MD[0],theme:'original',strap:'leather'};
let dialTint=saved.model===state.m.id?saved.theme:null;
state.theme=dialTint??'original';
state.strap=saved.model===state.m.id?(saved.strap==='steel'?'steel':'leather'):(state.m.strap||'leather');
const price=(m,t,s)=>m.p+FINISH[t].p+STRAP[s].d;

/* bag */
let cart=[];
try{cart=JSON.parse(localStorage.getItem('oriel_cart3')||'[]')}catch(e){}
const parse=k=>{const a=String(k).split('|');return{m:MD.find(x=>x.id===a[0]),t:a[1],s:a[2]}};
cart=(Array.isArray(cart)?cart:[]).filter(x=>x&&Number.isInteger(x.q)).filter(x=>{const p=parse(x.k);return p.m&&Object.hasOwn(FINISH,p.t)&&Object.hasOwn(STRAP,p.s)&&x.q>0});
const save=()=>{try{localStorage.setItem('oriel_cart3',JSON.stringify(cart))}catch(e){}};
const drawer=$('#drawer'),veil=$('#veil'),dbody=$('#dbody');
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('show'),2400)}
function renderCart(){
  const n=cart.reduce((a,x)=>a+x.q,0),tot=cart.reduce((a,x)=>{const p=parse(x.k);return a+x.q*price(p.m,p.t,p.s)},0);
  $('#cartn').textContent=n;$('#dtot').textContent=eur(tot);
  dbody.innerHTML=cart.length?cart.map(x=>{
    const p=parse(x.k);
    return '<div class="row"><div class="dot" style="background:'+FINISH[p.t].c+';border-color:'+p.m.mc+'"></div><div><h4>'+p.m.n+'</h4><small>'+FINISH[p.t].n+' · '+STRAP[p.s].n+'</small><div class="qty"><button data-q="'+x.k+':-1">−</button><span>'+x.q+'</span><button data-q="'+x.k+':1">+</button></div></div><b>'+eur(price(p.m,p.t,p.s)*x.q)+'</b></div>';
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
  save();renderCart();toast(state.m.n+' · '+FINISH[state.theme].n+' added to your bag');openCart();
});
renderCart();

/* The original photograph stays visible while the model and its materials load. */
const portrait = $('#portrait');
const canvas = $('#shop-canvas');
const note = $('#view-note');
let view = 'front';
let wantsScene = true;
let viewer;
let viewerPromise;
let selection = 0;
let unavailable = false;
let pendingCamera = null;

function updatePhoto() {
  updatePortrait(portrait, state.m.id, dialTint, state.strap);
  portrait.querySelector('img').alt = state.m.n + ' studio portrait';
  savePortrait(state.m.id, dialTint, state.strap);
}

function updateButtons() {
  stage.dataset.view = view;
  for (const button of $$('#views button')) {
    const active = button.dataset.v === view;
    button.classList.toggle('on',active);
    button.setAttribute('aria-pressed',String(active));
    button.disabled = unavailable && button.dataset.v !== 'front';
  }
}

function showFallback() {
  unavailable = true;
  view = 'front';
  stage.dataset.render = 'fallback';
  canvas.tabIndex = -1;
  note.textContent = '3D is unavailable on this device. Showing the studio photograph.';
  updateButtons();
}

async function showModel(resetView = false) {
  if (unavailable || !wantsScene) return;
  const request = ++selection;
  const model = state.m;
  try {
    if (!viewerPromise) {
      viewerPromise = import('./shop-scene.js').then(({createShopScene}) =>
        createShopScene(canvas, showFallback));
    }
    viewer = await viewerPromise;
    if (request !== selection || unavailable) return;
    if (viewer.activeModel !== model.id) {
      // While the old watch is still dissolving, the dust is the loading state: only say so if it drags on.
      const quiet = stage.dataset.render === 'mesh';
      const timer = setTimeout(() => {if (request === selection) note.textContent = 'Loading the watch…';},quiet ? 1400 : 0);
      const loaded = await viewer.load(model,fraction => {
        if (request === selection && fraction < 1 && !quiet) note.textContent = 'Loading the watch… '+Math.round(fraction*100)+'%';
      }).finally(() => clearTimeout(timer));
      if (request !== selection || unavailable) return;
      const swapped = await viewer.mount(model, loaded);
      if (!swapped || request !== selection || unavailable) return;
    }
    viewer.applyFinish(dialTint, state.strap);
    viewer.setView(view,resetView);
    if (pendingCamera) {
      viewer.orbit(pendingCamera.x, pendingCamera.y);
      pendingCamera = null;
    }
    viewer.start();
    stage.dataset.render = 'mesh';
    note.textContent = 'Drag to rotate';
  } catch (error) {
    if (request !== selection) return;
    console.warn('VALDOR: unable to start the 3D viewer.',error);
    showFallback();
  }
}

function showView(name) {
  view = name;
  wantsScene = true;
  pendingCamera = null;
  updateButtons();
  showModel(true);
}

$('#sw').innerHTML = '<button data-c="original" class="original" aria-label="Original finish" title="Original finish"></button>' +
  Object.keys(COL).map(key=>'<button data-c="'+key+'" aria-label="'+COL[key].n+'" title="'+COL[key].n+'" style="background:'+COL[key].c+'"></button>').join('');
$('#models').innerHTML = MD.map(m=>'<button data-m="'+m.id+'">'+m.n+'</button>').join('');

function markSelection(selector, attribute, value) {
  for (const button of $$(selector)) {
    const active = button.dataset[attribute] === value;
    button.classList.toggle('on', active);
    button.setAttribute('aria-pressed', String(active));
  }
}

function refresh() {
  $('#price').textContent = eur(price(state.m,state.theme,state.strap));
  $('#cname').textContent = dialTint ? COL[dialTint].n : 'Original finish';
  $('#mname').textContent = state.m.n;
  $('#mlead').textContent = state.m.d;
  $('#spec-case').textContent = state.m.mat;
  $('#spec-bezel').textContent = state.m.bezel;
  document.title = 'VALDOR — Shop · '+state.m.n;
  canvas.setAttribute('aria-label',state.m.n+' in 3D. Drag or use the arrow keys to rotate.');
  markSelection('#sw button','c',dialTint ?? 'original');
  markSelection('#models button','m',state.m.id);
  markSelection('#strap button','s',state.strap);
}

$('#models').addEventListener('click',event=>{
  const button = event.target.closest('[data-m]');
  if (!button || button.dataset.m === state.m.id) return;
  state.m = MD.find(m=>m.id === button.dataset.m);
  wantsScene = true;
  state.theme = 'original';
  dialTint = null;
  view = 'front';
  selection++;
  pendingCamera = null;
  // With a live 3D watch on screen it dissolves into dust and the next one gathers; otherwise show the loading state.
  const morphing = !unavailable && !!viewer?.dissolve();
  if (!morphing) {
    viewer?.pause();
    stage.dataset.render = unavailable ? 'fallback' : 'loading';
  }
  if (!unavailable) note.textContent = '';
  const url = new URL(location.href);
  url.searchParams.set('w',state.m.id);
  history.replaceState(null,'',url);
  updateButtons();
  updatePhoto();
  refresh();
  showModel();
});

$('#sw').addEventListener('click',event=>{
  const button = event.target.closest('[data-c]');
  if (!button) return;
  dialTint = button.dataset.c === 'original' ? null : button.dataset.c;
  state.theme = dialTint ?? 'original';
  updatePhoto();
  refresh();
  wantsScene = true;
  showModel();
});

$('#strap').addEventListener('click',event=>{
  const button = event.target.closest('[data-s]');
  if (!button) return;
  state.strap = button.dataset.s;
  updatePhoto();
  refresh();
  wantsScene = true;
  showModel();
});

$('#views').addEventListener('click',event=>{
  const button = event.target.closest('[data-v]');
  if (button) showView(button.dataset.v);
});

function orbit(x,y) {
  if (unavailable) return;
  if (stage.dataset.render === 'mesh') {
    viewer.orbit(x,y);
    return;
  }
  if (pendingCamera) {
    pendingCamera.x += x;
    pendingCamera.y += y;
  } else {
    pendingCamera = {x,y};
    wantsScene = true;
    showModel();
  }
}

let pointer;
canvas.addEventListener('pointerdown',event=>{
  if (unavailable || !event.isPrimary || event.button !== 0) return;
  pointer = {id:event.pointerId,x:event.clientX,y:event.clientY};
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove',event=>{
  if (event.pointerId !== pointer?.id) return;
  const dx = event.clientX-pointer.x, dy = event.clientY-pointer.y;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  if (dx || dy) orbit(dx*.45,dy*.3);
});
canvas.addEventListener('lostpointercapture',()=>{ pointer = null; });
canvas.addEventListener('keydown',event=>{
  const delta = {ArrowLeft:[-15,0],ArrowRight:[15,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[event.key];
  if (!delta) return;
  event.preventDefault();
  orbit(...delta);
});

refresh();
updatePhoto();
try{sessionStorage.removeItem('oriel-transition')}catch{}
updateButtons();
showModel();
})();
