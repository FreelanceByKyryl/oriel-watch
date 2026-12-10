/* VALDOR's photographic calibre and optional artist-supplied GLB assemblies. */
import * as T from 'three';
import {buildStraps, finishBracelet, loadStrapSurface, STRAP_TUCK} from './straps.js';
import {loadDialSurface, makeDialMaterial, mountDressIndices} from './dial-surface.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

const PI=Math.PI,TAU=PI*2;
const ADDONS='./vendor/three/examples/jsm/libs/';
const NODE_NAMES={
  crystal:['crystal','sapphire'], bezel:['bezel'], hands:['hands'],
  hour:['hour_hand','hand_hour','hour'], minute:['minute_hand','hand_minute','minute'],
  second:['second_hand','hand_second','second'], dial:['dial'], case:['case'],
  movement:['movement','calibre'], caseback:['caseback','back'],
  steel:['bracelet','steel_strap'], leather:['leather','leather_strap'],
  rotor:['rotor'], balance:['balance','balance_wheel']
};
const LUME_LAYER=1;
const LAYERS={crystal:3.3,bezel:2.4,hands:1.6,dial:.8,case:0,movement:-1.1,caseback:-2.3};
const REDUCED=matchMedia('(prefers-reduced-motion: reduce)').matches;
const registered=path=>window.ORIEL_ASSETS?.has(path);

function layerTravel(progress,index){
  const p=T.MathUtils.clamp((progress-index*.055)/.67,0,1);
  return p<.5?4*p*p*p:1-(-2*p+2)**3/2;
}

/* ---------------- textures ---------------- */
function tex(w,h,draw,srgb){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);
  if(srgb!==false)t.colorSpace=T.SRGBColorSpace;
  t.anisotropy=16;
  return t;
}
function brushedTex(){
  const t=tex(512,512,(g,w,h)=>{
    g.fillStyle='#8a8a8a';g.fillRect(0,0,w,h);
    for(let i=0;i<2600;i++){
      const y=Math.random()*h,x=Math.random()*w,l=60+Math.random()*260,v=90+Math.random()*120|0;
      g.strokeStyle='rgba('+v+','+v+','+v+','+(0.05+Math.random()*0.12)+')';
      g.lineWidth=0.6+Math.random()*0.8;
      g.beginPath();g.moveTo(x,y);g.lineTo(x+l,y);g.stroke();
    }
  },false);
  t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}
function knurlTex(){
  const t=tex(256,16,(g,w,h)=>{
    g.fillStyle='#000';g.fillRect(0,0,w,h);
    g.fillStyle='#fff';
    for(let i=0;i<w;i+=8)g.fillRect(i,0,4,h);
  },false);
  t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}
// Overlapping abrasive passes and fine tool marks on the movement plate.
function genevaTex(){
  return tex(512,512,(g,w,h)=>{
    g.fillStyle='#8f969c';g.fillRect(0,0,w,h);
    for(let row=-1;row<12;row++){
      for(let col=-1;col<13;col++){
        const cx=col*44+(row%2)*22,cy=row*44,rad=35;
        const sheen=g.createConicGradient(.7,cx,cy);
        ['#727a80','#a8afb2','#70787f','#b2b7b8','#727a80'].forEach((c,i)=>sheen.addColorStop(i/4,c));
        g.fillStyle=sheen;g.beginPath();g.arc(cx,cy,rad,0,TAU);g.fill();
        g.strokeStyle='#59616b48';g.lineWidth=.7;
        for(let r=3;r<rad;r+=2.1){g.beginPath();g.arc(cx,cy,r,0,TAU);g.stroke();}
      }
    }
  });
}
function wheelFinish(){
  return tex(512,512,(g,w,h)=>{
    const c=w/2;
    const sheen=g.createConicGradient(-.8,c,c);
    ['#b2a388','#eee5cf','#b7ab90','#e6dbc1','#b2a388'].forEach((color,i)=>sheen.addColorStop(i/4,color));
    g.fillStyle=sheen;g.fillRect(0,0,w,h);
    for(let r=1;r<w*.72;r+=1.35){
      g.lineWidth=.4+(1+Math.sin(r*4.7))*.22;
      g.strokeStyle='rgba(72,55,29,.32)';
      g.beginPath();g.arc(c,c,r,0,TAU);g.stroke();
    }
  });
}
// Calibrate the inlays to the baton lengths on each 384 px photographic dial.
const batonLayouts={
  nocturne:{inner:137,outer:165,width:3.8,short:{3:[162,170],6:[164,172],9:[161,168]},skip:[0],cy:194},
  aurelia:{inner:126,outer:166,width:4,short:{6:[155,172]}},
  sylva:{inner:138,outer:163,width:3.2,short:{0:[159,169],6:[159,169],9:[159,169]}},
  abyssal:{inner:148,outer:170,width:3,skip:[0,6]}
};
function fitBatons(plots,modelId){
  const layout=batonLayouts[modelId];
  if(!layout||!plots)return;
  const unit=.896/192;
  plots.children.filter(node=>node.isMesh).forEach((plot,i)=>{
    if(layout.skip?.includes(i)){plot.visible=false;return}
    const [inner,outer]=layout.short?.[i]||[layout.inner,layout.outer];
    const radius=(inner+outer)*.5*unit,angle=i*PI/6;
    if(modelId==='aurelia')plot.position.z=.099;
    plot.position.x=Math.sin(angle)*radius;
    plot.position.y=Math.cos(angle)*radius+(192-(layout.cy||192))*unit;
    plot.scale.set(layout.width*unit/.026,(outer-inner)*unit/.092,1);
  });
}

// Night view: the hands run in time-lapse (about 3 minutes of watch time per second) so the lume visibly travels.
let WARP=0,WARP_AT=performance.now();
function clockNow(lume){const n=performance.now();WARP+=lume*Math.min(.1,(n-WARP_AT)/1000)*180;WARP_AT=n;return new Date(Date.now()+WARP*1000)}
// A polished ridge separates the two planes of a dress hand all the way to its point.
function handBlade(length,width){
  const vertices=[0,-.078,0,-width,.105,0,0,length,0,width,.105,0,0,.085,.023];
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setIndex([0,4,1,1,4,2,2,4,3,3,4,0,0,1,2,0,2,3]);
  const blade=geometry.toNonIndexed();
  geometry.dispose();blade.computeVertexNormals();
  return blade;
}

let phosphorMap;
function applyPhosphor(mat){
  if(!phosphorMap){
    // Soft edges and fine grains give the luminous compound a recessed core.
    phosphorMap=tex(64,128,(g,w,h)=>{
      const pixels=g.createImageData(w,h);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const u=(x+.5)/w*2-1,v=(y+.5)/h*2-1;
        const edge=Math.max(Math.abs(u),Math.abs(v)**4);
        const grain=Math.sin(x*12.99+y*78.23)*43758.55;
        const value=245*(1-.83*edge**2.8)*(.92+.08*(grain-Math.floor(grain)));
        const i=(y*w+x)*4;
        pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value;pixels.data[i+3]=255;
      }
      g.putImageData(pixels,0,0);
    },false);
  }
  mat.color.set(0xc8d4c3);mat.roughness=.74;mat.metalness=0;
  mat.emissive.set(0x9de8be);mat.emissiveMap=phosphorMap;
}

const THEMES={
  blue:{d:['#2a63b5','#123a78','#06142e'],tx:'#f3f6fb',bz:['#1b4b94','#0b2656'],bn:'#ffffff'},
  black:{d:['#3b3b3f','#18181b','#050506'],tx:'#f1f1f1',bz:['#2b2b2f','#0a0a0b'],bn:'#f1f1f1'},
  green:{d:['#2f8a62','#14513a','#052217'],tx:'#f4f1e6',bz:['#1f6b4a','#0a3626'],bn:'#f2efe0'},
  champagne:{d:['#f4e7c2','#d3b676','#8f7440'],tx:'#2a1d08',bz:['#8a6a2a','#4e3612'],bn:'#f6e8bd'},
  ocean:{d:['#3b84cf','#14498c','#061a3a'],tx:'#f3f6fb',bz:['#1b4b94','#0b2656'],bn:'#ffffff'},
  ivory:{d:['#fbf5e4','#e4d7b3','#b9a778'],tx:'#2a1d08',bz:['#8a6a2a','#4e3612'],bn:'#f6e8bd'},
  carbon:{d:['#3a3a40','#1a1a1e','#050506'],tx:'#e8e8ea',bz:['#2b2b2f','#0a0a0b'],bn:'#f1f1f1'},
  forest:{d:['#3f8a62','#1b5a3f','#06241a'],tx:'#f4f1e6',bz:['#1f6b4a','#0a3626'],bn:'#f2efe0'},
  blush:{d:['#f8e6de','#e3bfb2','#b98a7e'],tx:'#3a2420',bz:['#8a6a2a','#4e3612'],bn:'#f6e8bd'},
  tapis:{d:['#3a6fae','#1a3f78','#07183a'],tx:'#f3f6fb',bz:['#c9ced6','#8d949e'],bn:'#ffffff',grid:true},
  panda:{d:['#f6f6f3','#e2e2dd','#b8b8b2'],tx:'#151515',bz:['#26262a','#0a0a0b'],bn:'#181818',subs:true,sub:'#1b1b1f'},
  burgundy:{d:['#9a2e42','#5c1626','#1f060c'],tx:'#f6ecec',bz:['#5c1626','#2a0a12'],bn:'#f6ecec'}
};

function dialTex(th){
  return tex(2048,2048,(g,w,h)=>{
    const c=w/2,R=c,K=R/.8;
    const gr=g.createRadialGradient(c,c,0,c,c,R);
    gr.addColorStop(0,th.d[0]);gr.addColorStop(.62,th.d[1]);gr.addColorStop(1,th.d[2]);
    g.fillStyle=gr;g.fillRect(0,0,w,h);
    for(let i=0;i<1100;i++){
      const a=Math.random()*TAU;
      g.fillStyle=Math.random()<.5?'rgba(255,255,255,'+(.015+Math.random()*.05)+')':'rgba(0,0,0,'+(.02+Math.random()*.07)+')';
      g.beginPath();g.moveTo(c,c);g.arc(c,c,R*1.42,a,a+.006+Math.random()*.01);g.closePath();g.fill();
    }
    if(th.grid){
      const cell=R/17;
      g.save();g.beginPath();g.arc(c,c,R*.98,0,TAU);g.clip();
      for(let x=-c;x<w+c;x+=cell){
        for(let y=-c;y<h+c;y+=cell){
          const gx=g.createLinearGradient(x,y,x+cell,y+cell);
          gx.addColorStop(0,'rgba(255,255,255,.16)');gx.addColorStop(.5,'rgba(0,0,0,0)');gx.addColorStop(1,'rgba(0,0,0,.28)');
          g.fillStyle=gx;g.fillRect(x+cell*.06,y+cell*.06,cell*.88,cell*.88);
        }
      }
      g.restore();
    }
    if(g.createConicGradient){
      const cg=g.createConicGradient(.5,c,c);
      [[0,0],[.08,.2],[.16,0],[.5,0],[.58,.2],[.66,0],[1,0]].forEach(s=>cg.addColorStop(s[0],'rgba(255,255,255,'+s[1]+')'));
      g.fillStyle=cg;g.fillRect(0,0,w,h);
    }
    g.strokeStyle=th.tx;g.globalAlpha=.9;
    for(let i=0;i<60;i++){
      const a=i*PI/30,big=i%5===0,r0=R*(big?.885:.93),r1=R*.975;
      g.lineWidth=big?7:4;g.beginPath();
      g.moveTo(c+Math.sin(a)*r0,c-Math.cos(a)*r0);g.lineTo(c+Math.sin(a)*r1,c-Math.cos(a)*r1);g.stroke();
    }
    g.globalAlpha=1;
    g.fillStyle=th.tx;g.textAlign='center';g.textBaseline='middle';
    const ls=v=>{if('letterSpacing' in g)g.letterSpacing=v};
    ls('14px');g.font='500 92px "Bodoni Moda",Georgia,serif';g.fillText('VALDOR',c,c-.3*K);
    if(th.subs){
      // Three recessed chronograph counters: running seconds, 30-minute and 12-hour totalisers.
      ls('6px');g.font='500 30px Manrope,Arial,sans-serif';g.fillStyle=th.tx;g.fillText('CHRONOGRAPH',c,c-.17*K);ls('0px');
      const counter=(ox,oy,ticks,step,labels,hand)=>{
        const x=c+ox*K,y=c+oy*K,r=.2*K;
        const ring=g.createRadialGradient(x-r*.3,y-r*.3,r*.1,x,y,r);
        ring.addColorStop(0,'#2e2e33');ring.addColorStop(1,th.sub);
        g.fillStyle=ring;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
        g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=5;g.beginPath();g.arc(x,y,r,0,TAU);g.stroke();
        g.strokeStyle='#f3f3ef';
        for(let i=0;i<ticks;i++){
          const a=i*TAU/ticks,big=i%step===0;
          g.lineWidth=big?5:3;g.beginPath();
          g.moveTo(x+Math.sin(a)*r*(big?.74:.82),y-Math.cos(a)*r*(big?.74:.82));
          g.lineTo(x+Math.sin(a)*r*.93,y-Math.cos(a)*r*.93);g.stroke();
        }
        g.fillStyle='#f3f3ef';g.font='500 28px Manrope,Arial,sans-serif';
        labels.forEach(([txt,a])=>g.fillText(txt,x+Math.sin(a)*r*.52,y-Math.cos(a)*r*.52));
        g.strokeStyle='#f3f3ef';g.lineWidth=6;g.beginPath();g.moveTo(x,y);
        g.lineTo(x+Math.sin(hand)*r*.8,y-Math.cos(hand)*r*.8);g.stroke();
        g.beginPath();g.arc(x,y,9,0,TAU);g.fillStyle='#f3f3ef';g.fill();
      };
      counter(-.42,0,60,5,[['20',PI/2],['40',PI*1.5],['60',0],['30',PI]],0);
      counter(.42,0,30,5,[['10',PI/2],['20',PI*1.5],['30',PI]],0);
      counter(0,.42,24,6,[['6',PI],['12',0]],0);
      return;
    }
    ls('9px');g.font='500 40px Manrope,Arial,sans-serif';g.fillText('AUTOMATIC',c,c+.29*K);
    g.globalAlpha=.7;g.font='500 34px Manrope,Arial,sans-serif';g.fillText('300 m / 1000 ft',c,c+.37*K);g.globalAlpha=1;
    ls('0px');
  });
}

function backTex(){
  return tex(2048,2048,(g,w,h)=>{
    const c=w/2,R=c;
    const gr=g.createRadialGradient(c,c,R*.7,c,c,R);
    gr.addColorStop(0,'#cdd2d8');gr.addColorStop(1,'#98a0a8');
    g.fillStyle=gr;g.fillRect(0,0,w,h);
    g.strokeStyle='rgba(60,66,74,.5)';g.lineWidth=3;
    [.78,.86,.97].forEach(f=>{g.beginPath();g.arc(c,c,R*f,0,TAU);g.stroke()});
    const txt='VALDOR  ·  MAISON  ·  CALIBRE 01  ·  AUTOMATIC  ·  300 M / 1000 FT  ·  SAPPHIRE CRYSTAL  ·  ';
    g.fillStyle='#3a4048';g.font='600 58px Manrope,Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';
    const rr=R*.915,n=txt.length;
    for(let i=0;i<n;i++){
      const a=i/n*TAU;
      g.save();g.translate(c+Math.sin(a)*rr,c-Math.cos(a)*rr);g.rotate(a);g.fillText(txt[i],0,0);g.restore();
    }
  });
}

/* ---------------- studio environment (HDR-like softboxes) ---------------- */
function makeEnv(renderer){
  const sc=new T.Scene();
  sc.add(new T.Mesh(new T.BoxGeometry(40,40,40),new T.MeshBasicMaterial({color:0x0a0a0c,side:T.BackSide})));
  const panel=(w,h,pos,k,col)=>{
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:new T.Color(col).multiplyScalar(k),side:T.DoubleSide}));
    m.position.set(pos[0],pos[1],pos[2]);m.lookAt(0,0,0);sc.add(m);
  };
  panel(14,8,[0,14,4],6,0xffffff);
  panel(8,12,[-13,3,9],5,0xfff3e0);
  panel(3,16,[14,2,-4],7,0xcfe0ff);
  panel(18,3,[0,-6,12],2.2,0xffffff);
  panel(10,6,[0,4,-16],3.5,0xffe2b0);
  const pm=new T.PMREMGenerator(renderer);
  const texture=pm.fromScene(sc,0.02).texture;
  pm.dispose();
  sc.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
  return texture;
}

/* ---------------- fade helper ---------------- */
function fade(g,o){
  g.visible=o>.01;
  if(!g.visible)return;
  if(g.userData.fo!==undefined&&Math.abs(g.userData.fo-o)<.002)return;
  g.userData.fo=o;
  g.traverse(ch=>{
    if(ch.isSprite||!ch.material)return;
    const ms=Array.isArray(ch.material)?ch.material:[ch.material];
    ms.forEach(m=>{if(m.userData.bo===undefined)m.userData.bo=m.opacity;m.opacity=m.userData.bo*o});
  });
}

/* ---------------- the watch ---------------- */
function buildCalibre(opts){
  opts=opts||{};
  let theme=opts.theme ?? null;
  let strapKind=opts.strap==='leather'?'leather':'steel';
  const mats=[],reg=m=>{mats.push(m);return m};
  const DS=T.DoubleSide;

  const brush=brushedTex(),knurlC=knurlTex(),gen=genevaTex();

  const steel=reg(new T.MeshStandardMaterial({color:0xd9dde2,metalness:1,roughness:.33,roughnessMap:brush,bumpMap:brush,bumpScale:.025,side:DS}));
  const polish=reg(new T.MeshStandardMaterial({color:0xf3f5f8,metalness:1,roughness:.06,side:DS}));
  const fpolish=reg(new T.MeshStandardMaterial({color:0xf3f5f8,metalness:1,roughness:.24,transparent:true,side:DS}));
  const gold=reg(new T.MeshStandardMaterial({color:0xdcae52,metalness:1,roughness:.22,side:DS}));
  const rhod=reg(new T.MeshStandardMaterial({color:0xc0c4c6,map:gen,metalness:.78,roughness:.43,side:DS}));
  const blued=reg(new T.MeshStandardMaterial({color:0x2146a8,metalness:.85,roughness:.22}));
  const ruby=reg(new T.MeshPhysicalMaterial({color:0xd0102e,metalness:0,roughness:.1,clearcoat:1,clearcoatRoughness:.05}));
  const dark=reg(new T.MeshStandardMaterial({color:0x07080a,metalness:.4,roughness:.45}));
  const lume=new T.MeshStandardMaterial({color:0xdcefe2,emissive:0x35ff95,emissiveIntensity:.05,roughness:.6,transparent:true});
  const glass=reg(new T.MeshPhysicalMaterial({
    color:0xe8f3f7,metalness:0,roughness:.035,ior:1.77,transmission:0,thickness:.035,
    clearcoat:.4,clearcoatRoughness:.075,transparent:true,opacity:.035,side:T.FrontSide,depthWrite:false
  }));
  const bsteel=reg(steel.clone());bsteel.transparent=true;
  const bpolish=reg(polish.clone());bpolish.transparent=true;

  const M=(geo,mat,x,y,z)=>{const m=new T.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);return m};
  const cylZ=(r1,r2,h,mat,seg)=>{const m=new T.Mesh(new T.CylinderGeometry(r1,r2,h,seg||40),mat);m.rotation.x=PI/2;return m};
  const lathe=(pts,mat,seg)=>{
    const m=new T.Mesh(new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),seg||128),mat);
    m.rotation.x=PI/2;return m;
  };

  /* ---- case ---- */
  const caseG=new T.Group();
  caseG.add(lathe([[.86,-.27],[.96,-.27],[.99,-.24],[.99,.16],[.96,.19],[.86,.19],[.84,.17],[.84,-.25],[.86,-.27]],steel,180));
  // Sweep a tapered lug down toward the spring bar, rounding the outside shoulder.
  function lugGeometry(sx,sy) {
    const points=[], indices=[];
    const rings=[[.63,.65,.146,.22,.005],[.74,.655,.14,.215,-.004],
      [.87,.644,.122,.186,-.023],[1.04,.62,.099,.148,-.062],[1.20,.585,.074,.096,-.103]];
    const corners=16;
    for(const [y,x,w,h,z] of rings){
      for(let j=0;j<corners;j++){
        const a=j*TAU/corners, c=Math.cos(a), n=Math.sin(a);
        const edge=v=>Math.sign(v)*Math.pow(Math.abs(v),.55);
        points.push(sx*(x+w*edge(c)),sy*y,z+h*edge(n));
      }
    }
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<corners;j++){
      const a=i*corners+j,b=i*corners+(j+1)%corners;
      indices.push(a,a+corners,b,b,a+corners,b+corners);
    }
    for(let j=1;j<corners-1;j++){
      const k=(rings.length-1)*corners;
      indices.push(0,j,j+1,k,k+j+1,k+j);
    }
    if(sx*sy<0)indices.reverse();
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setIndex(indices);g.computeVertexNormals();
    return g;
  }
  for(const sx of [-1,1])for(const sy of [-1,1])caseG.add(new T.Mesh(lugGeometry(sx,sy),steel));
  const flange=new T.Mesh(new T.RingGeometry(.8,.86,96),polish);flange.position.z=.08;caseG.add(flange);
  const crownMat=reg(steel.clone());crownMat.roughnessMap=null;crownMat.roughness=.24;crownMat.bumpMap=knurlC;crownMat.bumpScale=.025;
  const crown=new T.Mesh(new T.CylinderGeometry(.115,.115,.17,32),crownMat);
  crown.rotation.z=PI/2;crown.position.set(1.07,0,-.03);caseG.add(crown);
  const flutes=new T.InstancedMesh(new T.CapsuleGeometry(.006,.119,3,6),polish,38);
  const flute=new T.Object3D();flute.rotation.z=PI/2;
  for(let i=0;i<flutes.count;i++){
    const a=TAU*i/flutes.count;
    flute.position.set(1.072,Math.sin(a)*.114,-.03+Math.cos(a)*.114);
    flute.updateMatrix();flutes.setMatrixAt(i,flute.matrix);
  }
  caseG.add(flutes);
  const ccap=new T.Mesh(new T.CylinderGeometry(.1,.1,.02,32),polish);
  ccap.rotation.z=PI/2;ccap.position.set(1.16,0,-.03);caseG.add(ccap);
  // Chronograph pushers and a winding crown are separate solids on the case flank.
  if(['sylva','nocturne','tempest','rally'].includes(opts.modelId)){
    for(const sign of [-1,1]){
      const pusher=new T.Group();
      pusher.rotation.z=sign*.52;
      const tube=cylZ(.071,.082,.11,steel,32);
      tube.rotation.set(0,0,-PI/2);tube.position.x=.989;
      const button=cylZ(.092,.092,.091,polish,48);
      button.rotation.set(0,0,-PI/2);button.position.x=1.065;
      pusher.add(tube,button);caseG.add(pusher);
    }
  }
  const strapGroups=buildStraps(T,opts,{bsteel,bpolish});
  finishBracelet(T,strapGroups.steel);
  caseG.add(strapGroups.steel,strapGroups.leather);

  // The dress watches have a narrow rolled bezel that follows the perimeter of the dial.
  const bezelG=new T.Group();
  const bzMat=reg(new T.MeshStandardMaterial({metalness:1,roughness:.17,side:DS}));
  if(opts.modelId==='octant'){
    // Integrated-bracelet sport watch: an eight-sided bezel held by eight screws.
    const oct=new T.Shape(),Ro=1.1;
    for(let i=0;i<8;i++){const a=i*TAU/8+TAU/16;i?oct.lineTo(Math.cos(a)*Ro,Math.sin(a)*Ro):oct.moveTo(Math.cos(a)*Ro,Math.sin(a)*Ro);}
    const hole=new T.Path();hole.absarc(0,0,.87,0,TAU,true);oct.holes.push(hole);
    const ring=new T.Mesh(new T.ExtrudeGeometry(oct,{depth:.1,bevelEnabled:true,bevelThickness:.025,bevelSize:.025,bevelSegments:3,curveSegments:96}),reg(Object.assign(polish.clone(),{roughness:.36,metalness:.82,envMapIntensity:1.6})));
    ring.position.z=.125;bezelG.add(ring);
    const inner=new T.Mesh(new T.RingGeometry(.87,.9,128),polish);inner.position.z=.255;bezelG.add(inner);
    for(let i=0;i<8;i++){
      const a=i*TAU/8+TAU/16,screw=cylZ(.05,.05,.03,polish,24);
      screw.position.set(Math.cos(a)*.97,Math.sin(a)*.97,.27);bezelG.add(screw);
    }
  }else{
    bezelG.add(lathe([[.875,.12],[.96,.12],[.993,.145],[.995,.188],[.983,.211],
                      [.95,.234],[.918,.245],[.895,.239],[.877,.215],[.875,.12]],bzMat,192));
    bezelG.add(lathe([[.889,.218],[.9,.225],[.91,.238],[.899,.24],[.889,.218]],polish,192));
  }

  const crystalG=new T.Group();
  const radius=.9, curvature=5.8, edgeAngle=Math.asin(radius/curvature);
  const dome=new T.SphereGeometry(curvature,144,18,0,TAU,0,edgeAngle);
  dome.rotateX(PI/2);
  dome.translate(0,0,-curvature*Math.cos(edgeAngle)+.222);
  crystalG.add(new T.Mesh(dome,glass));
  const glassEdge=reg(new T.MeshPhysicalMaterial({
    color:0x8cafc2,metalness:.1,roughness:.12,clearcoat:1,transparent:true,
    opacity:.35,depthWrite:false,side:DS
  }));
  crystalG.add(lathe([[.894,.207],[.9,.211],[.9,.222],[.894,.225],[.894,.207]],glassEdge,144));

  /* ---- dial and index lume ---- */
  const dialG=new T.Group();
  if(opts.dialSurface?.dress)reg(mountDressIndices(T,dialG));
  const finish=opts.dialSurface ? makeDialMaterial(T,opts.dialSurface) : null;
  const dialMat=reg(finish ? finish.material : new T.MeshStandardMaterial({
    map:dialTex(THEMES[theme]||THEMES.black),metalness:.15,roughness:.52,transparent:true,side:DS
  }));
  const plateRadius=.896;
  const dialEdge=cylZ(plateRadius,plateRadius,.023,reg(rhod.clone()),160);
  dialEdge.position.z=.062;
  dialG.add(dialEdge,M(new T.CircleGeometry(plateRadius,192),dialMat,0,0,.085));
  applyPhosphor(lume);
  const luminousPlots=new T.Group();
  for(let i=0;i<12;i++){
    const angle=i*PI/6;
    const index=M(new T.BoxGeometry(.026,.092,.005),lume,
      Math.sin(angle)*.761,Math.cos(angle)*.761,.089);
    index.rotation.z=-angle;
    luminousPlots.add(index);
  }
  fitBatons(luminousPlots,opts.modelId);
  dialG.add(luminousPlots);

  /* ---- independently pivoted faceted hands ---- */
  const handsG=new T.Group();
  function hand(length,halfWidth,height){
    const group=new T.Group();
    const blade=handBlade(length,halfWidth);
    group.add(M(blade,fpolish,0,0,height));
    const slot=M(new T.BoxGeometry(halfWidth*.57,length*.5,.004),lume,0,length*.47,height+.023);
    group.add(slot);
    return group;
  }
  const hourH=hand(.54,.041,.111),minH=hand(.756,.031,.145),secH=new T.Group();
  secH.add(M(new T.BoxGeometry(.009,.97,.006),fpolish,0,.31,.183));
  secH.add(M(new T.BoxGeometry(.023,.115,.006),fpolish,0,-.122,.183));
  handsG.add(hourH,minH,secH);
  const cap=cylZ(.031,.027,.013,fpolish,40);cap.position.z=.189;handsG.add(cap);
  const pin=cylZ(.012,.012,.006,blued,32);pin.position.z=.199;handsG.add(pin);

  /* ---- movement ---- */
  const PITCH=.07,TH=.03,ZG=.045;
  const wheelGrain=wheelFinish();
  const brass=reg(new T.MeshStandardMaterial({color:0xc2a269,map:wheelGrain,roughness:.36,metalness:.86}));
  const socket=reg(new T.MeshStandardMaterial({color:0x382b2d,metalness:.78,roughness:.26}));
  const bearing=reg(new T.MeshPhysicalMaterial({color:0x720e34,metalness:.18,roughness:.22,
    clearcoat:1,ior:1.76}));
  function gearShape(n,rp){
    const st=TAU/n,ro=rp+.021,ri=rp-.021,s=new T.Shape();
    for(let i=0;i<n;i++){
      [[ri,-.3],[ro,-.16],[ro,.16],[ri,.3]].forEach((q,j)=>{
        const a=(i+q[1])*st,px=q[0]*Math.cos(a),py=q[0]*Math.sin(a);
        if(i||j)s.lineTo(px,py);else s.moveTo(px,py);
      });
    }
    s.closePath();
    if(rp>.15){
      const hub=rp*.2,rin=hub+.025,rout=ri-.03,cnt=rp>.25?5:4,seg=TAU/cnt;
      for(let k=0;k<cnt;k++){
        const a0=k*seg+.16,a1=(k+1)*seg-.16,p=new T.Path();
        p.absarc(0,0,rout,a0,a1,false);p.absarc(0,0,rin,a1,a0,true);p.closePath();s.holes.push(p);
      }
    }
    const c=new T.Path();c.absarc(0,0,.03,0,TAU,true);s.holes.push(c);
    return s;
  }
  function movementSide(hasRotor){
    const g=new T.Group(),an=[];
    const jewel=(x,y,z)=>{
      const r=new T.Mesh(new T.TorusGeometry(.034,.011,10,28),gold);r.position.set(x,y,z||.092);g.add(r);
      const seat=cylZ(.031,.031,.01,socket,32);seat.position.set(x,y,(z||.092)+.001);
      const j=lathe([[.005,0],[.024,0],[.026,.004],[.018,.012],[.009,.014],[.005,.01],[.005,0]],bearing,40);
      j.position.set(x,y,(z||.092)+.005);
      const pivot=cylZ(.006,.008,.008,polish,20);pivot.position.set(x,y,j.position.z+.013);
      g.add(seat,j,pivot);
    };
    const screw=(x,y,z)=>{
      const s=cylZ(.03,.03,.012,blued,20);s.position.set(x,y,z);g.add(s);
      const sl=M(new T.BoxGeometry(.048,.008,.006),dark,x,y,z+.007);sl.rotation.z=Math.random()*PI;g.add(sl);
    };
    /* gear train: every gear is placed and phased so its teeth mesh with the previous one */
    const spec=[[26,0],[18,-30],[22,-110],[12,-10]];
    let pv=null;
    spec.forEach((s,i)=>{
      const n=s[0],rp=n*PITCH/TAU,st=TAU/n;
      let gx=-.25,gy=.2,rot=0,sg=1;
      if(pv){
        const want=s[1]*PI/180,phi=pv.rot+Math.round((want-pv.rot)/pv.st)*pv.st,d=pv.rp+rp;
        gx=pv.x+d*Math.cos(phi);gy=pv.y+d*Math.sin(phi);
        rot=phi+PI-.5*st;sg=-pv.sg*pv.n/n;
      }
      const grp=new T.Group();grp.name="Gear "+(i+1);grp.userData.gearRatio=sg;grp.position.set(gx,gy,ZG);
      const geo=new T.ExtrudeGeometry(gearShape(n,rp),{depth:TH,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:1,curveSegments:10});
      geo.translate(0,0,-TH/2);
      const uv=geo.attributes.uv,pos=geo.attributes.position;
      for(let i=0;i<uv.count;i++)uv.setXY(i,.5+pos.getX(i)/(2.2*rp),.5+pos.getY(i)/(2.2*rp));
      grp.add(new T.Mesh(geo,brass));
      const pinion=cylZ(.066,.055,.017,brass,32);pinion.position.z=.022;grp.add(pinion);
      const shoulder=lathe([[rp*.74,.016],[rp*.75,.019],[rp*.765,.019],[rp*.766,.016]],brass,96);
      grp.add(shoulder);
      grp.add(cylZ(.035,.035,.09,polish,24));
      g.add(grp);
      an.push(ang=>{grp.rotation.z=rot+sg*ang});
      jewel(gx,gy);
      pv={x:gx,y:gy,rp,n,st,rot,sg};
    });
    for(const [x,y] of [[-.55,.44],[-.55,-.35],[.45,-.43],[.60,.19]]){
      const boss=cylZ(.054,.061,.018,rhod,32);boss.position.set(x,y,.023);g.add(boss);
      screw(x,y,.04);
    }
    /* balance wheel + hairspring */
    const bal=new T.Group();bal.name=hasRotor?"balance_rear":"balance";bal.position.set(.3,.36,.075);
    bal.add(M(new T.TorusGeometry(.17,.016,12,64),gold));
    for(let k=0;k<3;k++){const sp=M(new T.BoxGeometry(.34,.016,.014),gold);sp.rotation.z=k*TAU/6+.5;bal.add(sp)}
    for(let k=0;k<12;k++){const a=k*TAU/12,sc=cylZ(.012,.012,.012,blued,10);sc.position.set(Math.cos(a)*.17,Math.sin(a)*.17,.012);bal.add(sc)}
    const pts=[];
    for(let t=0;t<=4.5*TAU;t+=.12){const r=.025+.075*t/(4.5*TAU);pts.push(new T.Vector3(r*Math.cos(t),r*Math.sin(t),-.006))}
    bal.add(M(new T.TubeGeometry(new T.CatmullRomCurve3(pts),420,.0035,5,false),polish));
    g.add(bal);jewel(.3,.36,.1);
    an.push((ang,t)=>{bal.rotation.z=Math.sin(t*7)*1.25});
    /* bridges */
    const bridge=(a0,a1,r0,r1)=>{
      const s=new T.Shape();s.absarc(0,0,r1,a0,a1,false);s.absarc(0,0,r0,a1,a0,true);s.closePath();
      const m=new T.Mesh(new T.ExtrudeGeometry(s,{depth:.02,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:2,curveSegments:24}),rhod);
      m.position.z=.1;g.add(m);
      const rm=(r0+r1)/2;
      [a0+.09,a1-.09].forEach(a=>screw(rm*Math.cos(a),rm*Math.sin(a),.126));
    };
    bridge(1.75,2.95,.6,.76);
    bridge(4.35,6.1,.6,.76);
    /* rotor */
    if(hasRotor){
      const rs=new T.Shape();rs.absarc(0,0,.77,0,PI,false);rs.absarc(0,0,.2,PI,0,true);rs.closePath();
      [[.3,.95],[1.2,1.98],[2.2,2.84]].forEach(h=>{
        const p=new T.Path();p.absarc(0,0,.6,h[0],h[1],false);p.absarc(0,0,.32,h[1],h[0],true);p.closePath();rs.holes.push(p);
      });
      const rotor=new T.Mesh(new T.ExtrudeGeometry(rs,{depth:.022,bevelEnabled:true,bevelThickness:.005,bevelSize:.005,bevelSegments:2,curveSegments:48}),gold);
      rotor.name='rotor';rotor.position.z=.15;g.add(rotor);
      const hub=cylZ(.075,.075,.04,polish,32);hub.position.z=.15;g.add(hub);
      const rcap=cylZ(.03,.03,.012,ruby,20);rcap.position.z=.176;g.add(rcap);
      an.push(ang=>{rotor.rotation.z=ang*.32});
    }
    return {g,update:(ang,t)=>an.forEach(f=>f(ang,t))};
  }
  gen.wrapS=gen.wrapT=T.RepeatWrapping;
  const plateShape=new T.Shape();plateShape.absarc(0,0,.82,0,TAU,false);
  const plate=new T.Mesh(new T.ExtrudeGeometry(plateShape,{depth:.03,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:1,curveSegments:96}),rhod);
  plate.position.z=-.015;
  const mvInner=new T.Group();mvInner.position.z=-.12;
  const mvF=movementSide(false),mvB=movementSide(true);
  mvB.g.rotation.y=PI;
  mvInner.add(plate,mvF.g,mvB.g);
  const mvWrap=new T.Group();mvWrap.add(mvInner);

  /* ---- caseback ---- */
  const backG=new T.Group();
  backG.add(lathe([[.64,-.345],[.88,-.345],[.92,-.33],[.92,-.295],[.88,-.275],[.64,-.275],[.62,-.29],[.62,-.33],[.64,-.345]],steel,160));
  const backMat=reg(new T.MeshStandardMaterial({color:0xffffff,map:backTex(),metalness:.86,roughness:.29}));
  const engr=new T.Mesh(new T.RingGeometry(.64,.88,160,1),backMat);engr.rotation.y=PI;engr.position.z=-.3465;backG.add(engr);
  const bglass=new T.Mesh(new T.CircleGeometry(.63,96),glass);bglass.position.z=-.3;backG.add(bglass);

  /* ---- assemble ---- */
  const root=new T.Group();
  const P={crystal:crystalG,bezel:bezelG,hands:handsG,dial:dialG,caseG:caseG,movement:mvWrap,caseback:backG};
  Object.keys(P).forEach(k=>root.add(P[k]));

  const anchors={};
  const anchor=(k,part,x,y,z)=>{const o=new T.Object3D();o.position.set(x,y,z);part.add(o);anchors[k]=o};
  anchor('crystal',crystalG,0,.78,.27);
  anchor('bezel',bezelG,0,-.98,.22);
  anchor('dial',dialG,0,.7,.08);
  anchor('case',caseG,0,-.98,-.05);
  anchor('movement',mvWrap,0,.78,-.12);
  anchors.gear=mvF.g.getObjectByName('Gear 2');
  anchor('hands',handsG,0,.58,.15);
  anchor('back',backG,0,-.9,-.31);
  anchors.caseback=anchors.back;

  let lastEI=-1;
  const layers=Object.entries(LAYERS);
  function update(o){
    const E=o.E||0,f=o.front===undefined?1:o.front,lu=o.lume||0;
    layers.forEach(([name,distance],i)=>{
      const part=name==='case'?P.caseG:P[name];
      const e=layerTravel(E,i);
      part.position.z=distance*e;
      part.rotation.y=0;   // layers stay perfectly parallel: a clean exploded stack
    });
    fade(P.crystal,f);fade(P.dial,f);fade(P.hands,f);
    const br=o.brace===undefined?1:o.brace;
    strapGroups.open(o.open??0);
    fade(strapGroups[strapKind],br);
    strapGroups[strapKind==='steel'?'leather':'steel'].visible=false;
    // At rest the original photographed indices remain visible without duplicate markers.
    luminousPlots.visible=lu>.015||Boolean(opts.procedural);
    lume.emissiveIntensity=.012+lu*1.45;
    const ei=1-.88*(o.dark||0);
    if(Math.abs(ei-lastEI)>.002){lastEI=ei;mats.forEach(m=>{m.envMapIntensity=(m===dialMat ? .25 : .52)*ei})}
    const d=clockNow(lu),s=d.getSeconds()+d.getMilliseconds()/1000,m=d.getMinutes()+s/60,h=d.getHours()%12+m/60;
    hourH.rotation.z=-h*PI/6;minH.rotation.z=-m*PI/30;secH.rotation.z=-s*PI/30;
    const t=o.t||0,ang=o.ang||0;
    mvF.update(ang,t);mvB.update(ang,t);
  }
  function setTheme(n){
    theme=Object.hasOwn(THEMES,n)?n:null;
    if(finish){finish.setTheme(theme);return}
    const previous=dialMat.map;
    dialMat.map=dialTex(THEMES[theme]||THEMES.black);
    previous?.dispose();
  }
  function setStrap(k){strapKind=k==='leather'?'leather':'steel'}
  function setMetal(base,accent){
    steel.color.set(base);
    for(const m of [polish,fpolish,bzMat,crownMat])m.color.set(accent||base);
  }

  setTheme(theme);
  for(const [key,part] of Object.entries(P))part.name=key;
  P.steel=strapGroups.steel;
  P.leather=strapGroups.leather;
  P.case=P.caseG;
  P.hour=hourH;P.minute=minH;P.second=secH;
  root.traverse(node=>{if(node.isMesh&&node.material===lume)node.layers.enable(LUME_LAYER)});
  return {root,parts:P,anchors,update,setTheme,setStrap,setMetal,getTheme:()=>theme};
}

const modelCache=new Map();
function loadModel(path,renderer,progress){
  if(!modelCache.has(path)){
    const listeners=new Set([progress]);
    const draco=new DRACOLoader().setDecoderPath(ADDONS+'draco/gltf/');
    const ktx=renderer && new KTX2Loader().setTranscoderPath(ADDONS+'basis/').detectSupport(renderer);
    const loader=new GLTFLoader().setDRACOLoader(draco);
    if(ktx)loader.setKTX2Loader(ktx);
    const promise=loader.loadAsync(path,event=>{
      const fraction=event.total?event.loaded/event.total:.5;
      listeners.forEach(fn=>fn(fraction));
    }).finally(()=>{listeners.clear();draco.dispose();ktx?.dispose()});
    modelCache.set(path,{promise,listeners});
    promise.catch(()=>modelCache.delete(path));
  }else modelCache.get(path).listeners.add(progress);
  return modelCache.get(path).promise;
}

async function buildModel(source,opts){
  const root=new T.Group(),model=source.clone(true);
  root.add(model);
  const authored=Boolean(model.getObjectByProperty('name','ORIEL_'+opts.modelId)?.userData.orielCalibre);
  const surface=authored ? await loadDialSurface(T,opts.modelId,opts.aniso) : null;
  const nativeDial=surface ? makeDialMaterial(T,surface) : null;
  const names=new Map(),parts={},anchors={};
  const canonical=name=>name.toLowerCase().replace(/[\W_]/g,'');
  model.traverse(node=>{if(node.name)names.set(canonical(node.name),node)});
  for(const [part,aliases] of Object.entries(NODE_NAMES)){
    parts[part]=aliases.map(name=>names.get(canonical(name))).find(Boolean);
  }
  const required=[...Object.keys(LAYERS).filter(key=>key!=='hands'),'hour','minute','second'];
  const missing=required.filter(key=>!parts[key]);
  if(missing.length){
    throw new Error('unmatched parts: '+missing.join(', ')+'; exported nodes: '+
      ([...names.values()].map(node=>node.name).join(', ')||'(none)'));
  }
  const box=new T.Box3().setFromObject(parts.case),center=box.getCenter(new T.Vector3());
  const size=box.getSize(new T.Vector3());
  if(size.x<=0)throw new Error('case has no measurable width');
  if(!authored){
    model.scale.multiplyScalar(2/size.x);
    model.position.sub(center.multiplyScalar(2/size.x));
  }
  root.updateMatrixWorld(true);

  // Detach layers in world space while keeping each exported hand pivot intact.
  const layers={};
  for(const key of Object.keys(LAYERS)){
    const group=layers[key]=new T.Group();
    root.add(group);
    if(key==='hands' && parts.hands && authored)group.attach(parts.hands);
    else if(key==='hands') for(const hand of ['hour','minute','second'])group.attach(parts[hand]);
    else group.attach(parts[key]);
  }
  parts.hands=layers.hands;
  parts.caseG=parts.case;
  for(const key of ['crystal','bezel','hands','dial','case','movement','caseback']){
    const authoredAnchor=names.get(canonical('anchor_'+key));
    if(authoredAnchor){anchors[key]=authoredAnchor;continue;}
    const bounds=new T.Box3().setFromObject(layers[key]);
    const point=bounds.getCenter(new T.Vector3());
    if(!bounds.isEmpty())point.y=(key==='bezel'||key==='case'||key==='caseback')?bounds.min.y:bounds.max.y;
    const anchor=new T.Object3D();
    anchor.position.copy(layers[key].worldToLocal(point));
    layers[key].add(anchor);
    anchors[key==='caseback'?'back':key]=anchor;
  }
  anchors.back=anchors.caseback || anchors.back;
  anchors.caseback=anchors.back;
  if(surface?.dress)mountDressIndices(T,parts.dial);
  const cloned=new Map(),lume=[],dial=[],metal=[],strap=[],materials=new Set();
  const partNodes=new Set(Object.values(parts));
  const metallicParts=new Set([parts.case,parts.caseback,parts.bezel]);
  root.traverse(node=>{
    if(!node.isMesh)return;
    let under=node;
    while(under&&!partNodes.has(under))under=under.parent;
    const convert=original=>{
      const materialKey=under||root;
      if(!cloned.has(materialKey))cloned.set(materialKey,new Map());
      const bucket=cloned.get(materialKey);
      if(bucket.has(original))return bucket.get(original);
      let mat=nativeDial && original.name==='dial_lacquer' ? nativeDial.material : original.clone();
      if(authored && mat.opacity===1 && under!==parts.crystal){
        mat.depthWrite=true;
        if(under===parts.steel||under===parts.leather)mat.transparent=false;
      }
      if(authored && under===parts.crystal && mat.transmission){
        mat.transmission=0;mat.transparent=true;mat.depthWrite=false;
        mat.opacity=.035;mat.clearcoat=.4;mat.clearcoatRoughness=.075;
      }
      if(!authored&&under===parts.crystal&&!mat.transmission){
        mat.dispose();
        mat=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.055,transmission:1,
          thickness:.075,ior:1.77,clearcoat:1,clearcoatRoughness:.035});
      }
      for(const value of Object.values(mat)){
        if(value?.isTexture)value.anisotropy=Math.min(16,opts.aniso||16);
      }
      if(/lume|luminova/i.test(original.name)&&mat.emissive){
        if(authored)applyPhosphor(mat);
        else if(!mat.emissive.getHex())mat.emissive.set(0x9de8be);
        lume.push([mat,mat.emissiveIntensity]);
      }
      if(!authored&&under===parts.dial&&mat.color&&!/lume|index|marker|print/i.test(original.name))dial.push([mat,mat.color.clone()]);
      if(authored && /^(case|hands|edge|crown)_(brushed|polished)$/.test(original.name)){
        metal.push([mat,original.name.endsWith('polished')]);
      }else if(!authored && metallicParts.has(under)&&mat.color&&mat.metalness>=.5){
        metal.push([mat,mat.roughness<.2]);
      }
      if(under===parts.steel||under===parts.leather)strap.push(mat);
      materials.add(mat);
      bucket.set(original,mat);
      return mat;
    };
    node.material=Array.isArray(node.material)?node.material.map(convert):convert(node.material);
    if(!Array.isArray(node.material)&&/lume|luminova/i.test(node.material.name))node.layers.enable(LUME_LAYER);
  });
  if(authored){
    finishBracelet(T,parts.steel);
    for(const [hand,length,width] of [[parts.hour,.54,.041],[parts.minute,.756,.031]]){
      const blade=hand.children.find(mesh=>mesh.material?.name==='hands_polished');
      if(blade){blade.geometry=handBlade(length,width);blade.material.roughness=.24}
    }
  }
  let theme=opts.theme??null;
  const setTheme=name=>{
    theme=Object.hasOwn(THEMES,name)?name:null;
    nativeDial?.setTheme(theme);
    for(const [mat,original] of dial){
      if(theme)mat.color.set(THEMES[theme].d[0]);
      else mat.color.copy(original);
    }
  };
  const setStrap=kind=>{
    if(parts.steel)parts.steel.visible=kind!=='leather'||!parts.leather;
    if(parts.leather)parts.leather.visible=kind==='leather'||!parts.steel;
  };
  const setMetal=(base,polish)=>metal.forEach(([mat,p])=>mat.color.set(p&&polish?polish:base));
  const pivots=['hour','minute','second','rotor','balance'].map(key=>parts[key]?.quaternion.clone());
  const axis=new T.Vector3(0,0,1);
  const gears=[];
  parts.movement.traverse(node=>{if(/^gear/i.test(node.name))gears.push([node,node.rotation.z])});
  anchors.gear=(authored && gears.find(([node])=>canonical(node.name)==='gear2')?.[0])
    || names.get('anchorgear') || gears[0]?.[0] || parts.movement;
  const hinges=[];
  root.traverse(node=>{if(node.userData.strapHinge)hinges.push(node)});
  for(const hinge of hinges)hinge.position.y-=hinge.userData.strapHinge*STRAP_TUCK;
  const plots=names.get('luminousplots');
  if(authored)fitBatons(plots,opts.modelId);
  const rearBalance=names.get('balancerear');
  let lastDark=-1;
  const travelLayers=Object.entries(LAYERS);
  function update(o){
    travelLayers.forEach(([key,distance],i)=>{
      const travel=layerTravel(o.E||0,i);
      layers[key].position.z=distance*travel;
      layers[key].rotation.y=0;
    });
    const front=o.front??1;
    for(const key of ['crystal','bezel','hands','dial'])fade(layers[key],front);
    for(const mat of strap)mat.visible=(o.brace??1)>.25;
    for(const hinge of hinges)hinge.rotation.x=hinge.userData.strapHinge*(o.open||0)*.74;
    if(plots)plots.visible=(o.lume||0)>.01;
    if(rearBalance)rearBalance.rotation.z=Math.sin((o.t||0)*7)*1.25;
    const d=clockNow(o.lume||0),s=d.getSeconds()+d.getMilliseconds()/1000,m=d.getMinutes()+s/60,h=d.getHours()%12+m/60;
    const angle=[-h*PI/6,-m*PI/30,-s*PI/30,(o.ang||0)*.32,Math.sin((o.t||0)*7+(o.ang||0))*.9];
    ['hour','minute','second','rotor','balance'].forEach((key,i)=>{
      parts[key]?.quaternion.copy(pivots[i]);
      parts[key]?.rotateOnAxis(axis,angle[i]);
    });
    gears.forEach(([node,z],i)=>{
      const ratio=node.userData.gearRatio ?? ((i%2?-1:1)*(1+i*.13));
      node.rotation.z=z+(o.ang||0)*ratio;
    });
    for(const [mat,intensity] of lume)mat.emissiveIntensity=intensity+(o.lume||0)*(authored?1.45:2.5);
    if(Math.abs((o.dark||0)-lastDark)>.01){
      lastDark=o.dark||0;
      for(const mat of materials){
        const studio=authored ? (mat===nativeDial?.material ? .25 : .52) : 1;
        mat.envMapIntensity=studio*(1-lastDark*.88);
      }
    }
  }
  setStrap(opts.strap);
  const inspectParts={...parts,...layers,caseG:layers.case};
  return {root,parts:inspectParts,anchors,update,setTheme,setStrap,setMetal,getTheme:()=>theme};
}

/* The API stays synchronous. ready resolves once the selected asset or fallback is mounted. */
function build(opts={}){
  const root=new T.Group(),parts={},anchors={};
  let watch,theme=opts.theme??null,strap=opts.strap||'steel',metal,last;
  const mount=value=>{
    watch=value;
    root.add(value.root);
    Object.assign(parts,value.parts);
    Object.assign(anchors,value.anchors);
    value.setTheme(theme);
    value.setStrap(strap);
    if(metal)value.setMetal(...metal);
    value.update(last ?? {});
    opts.onProgress?.(1);
  };
  const fallback=async()=>{
    const aniso=opts.aniso || opts.renderer?.capabilities.getMaxAnisotropy() || 8;
    const [dialSurface,strapSurface]=await Promise.all([
      loadDialSurface(T,opts.modelId,aniso).catch(error=>{
        console.warn('VALDOR could not load the dial finish.',error);return null;
      }),
      loadStrapSurface(T,opts.modelId,aniso)
    ]);
    mount(buildCalibre({...opts,theme,strap,dialSurface,strapSurface}));
  };
  let ready;
  if(opts.glb&&registered(opts.glb)){
    ready=loadModel(opts.glb,opts.renderer,opts.onProgress||(()=>{}))
      .then(gltf=>buildModel(gltf.scene,opts)).then(mount).catch(error=>{
        console.warn('VALDOR could not use '+opts.glb+'. Using the photo-matched assembly.',error);
        return fallback();
      });
  }else{
    ready=fallback();
  }
  return {root,parts,anchors,ready,
    update(o){last=o;watch?.update(o)},
    setTheme(name){if(name===null||THEMES[name]){theme=name;watch?.setTheme(name)}},
    setStrap(kind){strap=kind;watch?.setStrap(kind)},
    setMetal(...colors){metal=colors;watch?.setMetal(...colors)},
    getTheme:()=>theme
  };
}

function studioEnvironment(renderer,scene){
  scene.environment=makeEnv(renderer);
  const path='assets/hdr/studio.hdr';
  if(!registered(path))return;
  new RGBELoader().loadAsync(path).then(hdr=>{
    const pm=new T.PMREMGenerator(renderer),ambient=pm.fromEquirectangular(hdr);
    scene.environment.dispose();
    scene.environment=ambient.texture;
    pm.dispose();
    hdr.dispose();
  }).catch(error=>console.warn('VALDOR studio HDRI unavailable. Using studio lights.',error));
}

// A broad studio contact shadow follows the case on the horizontal sweep.
function studioShadow(){
  const map=tex(128,128,(g,w,h)=>{
    const fill=g.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    fill.addColorStop(0,'rgba(49,36,25,.31)');
    fill.addColorStop(.4,'rgba(49,36,25,.16)');
    fill.addColorStop(1,'rgba(49,36,25,0)');
    g.fillStyle=fill;g.fillRect(0,0,w,h);
  });
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false});
  const shadow=new T.Mesh(new T.PlaneGeometry(2.8,.25),mat);
  shadow.renderOrder=-1;
  return shadow;
}

function createPipeline(renderer,scene,camera){
  const mobile=matchMedia('(pointer: coarse)').matches;
  let ratio=mobile ? Math.min(devicePixelRatio||1,1.25) : Math.min(devicePixelRatio||1,1.5);
  let width=1,height=1,frames=0,total=0,composer,bloom;
  renderer.setPixelRatio(ratio);
  const vignette={uniforms:{tDiffuse:{value:null},glow:{value:null},amount:{value:0},
    texel:{value:new T.Vector2()}},vertexShader:`
    varying vec2 uvOut;
    void main(){uvOut=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}
  `,fragmentShader:`
    uniform sampler2D tDiffuse;
    uniform sampler2D glow;
    uniform float amount;
    uniform vec2 texel;
    varying vec2 uvOut;
    void main(){
      vec4 color=texture2D(tDiffuse,uvOut);
      if(amount>0.0){
        vec3 halo=vec3(0.0);
        for(int x=-1;x<=1;x++){
          for(int y=-1;y<=1;y++){
            float weight=(x==0?2.0:1.0)*(y==0?2.0:1.0);
            halo+=weight*texture2D(glow,uvOut+vec2(float(x),float(y))*texel*1.35).rgb;
          }
        }
        color.rgb+=halo*(.22/16.0)*amount*color.a;
      }
      color.rgb*=1.0-.16*smoothstep(.15,.68,length(uvOut-.5));
      gl_FragColor=color;
    }
  `};
  if(!mobile&&!REDUCED&&(devicePixelRatio||1)<=2){
    composer=new EffectComposer(renderer,new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:2}));
    composer.addPass(new RenderPass(scene,camera));
    const aa=new ShaderPass(FXAAShader);
    composer.addPass(aa);
    bloom=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});
    const finish=new ShaderPass(vignette);
    finish.uniforms.glow.value=bloom.texture;
    composer.addPass(finish);
    composer.finish=finish;
    composer.addPass(new OutputPass());
    composer.setPixelRatio(ratio);
    composer.resizeAA=()=>aa.material.uniforms.resolution.value.set(1/(width*ratio),1/(height*ratio));
  }
  return {
    setRatio(r){
      ratio=r;
      renderer.setPixelRatio(r);
      renderer.setSize(width,height,false);
      composer?.setPixelRatio(r);
      composer?.setSize(width,height);
      composer?.resizeAA();
      bloom?.setSize(Math.max(1,Math.round(width*r*.5)),Math.max(1,Math.round(height*r*.5)));
    },
    resize(w,h){
      width=w;height=h;
      renderer.setSize(w,h,false);
      composer?.setSize(w,h);
      composer?.resizeAA();
      bloom?.setSize(Math.max(1,Math.round(w*ratio*.5)),Math.max(1,Math.round(h*ratio*.5)));
    },
    render(dt,lume=0){
      if(dt>0&&frames<75){frames++;total+=dt}
      if(frames===75&&(total/frames>.026)){
        composer?.passes.forEach(pass=>pass.dispose?.());
        composer?.dispose();
        composer=null;
        bloom?.dispose();
        bloom=null;
        ratio=Math.min(ratio,mobile?1:1.25);
        renderer.setPixelRatio(ratio);
        renderer.setSize(width,height,false);
        frames++;
      }
      if(composer && lume>.03){
        const mask=camera.layers.mask;
        camera.layers.set(LUME_LAYER);
        renderer.setRenderTarget(bloom);
        renderer.clear();
        renderer.render(scene,camera);
        renderer.setRenderTarget(null);
        camera.layers.mask=mask;
        composer.finish.uniforms.amount.value=lume;
        composer.finish.uniforms.texel.value.set(1/bloom.width,1/bloom.height);
        composer.render(dt);
      }
      else renderer.render(scene,camera);
    }
  };
}

const Watch={build,makeEnv,studioEnvironment,studioShadow,createPipeline,THEMES};
window.Watch=Watch;

// While the case is taken apart each layer also drifts off the axis, so every part reads on its own.
// [x, y, tilt about x, tilt about z] in model units.
const SCATTER={crystal:[0,0,0,.0],bezel:[0,0,0,.35],hands:[0,0,0,-.9],
  dial:[0,0,0,.0],case:[0,0,0,-.18],movement:[0,0,0,.55],caseback:[0,0,0,-.4]};
function scatterParts(parts,amount,time,k=1){
  const ease=amount*amount*(3-2*amount);
  Object.keys(SCATTER).forEach((key,i)=>{
    const part=parts[key],[x,y,rx,rz]=SCATTER[key];
    if(!part)return;
    const drift=Math.sin(time*.8+i*1.7)*ease;
    part.position.x=(x*k+drift*.04)*ease;
    part.position.y=(y*k+Math.cos(time*.65+i*2.1)*.03*ease)*ease;
    part.rotation.x=(rx+drift*.05)*ease;
    part.rotation.z=(rz+drift*.04)*ease;
  });
}
export { T, Watch, scatterParts };
