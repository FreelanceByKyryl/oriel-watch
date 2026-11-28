/* ORIEL — home page: custom inertial scroll + scroll-driven 3D timeline */
(function(){
'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.prototype.slice.call(document.querySelectorAll(s));
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const sm=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const FINE=matchMedia('(hover:hover) and (pointer:fine)').matches;
const root=document.documentElement;
const loader=$('#loader');

function fail(msg){loader.innerHTML='<p class="ld-err">'+msg+'</p>'}
if(!window.THREE||!window.Watch){fail('The 3D engine could not load. Please check your internet connection and reload the page.');return}
const T=THREE;

let renderer;
try{
  renderer=new T.WebGLRenderer({canvas:$('#gl'),antialias:true,alpha:true,powerPreference:'high-performance'});
}catch(e){fail('Your browser could not start WebGL.');return}
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
renderer.outputEncoding=T.sRGBEncoding;
renderer.toneMapping=T.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.05;
renderer.setClearColor(0x000000,0);

const scene=new T.Scene();
scene.environment=Watch.makeEnv(renderer);
const cam=new T.PerspectiveCamera(30,1,.05,80);
const rig=new T.Group();rig.rotation.order='YXZ';scene.add(rig);
const kl=new T.DirectionalLight(0xfff1dc,1.1);kl.position.set(-3,4,6);scene.add(kl);
const rl=new T.DirectionalLight(0x9db8ff,.7);rl.position.set(5,1,-3);scene.add(rl);

/* ---------- timeline (progress 0..1 → camera / watch state) ---------- */
const KF=[];let prev={yaw:0,pitch:0,D:5.4,px:0,py:0,E:0,front:1,lume:0,dark:0};
function k(p,o){prev=Object.assign({},prev,o);KF.push([p,prev])}
k(0,{});
k(.08,{});
k(.17,{yaw:-34,pitch:8,D:4.7,px:1.2});
k(.23,{yaw:-62,pitch:12,D:4.6});
k(.27,{});
k(.34,{yaw:-62,pitch:12,D:10.2,px:-.9,E:1});
k(.43,{});
k(.48,{yaw:-34,pitch:6,D:4.6,px:0,front:0});
k(.52,{yaw:0,pitch:0,D:2.3,E:0});
k(.58,{D:1.1});
k(.66,{D:.85,yaw:6,pitch:-5});
k(.70,{yaw:-16,pitch:4,D:5.2,px:1.25,front:1,dark:.5});
k(.74,{dark:1,lume:1});
k(.79,{});
k(.83,{yaw:-180,pitch:0,D:4.9,px:-1.2,dark:0,lume:0});
k(.88,{yaw:-196,pitch:-6});
k(.93,{yaw:-330,pitch:8,px:1.25});
k(1,{yaw:-360,pitch:0,D:6.4,px:0});
const KEYS=['yaw','pitch','D','px','py','E','front','lume','dark'];
function sample(p){
  let i=0;
  while(i<KF.length-2&&p>KF[i+1][0])i++;
  const a=KF[i],b=KF[i+1],t=clamp((p-a[0])/(b[0]-a[0])),e=t*t*(3-2*t),o={};
  KEYS.forEach(key=>{o[key]=a[1][key]+(b[1][key]-a[1][key])*e});
  return o;
}

/* ---------- labels, rail, panels ---------- */
const LABS=[
  {k:'crystal',t:'Sapphire crystal',s:'Domed · anti-reflective',side:'up'},
  {k:'bezel',t:'Ceramic bezel',s:'120 clicks · lume pip',side:'down'},
  {k:'dial',t:'Dial',s:'Sunburst · applied indices',side:'up'},
  {k:'case',t:'Case',s:'904L steel · 300 m',side:'down'},
  {k:'movement',t:'Calibre ORI-01',s:'Balance · 28,800 vph',side:'up'},
  {k:'back',t:'Sapphire caseback',s:'Rotor in 22k gold',side:'down'}
];
LABS.forEach(l=>{
  const d=document.createElement('div');d.className='lab '+l.side;
  d.innerHTML='<i></i><div class="t"><b>'+l.t+'</b><small>'+l.s+'</small></div>';
  $('#labs').appendChild(d);l.el=d;
});
const RAIL=[['Dive',0],['Design',.17],['Anatomy',.34],['Inside',.58],['Lume',.74],['Finishes',.86],['Specs',.94]];
const rail=$('#rail');
rail.innerHTML=RAIL.map(r=>'<button data-go="'+r[1]+'"><span>'+r[0]+'</span><i></i></button>').join('');
const railBtns=$$('#rail button');
const panels=$$('.panel').map(el=>({el:el,a:+el.dataset.a,b:+el.dataset.b}));
const SECS=[[.12,'Dive'],[.27,'Design'],[.48,'Anatomy'],[.68,'Inside'],[.82,'Lume'],[.91,'Finishes'],[.975,'Specs'],[2,'Reserve']];
const pctEl=$('#pct'),secEl=$('#secname'),hint=$('#hint'),bgword=$('#bgword'),nav=$('.nav');

/* ---------- navigation ---------- */
function maxScroll(){return Math.max(1,root.scrollHeight-innerHeight)}
function goTo(p){
  const from=scrollY,to=clamp(p)*maxScroll(),t0=performance.now(),dur=RM?1:1600;
  (function step(n){
    const q=clamp((n-t0)/dur),e=q<.5?4*q*q*q:1-Math.pow(-2*q+2,3)/2;
    scrollTo(0,from+(to-from)*e);
    if(q<1)requestAnimationFrame(step);
  })(t0);
}
document.addEventListener('click',e=>{
  const a=e.target.closest('[data-go]');
  if(!a)return;e.preventDefault();goTo(+a.dataset.go);
});

/* ---------- cursor + mouse ---------- */
const cur=$('#cur');let mx=0,my=0,cx=0,cy=0,tx=0,ty=0;
addEventListener('pointermove',e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5;cx=e.clientX;cy=e.clientY;if(FINE)cur.classList.add('on')});
document.addEventListener('pointerover',e=>{if(e.target.closest)cur.classList.toggle('big',!!e.target.closest('a,button'))});
let curx=0,cury=0;

/* ---------- resize ---------- */
function resize(){
  renderer.setSize(innerWidth,innerHeight,false);
  cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();
}
addEventListener('resize',resize);

/* ---------- main loop ---------- */
let watch,prog=0,drive=0,last=performance.now(),t0=performance.now(),capI=-1,railI=-1,secI=-1,v3=new T.Vector3();
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.05,(now-last)/1000);last=now;
  const target=clamp(scrollY/maxScroll()),before=prog;
  prog+=(target-prog)*(RM?1:1-Math.exp(-dt*5));
  if(Math.abs(target-prog)<2e-5)prog=target;
  drive+=(prog-before)*420;
const t=now/1000,s=sample(prog);kl.position.x=-3+Math.sin(t*.6)*4;
  const intro=RM?1:1-Math.pow(1-clamp((now-t0)/2600),3);
  const asp=cam.aspect;

  tx+=(mx-tx)*.05;ty+=(my-ty)*.05;
  const sx=Math.min(1,asp/1.5),portrait=asp<.9;
  rig.position.set(s.px*sx,s.py+(portrait?.55:0)+(prog<.1?Math.sin(t*.9)*.03:0),0);
  rig.rotation.y=s.yaw*Math.PI/180+tx*.22-(1-intro)*Math.PI*1.1;
  rig.rotation.x=s.pitch*Math.PI/180+ty*.14;
  const D=s.D*Math.max(1,1.1/(asp*1.15))*(1+(1-intro)*.9);
  cam.position.set(0,0,D);cam.lookAt(0,0,0);

  watch.update({t:t,ang:t*.55+drive,E:s.E,front:s.front,lume:s.lume,dark:s.dark,brace:1-sm(0,.5,s.E)});
  renderer.render(scene,cam);

  /* labels */
  const lo=sm(.30,.345,prog)*(1-sm(.43,.46,prog));
  LABS.forEach(l=>{
    if(lo<.01){if(l.el.style.opacity!=='0')l.el.style.opacity='0';return}
    v3.setFromMatrixPosition(watch.anchors[l.k].matrixWorld).project(cam);
    l.el.style.opacity=lo.toFixed(3);
    l.el.style.transform='translate3d('+((v3.x*.5+.5)*innerWidth).toFixed(1)+'px,'+((-v3.y*.5+.5)*innerHeight).toFixed(1)+'px,0)';
  });

  /* panels */
  panels.forEach(pn=>{
    const i=sm(pn.a,pn.a+.025,prog),o=i*(1-sm(pn.b-.025,pn.b,prog));
    pn.el.style.opacity=o.toFixed(3);
    pn.el.style.visibility=o>.01?'visible':'hidden';
    pn.el.style.transform='translateY('+(((1-i)*40)-sm(pn.b-.03,pn.b,prog)*40).toFixed(1)+'px)';
  });

  /* background word, nav, hud */
  bgword.style.opacity=(.95*(1-sm(.12,.22,prog))+.6*sm(.9,.97,prog)).toFixed(3);
  bgword.style.transform='translate3d('+(-prog*26+(prog>.9?(prog-.9)*0:0)).toFixed(2)+'vw,-52%,0)';
  nav.classList.toggle('solid',prog>.02);
  pctEl.textContent=Math.round(prog*100);
  hint.style.opacity=1-sm(0,.03,prog);
  let si=0;while(si<SECS.length-1&&prog>=SECS[si][0])si++;
  if(si!==secI){secI=si;secEl.textContent=SECS[si][1]}
  let ri=0;RAIL.forEach((r,i)=>{if(prog>=r[1]-.04)ri=i});
  if(ri!==railI){railI=ri;railBtns.forEach((b,i)=>b.classList.toggle('on',i===ri))}
  if(FINE){curx+=(cx-curx)*.2;cury+=(cy-cury)*.2;cur.style.transform='translate3d('+curx.toFixed(1)+'px,'+cury.toFixed(1)+'px,0)'}
}

/* ---------- boot ---------- */
const ldn=$('#ldn'),ldl=$('#ldl');
const setPct=v=>{ldn.textContent=v;ldl.style.transform='scaleX('+(v/100)+')'};
const tick=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,16)));
async function boot(){
  history.scrollRestoration='manual';scrollTo(0,0);
  setPct(8);
  try{
    await Promise.race([
      Promise.all([document.fonts.load('500 40px "Bodoni Moda"'),document.fonts.load('600 40px Manrope'),document.fonts.load('500 40px Manrope')]),
      new Promise(r=>setTimeout(r,3000))
    ]);
  }catch(e){}
  setPct(35);await tick();
  watch=Watch.build({theme:'blue',strap:'steel',aniso:renderer.capabilities.getMaxAnisotropy()});
  rig.add(watch.root);
  setPct(75);await tick();
  resize();
  watch.update({t:0,ang:0,E:0,front:1,lume:0,dark:0,brace:1});
  renderer.render(scene,cam);
  setPct(100);await tick();
  loader.classList.add('out');
  root.classList.remove('lock');
  t0=performance.now();last=t0;
  requestAnimationFrame(frame);
  setTimeout(()=>loader.remove(),1300);
}
boot().catch(err=>{console.error(err);fail('Something went wrong while building the watch. Open the browser console for details.')});
})();