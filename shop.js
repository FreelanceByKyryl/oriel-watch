/* ORIEL — shop: multi-model 3D configurator + bag */
(function(){
'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.prototype.slice.call(document.querySelectorAll(s));
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),eur=n=>'€'+n.toLocaleString('en-US'),stage=$('#stage');
const MD=window.ORIEL_MODELS;
const COL={blue:{n:'Deep Blue',p:0,c:'#1d4f9c'},black:{n:'Onyx',p:300,c:'#1a1a1c'},green:{n:'Emerald',p:500,c:'#1f6b4a'},champagne:{n:'Champagne',p:1000,c:'#d9c28c'}};
const STRAP={steel:{n:'Steel bracelet',d:0},leather:{n:'Black leather',d:-400}};
const qid=new URLSearchParams(location.search).get('w');
const state={m:MD[Math.max(0,MD.findIndex(m=>m.id===qid))],theme:null,strap:'steel'};
state.theme=state.m.theme;
const price=(m,t,s)=>m.p+COL[t].p+STRAP[s].d;

/* bag */
let cart=[];
try{cart=JSON.parse(localStorage.getItem('oriel_cart3')||'[]')}catch(e){}
const parse=k=>{const a=String(k).split('|');return{m:MD.find(x=>x.id===a[0]),t:a[1],s:a[2]}};
cart=cart.filter(x=>{const p=parse(x.k);return p.m&&COL[p.t]&&STRAP[p.s]&&x.q>0});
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
  it.q+=+b.dataset.q.slice(i+1);if(it.q<=0)cart=cart.filter(x=>x!==it);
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
function applyModel(spin){
  if(watch){watch.setMetal(state.m.mc,state.m.pc);watch.setTheme(state.theme);if(spin)cur.yaw-=240}
  refresh();
}
$('#models').addEventListener('click',e=>{
  const b=e.target.closest('[data-m]');if(!b)return;
  state.m=MD.find(m=>m.id===b.dataset.m);state.theme=state.m.theme;
  try{history.replaceState(null,'','?w='+state.m.id)}catch(err){}
  applyModel(true);
});
$('#sw').addEventListener('click',e=>{
  const b=e.target.closest('[data-c]');if(!b)return;
  state.theme=b.dataset.c;if(watch)watch.setTheme(state.theme);refresh();
});
$('#strap').addEventListener('click',e=>{
  const b=e.target.closest('[data-s]');if(!b)return;
  state.strap=b.dataset.s;if(watch)watch.setStrap(state.strap);refresh();
});
let watch=null;
const cur={yaw:0,pitch:0,E:0,D:5.4,dark:0,lume:0};
refresh();

/* 3D viewer */
if(!window.THREE||!window.Watch){
  stage.insertAdjacentHTML('beforeend','<p style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:24px;color:rgba(239,233,221,.6)">The 3D viewer could not load. Please check your internet connection.</p>');
  return;
}
const T=THREE;
let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('#gl'),antialias:true,alpha:true,powerPreference:'high-performance'})}
catch(e){stage.insertAdjacentHTML('beforeend','<p style="position:absolute;inset:0;display:grid;place-items:center;color:rgba(239,233,221,.6)">Your browser could not start WebGL.</p>');return}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
renderer.outputEncoding=T.sRGBEncoding;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.15;
renderer.setClearColor(0x000000,0);
const scene=new T.Scene();
scene.environment=Watch.makeEnv(renderer);
const cam=new T.PerspectiveCamera(30,1,.05,80);
const rig=new T.Group();rig.rotation.order='YXZ';scene.add(rig);
const kl=new T.DirectionalLight(0xfff1dc,1.1);kl.position.set(-3,4,6);scene.add(kl);
const rl=new T.DirectionalLight(0x9db8ff,.7);rl.position.set(5,1,-3);scene.add(rl);

function resize(){
  const w=stage.clientWidth||innerWidth,h=stage.clientHeight||innerHeight;
  renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
}
if(window.ResizeObserver)new ResizeObserver(resize).observe(stage);
addEventListener('resize',resize);

const VIEWS={
  front:{yaw:0,pitch:0,E:0,D:5.4,dark:0,lume:0},
  side:{yaw:-58,pitch:10,E:0,D:5,dark:0,lume:0},
  back:{yaw:-180,pitch:0,E:0,D:5,dark:0,lume:0},
  parts:{yaw:-62,pitch:12,E:1,D:10,dark:0,lume:0},
  lume:{yaw:0,pitch:0,E:0,D:5.4,dark:1,lume:1}
};
let view='front';
const tgt=Object.assign({},VIEWS.front);
$('#views').addEventListener('click',e=>{
  const b=e.target.closest('[data-v]');if(!b)return;
  view=b.dataset.v;Object.assign(tgt,VIEWS[view]);
  $$('#views button').forEach(x=>x.classList.toggle('on',x===b));
});

let drag=false,lx=0,ly=0;
stage.addEventListener('pointerdown',e=>{if(e.target.closest('.views'))return;drag=true;lx=e.clientX;ly=e.clientY});
addEventListener('pointerup',()=>{drag=false});
addEventListener('pointermove',e=>{
  if(!drag)return;
  tgt.yaw+=(e.clientX-lx)*.45;
  tgt.pitch=clamp(tgt.pitch+(e.clientY-ly)*.25,-40,40);
  lx=e.clientX;ly=e.clientY;
});

let last=performance.now(),intro=0;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.05,(now-last)/1000);last=now;
  const t=now/1000,k=1-Math.exp(-dt*5);
  kl.position.x=-3+Math.sin(t*.6)*4;
  intro=Math.min(1,intro+dt/2.2);
  const ie=1-Math.pow(1-intro,3);
  Object.keys(VIEWS.front).forEach(key=>{cur[key]+=(tgt[key]-cur[key])*k});
  const sway=(!drag&&view==='front')?Math.sin(t*.5)*7:0,asp=cam.aspect;
  rig.position.set(0,Math.sin(t*.9)*.03+(asp<.9?.35:0),0);
  rig.rotation.y=(cur.yaw+sway)*Math.PI/180-(1-ie)*Math.PI*1.1;
  rig.rotation.x=cur.pitch*Math.PI/180;
  const D=cur.D*Math.max(1,1.1/(asp*1.15))*(1+(1-ie)*.6);
  cam.position.set(0,0,D);cam.lookAt(0,0,0);
  watch.update({t:t,ang:t*.55,E:cur.E,front:1,lume:cur.lume,dark:cur.dark,brace:1-clamp(cur.E*1.6,0,1)});
  renderer.render(scene,cam);
}

async function boot(){
  try{
    await Promise.race([
      Promise.all([document.fonts.load('500 40px "Bodoni Moda"'),document.fonts.load('500 40px Manrope'),document.fonts.load('600 40px Manrope')]),
      new Promise(r=>setTimeout(r,3000))
    ]);
  }catch(e){}
  watch=Watch.build({theme:state.theme,strap:state.strap});
  watch.setMetal(state.m.mc,state.m.pc);
  rig.add(watch.root);
  resize();
  requestAnimationFrame(frame);
}
boot().catch(err=>console.error(err));
})();