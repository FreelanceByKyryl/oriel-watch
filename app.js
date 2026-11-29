import {T, Watch} from './watch.js';
import {readPortrait, updatePortrait} from './portrait.js';
import {createInspector} from './home-inspector.js';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const clamp = value => Math.min(1, Math.max(0, value));
const smooth = (a, b, value) => {
  const t = clamp((value - a) / (b - a));
  return t*t*(3 - 2*t);
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const compact = matchMedia('(max-width: 900px)');
const canvas = $('#gl');
const cover = $('.studio-cover');
const portrait = $('.studio-cover .watch-photo');
const download = $('#model-progress');
const labs = $('#labs');
const rail = $('#rail');
const nav = $('.nav');
const pct = $('#pct');
const chapter = $('#secname');
const panels = all('.panel').map(el => ({el, start:+el.dataset.a, end:+el.dataset.b}));
const sections = [['Dive',0],['Design',.17],['Anatomy',.34],['Inside',.58],['Lume',.74],['Finishes',.86],['Specs',.94]];
const parts = [
  ['crystal','Sapphire crystal'],['bezel','Bezel'],['hands','Hands'],['dial','Dial'],
  ['case','Case'],['movement','Calibre ORI-01'],['caseback','Caseback']
];

const buttons = new Map(parts.map(([key,text],i) => {
  const button = document.createElement('button');
  button.type='button'; button.dataset.part=key; button.textContent=text;
  button.className='part-label '+(i%2?'below':'above');
  button.setAttribute('aria-label','Inspect '+text);
  button.addEventListener('click',()=>inspector?.enter(key,button));
  labs.append(button);
  return [key,button];
}));
const dots = sections.map(([label,at]) => {
  const btn=document.createElement('button');
  btn.type='button'; btn.dataset.go=at; btn.setAttribute('aria-label',label);
  btn.innerHTML='<span>'+label+'</span><i></i>';
  rail.append(btn);
  return btn;
});

let renderer, pipeline, scene, camera, rig, shadow, watch, inspector, fit;
let keyLight,rimLight,fillLight;
let currentSelection, generation=0, sceneReady=false;
let progress=0, last=performance.now(), clock=0;
let turnX=0, turnY=0, drag=null;
const pickPoint = new T.Vector3(), aim = new T.Vector3(), gear = new T.Vector3();
const cursor=$('#cur');
let pointerX=0, pointerY=0, cursorX=0, cursorY=0;

// Camera marks from the first revision: side profile, axial separation, then through the train.
const track=[];
let state={yaw:0,pitch:0,d:12,x:0,explode:0,front:1,lume:0,inside:0};
function mark(at,delta={}) {
  state={...state,...delta};
  track.push([at,state]);
}
mark(0); mark(.08);
mark(.17,{yaw:-34,pitch:8,d:6.2,x:1.2}); mark(.23,{yaw:-62,pitch:12,d:6.1}); mark(.27);
mark(.34,{yaw:-62,pitch:12,d:10.2,x:-.9,explode:1}); mark(.43);
mark(.48,{yaw:-34,pitch:6,d:4.6,x:0,front:0});
mark(.52,{yaw:0,pitch:0,d:2.3,explode:0,inside:.2});
mark(.58,{yaw:-15,pitch:12,d:1.38,inside:.85}); mark(.66,{yaw:10,pitch:17,d:.74,inside:1});
mark(.70,{yaw:-16,pitch:4,d:5.6,x:1.25,front:1,inside:0});
mark(.74,{lume:1}); mark(.79);
mark(.83,{yaw:-180,pitch:0,d:6.3,x:-1.2,lume:0}); mark(.88,{yaw:-196,pitch:-6});
mark(.93,{yaw:-330,pitch:8,x:1.25}); mark(1,{yaw:-360,pitch:0,d:9.5,x:0});
const sampled={}, keys=Object.keys(state);
function sample(p) {
  let i=0;
  while(i<track.length-2 && p>track[i+1][0])i++;
  const [a,from]=track[i], [b,to]=track[i+1], t=smooth(a,b,p);
  for(const k of keys)sampled[k]=from[k]+(to[k]-from[k])*t;
  return sampled;
}

function showPortrait(selection) {
  const model=window.ORIEL_MODELS.find(m=>m.id===selection.model) ?? window.ORIEL_MODELS.find(m=>m.id==='aurelia');
  updatePortrait(portrait,model.id,selection.theme,selection.strap);
  all('[data-case-spec]').forEach(el=>el.textContent=model.mat);
  return model;
}
function resize() {
  if(!pipeline)return;
  pipeline.resize(innerWidth,innerHeight);
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  const box=portrait.getBoundingClientRect();
  // Start the geometry at the studio image's screen position and apparent height.
  const height=portrait.offsetHeight||box.height;
  const visibleHeight=4.8*innerHeight/height;
  fit={d:visibleHeight/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2))),
    x:((box.left+box.width/2)/innerWidth-.5)*visibleHeight*camera.aspect,
    y:(.5-(box.top+box.height/2)/innerHeight)*visibleHeight};
}

async function loadSelection() {
  const selection=readPortrait(), signature=JSON.stringify(selection);
  if(signature===currentSelection)return;
  const model=showPortrait(selection);
  // pageshow can run before the first WebGL frame, especially on a warm load.
  if(!renderer)return;
  currentSelection=signature;
  const request=++generation;
  sceneReady=false; inspector?.dispose(); inspector=null;
  download.hidden=false;download.removeAttribute('value');
  const next=Watch.build({modelId:model.id,glb:model.glb,theme:selection.theme,strap:selection.strap||'leather',
    renderer,aniso:renderer.capabilities.getMaxAnisotropy(),onProgress(fraction){
      if(request===generation)download.value=fraction;
    }});
  await next.ready;
  if(request!==generation)return;
  download.hidden=true;
  watch?.root.removeFromParent();
  watch=next;
  watch.setMetal(model.mc,model.pc);
  rig.add(watch.root);
  inspector=createInspector({T,canvas,camera,rig,watch,
    markHover:key=>buttons.forEach((b,k)=>b.classList.toggle('hovered',key===k))});
  sceneReady=true;
  resize();
}
function unavailable(error) {
  console.warn('ORIEL: using studio photography because the 3D scene is unavailable.',error.message);
  download.hidden=true; sceneReady=false; canvas.hidden=true; labs.hidden=true;
  cover.style.opacity='1';
  document.body.classList.add('studio-only');
  $('.anatomy-panel p:last-child').textContent='The movement sits beneath the dial, protected by the case and its sapphire back.';
}
function init() {
  try{
    const options={alpha:true,antialias:true,powerPreference:'high-performance'};
    const context=canvas.getContext('webgl2',options)||canvas.getContext('webgl',options);
    if(!context)throw Error('WebGL unavailable');
    renderer=new T.WebGLRenderer({canvas,context,...options});
    renderer.outputColorSpace=T.SRGBColorSpace;
    renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=.89;
    renderer.setClearColor(0,0);
    scene=new T.Scene(); camera=new T.PerspectiveCamera(30,1,.025,100);
    rig=new T.Group(); rig.rotation.order='YXZ'; scene.add(rig);
    shadow=Watch.studioShadow(); scene.add(shadow);
    keyLight=new T.DirectionalLight(0xfff1df,1.8);
    rimLight=new T.DirectionalLight(0xd9e6f7,1.5);
    fillLight=new T.HemisphereLight(0xfff8ec,0x544637,.45);
    keyLight.position.set(-3,4,6);rimLight.position.set(4,1,-3);
    scene.add(keyLight,rimLight,fillLight);
    Watch.studioEnvironment(renderer,scene);
    pipeline=Watch.createPipeline(renderer,scene,camera);
  }catch(error){unavailable(error);}
  loadSelection().catch(unavailable);
}
addEventListener('resize',resize);
addEventListener('pageshow',()=>loadSelection().catch(unavailable));

// Hovered labels and ray hits open the same part on desktop and touch screens.
function positionLabels() {
  if(compact.matches)return;
  const lastEnd=[0,0];
  const labelSizes=[...buttons.values()].map(b=>[b.offsetWidth,b.offsetHeight]);
  for(const [i,[key]] of parts.entries()) {
    const button=buttons.get(key);
    const anchor=watch.anchors[key] || watch.anchors[key==='caseback'?'back':key] || watch.parts[key];
    if(!anchor)continue;
    pickPoint.setFromMatrixPosition(anchor.matrixWorld).project(camera);
    const x=(pickPoint.x*.5+.5)*innerWidth;
    const y=(.5-pickPoint.y*.5)*innerHeight;
    const parity=i%2;
    const [width,height]=labelSizes[i];
    const left=Math.min(innerWidth-width-8,Math.max(8,lastEnd[parity]+4,x-width*.5));
    lastEnd[parity]=left+width;
    const stem=30+(i%3)*7;
    const top=parity?y+stem:y-stem-height;
    button.style.transform='translate('+left.toFixed(1)+'px,'+top.toFixed(1)+'px)';
    button.style.setProperty('--pin-x',Math.min(width-4,Math.max(3,x-left))+'px');
    button.style.setProperty('--stem',stem+'px');
  }
}

function renderWatch(s,dt,now) {
  const narrow=compact.matches, mix=smooth(.06,.16,progress);
  const blend=1-smooth(.055,.137,progress);
  cover.style.opacity=blend.toFixed(3);
  if(blend>0 && !reduced.matches)cover.firstElementChild.style.translate=(-progress*85).toFixed(1)+'px 0';
  canvas.style.opacity=(1-blend).toFixed(3);
  const wide=camera.aspect, narrowAspect=Math.min(1,wide);
  const readScale=narrow?1.05:Math.max(1,1.55/wide);
  const macro=s.inside;
  let d=s.d*readScale;
  if(narrow){
    d*=1+(1/narrowAspect-1)*.4;
    const fitted=7.45/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*wide)+.7;
    d+=(Math.max(d,fitted)-d)*s.explode;
  }else{
    d+=s.explode*Math.max(0,16.5/wide-s.d+2.65);
  }
  const first=1-mix;
  d=d*mix+fit.d*first;
  const horizontal=narrow?0:s.x-.08*s.explode;
  const vertical=narrow?(s.explode*1.96+.58)*(1-macro):0;
  rig.position.set(horizontal*mix+fit.x*first,vertical*mix+fit.y*first,0);
  rig.rotation.set(T.MathUtils.degToRad(s.pitch+turnY),T.MathUtils.degToRad(s.yaw+turnX),
    T.MathUtils.degToRad(8*first),'YXZ');
  watch.update({t:clock,ang:clock*.82,E:s.explode,front:s.front,brace:1-smooth(0,.55,s.explode),lume:s.lume,dark:s.lume,open:smooth(.79,.84,progress)*(1-smooth(.88,.93,progress))});
  rig.updateMatrixWorld(true);
  aim.set(0,0,0);
  const focal=watch.anchors.gear || watch.parts.movement;
  if(focal&&macro>0){
    focal.getWorldPosition(gear);
    aim.copy(gear).multiplyScalar(macro);
    if(!narrow)aim.x-=.11*macro;
  }
  camera.position.copy(aim);camera.position.z+=d;
  camera.lookAt(aim);camera.updateMatrixWorld();
  const inspectable=s.explode>.77 && progress>=.305 && progress<.47;
  inspector.update(inspectable,dt);
  labs.hidden=!inspectable||Boolean(inspector.active);
  if(!labs.hidden)positionLabels();
  shadow.visible=!inspector.active && s.explode<.5 && s.front>.9 && s.inside<.01 && progress<.80;
  if(shadow.visible){
    shadow.position.copy(rig.position);shadow.position.y-=2.14;shadow.position.z-=.9;
    shadow.material.opacity=(1-2*s.explode)*(1-s.lume);
  }
  if(blend<1){
    keyLight.intensity=1.8*(1-.98*s.lume);
    rimLight.intensity=1.5*(1-.96*s.lume);
    fillLight.intensity=.45*(1-.98*s.lume);
    renderer.toneMappingExposure=.89-.49*s.lume;
    pipeline.render(dt,s.lume);
  }
}

const maxScroll=()=>Math.max(1,document.documentElement.scrollHeight-innerHeight);
let navigation=0;
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-go]');
  if(!button)return;
  event.preventDefault();
  inspector?.close();
  const from=scrollY, to=Number(button.dataset.go)*maxScroll();
  const id=++navigation, start=performance.now();
  function advance(now){
    if(id!==navigation)return;
    const t=reduced.matches?1:clamp((now-start)/1250);
    scrollTo(0,from+(to-from)*smooth(0,1,t));
    if(t<1)requestAnimationFrame(advance);
  }
  requestAnimationFrame(advance);
});
for(const type of ['wheel','touchstart'])addEventListener(type,()=>{navigation++},{passive:true});
canvas.addEventListener('pointerdown',event=>{
  if(!sceneReady||inspector?.active||event.button!==0)return;
  drag={x:event.clientX,y:event.clientY,yaw:turnX,pitch:turnY,id:event.pointerId};
});
addEventListener('pointermove',event=>{
  pointerX=event.clientX;pointerY=event.clientY;
  if(!drag||drag.id!==event.pointerId||inspector?.active)return;
  turnX=drag.yaw+(pointerX-drag.x)*.35;
  turnY=Math.min(65,Math.max(-65,drag.pitch+(pointerY-drag.y)*.25));
});
for(const type of ['pointerup','pointercancel','blur'])addEventListener(type,()=>{drag=null});
addEventListener('pointerdown',()=>{navigation++},{passive:true});
const fine=matchMedia('(hover:hover) and (pointer:fine)');
for(const {el} of panels){
  const heading=el.querySelector('h1,h2');
  heading.innerHTML=heading.innerHTML.split(/<br\s*\/?\s*>/i).map(line=>
    '<span class="headline-line"><span>'+line+'</span></span>').join('');
}

function frame(now){
  requestAnimationFrame(frame);
  const previousTime=last;
  const dt=Math.max(0,Math.min(.12,(now-last)/1000)); last=now;
  if(document.hidden)return;
  clock+=Math.max(0,Math.min(now-previousTime,1000))*.001;
  const target=clamp(scrollY/maxScroll());
  const prev=progress;
  progress+=(target-progress)*(reduced.matches?1:1-Math.exp(-dt*7));
  if(Math.abs(target-progress)<.0001)progress=target;
  if(!drag && Math.abs(progress-prev)>.00025){turnX*=Math.exp(-dt*10);turnY*=Math.exp(-dt*10);}
  if(sceneReady)renderWatch(sample(progress),dt,now);
  document.body.classList.toggle('in-mechanism',sceneReady && progress>.48 && progress<.68);
  if(inspector?.active)return;
  panels.forEach(({el,start,end})=>{
    const a=smooth(start,start+.022,progress), opacity=a*(1-smooth(end-.022,end,progress));
    el.style.opacity=opacity.toFixed(3);
    el.hidden=opacity<=.01;
    el.style.visibility=el.hidden?'hidden':'visible';
    el.style.setProperty('--line-shift',reduced.matches?'0%':(1-a)*100+'%');
    el.style.setProperty('--line-shift-next',reduced.matches?'0%':(1-a*a)*100+'%');
  });
  nav.classList.toggle('solid',progress>.02);
  pct.textContent=Math.round(progress*100);
  $('#hint').style.opacity=1-smooth(0,.04,progress);
  let current=0;
  sections.forEach(([,p],i)=>{if(progress>=p-.04)current=i;});
  chapter.textContent=sections[current][0];
  dots.forEach((btn,i)=>btn.classList.toggle('on',i===current));
  if(fine.matches && (pointerX||pointerY)){
    cursor.classList.add('on');
    cursorX+=(pointerX-cursorX)*.3;cursorY+=(pointerY-cursorY)*.3;
    cursor.style.transform='translate3d('+cursorX+'px,'+cursorY+'px,0)';
  }
}

// Paint the studio opening before allocating the 3D renderer.
showPortrait(readPortrait());
requestAnimationFrame(frame);
requestAnimationFrame(()=>requestAnimationFrame(init));
