import { addPhotoLayers, readPortrait, updatePortrait } from './portrait.js';
/* ORIEL — home page: custom inertial scroll and studio photography */
(function(){
'use strict';
const $=s=>document.querySelector(s),$$=s=>Array.prototype.slice.call(document.querySelectorAll(s));
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const sm=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const FINE=matchMedia('(hover:hover) and (pointer:fine)').matches;
const root=document.documentElement;
const loader=$('#loader');

const photo = $('.studio-cover .watch-photo');
addPhotoLayers(photo);
function restorePortrait() {
  const {model, theme, strap} = readPortrait();
  updatePortrait(photo, model, theme, strap);
}
restorePortrait();
addEventListener('pageshow', restorePortrait);

// Keep the scroll chapters, with camera moves framed around the original photograph.
const poses = [
  [0, 0, 0, -8, 1], [.17, 0, -1, 7, 1.06], [.34, 3, 0, -18, .77],
  [.48, 0, 1, -4, 1.05], [.58, 0, 3, 1, 1.5], [.66, 0, 4, 4, 1.65],
  [.74, 0, 0, 0, 1.03], [.86, -3, -1, -12, 1.01], [.94, 1, -1, 4, 1.02],
  [1, 0, -4, 0, .88]
];
function movePortrait(progress) {
  let i = 0;
  while (i < poses.length - 2 && progress > poses[i + 1][0]) i++;
  const a = poses[i], b = poses[i + 1];
  const t = sm(a[0], b[0], progress);
  const mix = index => a[index] + (b[index] - a[index]) * t;
  const x = RM ? 0 : mix(1);
  const y = RM ? 0 : mix(2);
  photo.style.transform = `translate(-50%,-50%) translate(${x}vw,${y}vh) rotate(${RM ? 0 : mix(3)}deg) scale(${RM ? 1 : mix(4)})`;
  const split = sm(.25,.34,progress) * (1-sm(.43,.51,progress));
  const dive = sm(.47,.58,progress) * (1-sm(.65,.71,progress));
  const reverse = sm(.80,.85,progress) * (1-sm(.88,.93,progress));
  photo.style.setProperty('--separate', split);
  photo.style.setProperty('--inside', Math.max(dive,reverse));
  const lowLight = sm(.68,.74,progress) * (1-sm(.79,.83,progress));
  photo.style.setProperty('--photo-light', 1 - .34 * lowLight);
}

const RAIL=[['Dive',0],['Design',.17],['Anatomy',.34],['Inside',.58],['Lume',.74],['Finishes',.86],['Specs',.94]];
const rail=$('#rail');
rail.innerHTML=RAIL.map(r=>'<button data-go="'+r[1]+'"><span>'+r[0]+'</span><i></i></button>').join('');
const railBtns=$$('#rail button');
const panels=$$('.panel').map(el=>({el,a:+el.dataset.a,b:+el.dataset.b}));
for(const {el} of panels){
  const heading=el.querySelector('h1,h2');
  heading.innerHTML=heading.innerHTML.split(/<br\s*\/?\s*>/i).map(line=>
    '<span class="headline-line"><span>'+line+'</span></span>').join('');
}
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
const cur=$('#cur');let cx=0,cy=0;
addEventListener('pointermove',e=>{cx=e.clientX;cy=e.clientY;if(FINE)cur.classList.add('on')});
document.addEventListener('pointerover',e=>{if(e.target.closest)cur.classList.toggle('big',!!e.target.closest('a,button'))});
let curx=0,cury=0;

/* ---------- main loop ---------- */
let prog=0,last=performance.now(),railI=-1,secI=-1;
function frame(now){
  requestAnimationFrame(frame);
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(document.hidden)return;
  const target=clamp(scrollY/maxScroll());
  prog+=(target-prog)*(RM?1:1-Math.exp(-dt*5));
  if(Math.abs(target-prog)<2e-5)prog=target;
  movePortrait(prog);

  /* panels */
  panels.forEach(pn=>{
    const i=sm(pn.a,pn.a+.025,prog),o=i*(1-sm(pn.b-.025,pn.b,prog));
    pn.el.style.opacity=o.toFixed(3);
    if(o>.01&&!RM){
      pn.el.style.setProperty('--line-shift',100*(1-i)+'%');
      pn.el.style.setProperty('--line-shift-next',100*(1-i*i)+'%');
    }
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
loader.remove();
root.classList.remove('lock');
requestAnimationFrame(frame);
})();
