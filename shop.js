import { T, Watch } from './watch.js';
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
  try{history.replaceState(null,'','?w='+state.m.id)}catch(err){}
  refresh();
  selectWatch?.(true);
});
$('#sw').addEventListener('click',e=>{
  const b=e.target.closest('[data-c]');if(!b)return;

  const hue={blue:'180deg',black:'0deg',green:'80deg',champagne:'0deg'};
  $('#portrait').style.filter='hue-rotate('+hue[b.dataset.c]+') saturate('+(b.dataset.c==='black'?.2:1)+')';
  state.theme=b.dataset.c;if(watch)watch.setTheme(state.theme);refresh();
});
$('#strap').addEventListener('click',e=>{
  const b=e.target.closest('[data-s]');if(!b)return;

  state.strap=b.dataset.s;if(watch)watch.setStrap(state.strap);refresh();
});
let watch=null,selectWatch;
const RM=matchMedia('(prefers-reduced-motion: reduce)').matches;
const cur={yaw:0,pitch:0,E:0,D:5.4,dark:0,lume:0};
refresh();
$('#portrait').src='assets/img/'+state.m.id+'.webp';

/* 3D viewer */
if(!Watch){
  stage.insertAdjacentHTML('beforeend','<p style="position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:24px;color:rgba(239,233,221,.6)">The 3D viewer could not load. Please check your internet connection.</p>');
  return;
}

let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('#gl'),antialias:true,alpha:true,powerPreference:'high-performance'})}
catch(e){stage.insertAdjacentHTML('beforeend','<p style="position:absolute;inset:0;display:grid;place-items:center;color:rgba(239,233,221,.6)">Your browser could not start WebGL.</p>');return}

renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.15;
renderer.setClearColor(0x000000,0);
const scene=new T.Scene();
Watch.studioEnvironment(renderer,scene);
const cam=new T.PerspectiveCamera(30,1,.05,80);
const pipeline=Watch.createPipeline(renderer,scene,cam);
const rig=new T.Group();rig.rotation.order='YXZ';scene.add(rig);
const kl=new T.DirectionalLight(0xfff1dc,1.1);kl.position.set(-3,4,6);scene.add(kl);
const rl=new T.DirectionalLight(0x9db8ff,.7);rl.position.set(5,1,-3);scene.add(rl);

function resize(){
  const w=stage.clientWidth||innerWidth,h=stage.clientHeight||innerHeight;
  pipeline.resize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();
}
if(window.ResizeObserver)new ResizeObserver(resize).observe(stage);
addEventListener('resize',resize);

const VIEWS={
  front:{yaw:0,pitch:0,E:0,D:5.4,dark:0,lume:0},
  side:{yaw:-58,pitch:10,E:0,D:5,dark:0,lume:0},
  back:{yaw:-180,pitch:0,E:0,D:5,dark:0,lume:0},
  parts:{yaw:-62,pitch:12,E:1,D:11.7,dark:0,lume:0},
  lume:{yaw:0,pitch:0,E:0,D:5.4,dark:1,lume:1}
};
let view='photo';
function showView(name){
  view=name;
  stage.classList.toggle('photograph',name==='photo');
  if(name!=='photo')Object.assign(tgt,VIEWS[name]);
  $$('#views button').forEach(button=>button.classList.toggle('on',button.dataset.v===name));
}
stage.classList.add('photograph');
const tgt=Object.assign({},VIEWS.front);
$('#views').addEventListener('click',e=>{
  const b=e.target.closest('[data-v]');if(!b)return;
  showView(b.dataset.v);
  const pose={photo:'none',front:'rotate(-4deg)',side:'perspective(1200px) rotateY(25deg)',back:'rotate(8deg)',parts:'translateY(-12px) scale(.92)',lume:'rotate(-4deg)'};
  $('#portrait').style.transform=pose[b.dataset.v];

  $$('#views button').forEach(x=>x.classList.toggle('on',x===b));
});

let drag=false,lx=0,ly=0;
stage.addEventListener('pointerdown',e=>{if(e.target.closest('.views'))return;drag=true;lx=e.clientX;ly=e.clientY});
for(const type of ['pointerup','pointercancel'])addEventListener(type,()=>{drag=false});
addEventListener('pointermove',e=>{
  if(!drag)return;
  tgt.yaw+=(e.clientX-lx)*.45;
  tgt.pitch=clamp(tgt.pitch+(e.clientY-ly)*.25,-40,40);
  lx=e.clientX;ly=e.clientY;
});

let last=performance.now(),intro=0,onScreen=true;
if(window.IntersectionObserver)new IntersectionObserver(([entry])=>{
  onScreen=entry.isIntersecting;
}).observe(stage);
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(document.hidden||!onScreen||view==='photo')return;
  const t=now/1000,k=RM?1:1-Math.exp(-dt*5);
  kl.position.x=-3+Math.sin(t*.6)*4;
  intro=RM?1:Math.min(1,intro+dt/2.2);
  const ie=1-Math.pow(1-intro,3);
  Object.keys(VIEWS.front).forEach(key=>{cur[key]+=(tgt[key]-cur[key])*k});
  const sway=(!RM&&!drag&&view==='front')?Math.sin(t*.5)*7:0,asp=cam.aspect;
  rig.position.set(cur.E*.65,(RM?0:Math.sin(t*.9)*.03)+(asp<.9?.35:0),0);
  rig.rotation.y=(cur.yaw+sway)*Math.PI/180-(1-ie)*Math.PI*1.1;
  rig.rotation.x=cur.pitch*Math.PI/180;
  const D=cur.D*Math.max(1,1.1/(asp*1.15))*(1+(1-ie)*.6);
  cam.position.set(0,0,D);cam.lookAt(0,0,0);
  stage.style.setProperty('--dive-shadow',(1-cur.E*.75)*(1-cur.dark*.7));
  watch?.update({t:t,ang:t*.55,E:cur.E,front:1,lume:cur.lume,dark:cur.dark,brace:1-clamp(cur.E*1.6,0,1)});
  pipeline.render(dt,cur.lume);
}

const watches=new Map(),progress=$('#model-progress');
let selection=0;
selectWatch=async spin=>{
  const model=state.m,request=++selection;
  $('#portrait').src='assets/img/'+model.id+'.webp';
  $('#portrait').alt=model.n+' studio reference';
  if(spin)showView('photo');
  if(!watches.has(model.id)){
    progress.hidden=false;
    progress.value=0;
    watches.set(model.id,Watch.build({glb:model.glb,theme:model.theme,renderer,
      aniso:renderer.capabilities.getMaxAnisotropy(),onProgress:fraction=>{
        if(state.m===model)progress.value=fraction;
      }}));
  }
  const selected=watches.get(model.id);
  if(selected!==watch)progress.hidden=false;
  await selected.ready;
  if(request!==selection)return;
  progress.hidden=true;
  selected.setTheme(state.theme);
  selected.setMetal(model.mc,model.pc);
  selected.setStrap(state.strap);
  watch?.root.removeFromParent();
  watch=selected;
  rig.add(watch.root);
  if(spin&&!RM)cur.yaw=tgt.yaw-260;
};
function showArrival(){
  let id;
  try{
    id=sessionStorage.getItem('oriel-transition');
    sessionStorage.removeItem('oriel-transition');
  }catch{}
  const path='assets/img/'+id+'.jpg';
  if(RM||id!==state.m.id||!window.ORIEL_ASSETS.has(path))return;
  const image=new Image();
  image.className='watch-arrival';
  image.alt='';
  image.onload=()=>{
    stage.append(image);
    image.addEventListener('animationend',()=>image.remove(),{once:true});
  };
  image.src=path;
}
showArrival();
resize();
selectWatch(false);
requestAnimationFrame(frame);
})();
