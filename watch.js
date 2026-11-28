/* ORIEL watch assets and procedural fallback. */
import * as T from 'three';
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
function genevaTex(){
  const t=tex(512,512,(g,w,h)=>{
    const n=16,sw=w/n;
    for(let i=0;i<n;i++){
      const gr=g.createLinearGradient(i*sw,0,(i+1)*sw,0);
      gr.addColorStop(0,'#8c9299');gr.addColorStop(.5,'#e6eaee');gr.addColorStop(1,'#8c9299');
      g.fillStyle=gr;g.fillRect(i*sw,0,sw+1,h);
    }
  });
  t.wrapS=t.wrapT=T.RepeatWrapping;return t;
}
function leatherNormal(){
  const t=tex(256,256,(g,w,h)=>{
    const image=g.createImageData(w,h);
    for(let i=0;i<image.data.length;i+=4){
      image.data[i]=128+(Math.random()-.5)*34;
      image.data[i+1]=128+(Math.random()-.5)*34;
      image.data[i+2]=253;
      image.data[i+3]=255;
    }
    g.putImageData(image,0,0);
  },false);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,2);return t;
}
function glowTex(){
  return tex(128,128,(g,w,h)=>{
    const r=g.createRadialGradient(64,64,0,64,64,64);
    r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.25,'rgba(255,255,255,.55)');r.addColorStop(1,'rgba(255,255,255,0)');
    g.fillStyle=r;g.fillRect(0,0,w,h);
  });
}

const THEMES={
  blue:{d:['#2a63b5','#123a78','#06142e'],tx:'#f3f6fb',bz:['#1b4b94','#0b2656'],bn:'#ffffff'},
  black:{d:['#3b3b3f','#18181b','#050506'],tx:'#f1f1f1',bz:['#2b2b2f','#0a0a0b'],bn:'#f1f1f1'},
  green:{d:['#2f8a62','#14513a','#052217'],tx:'#f4f1e6',bz:['#1f6b4a','#0a3626'],bn:'#f2efe0'},
  champagne:{d:['#f4e7c2','#d3b676','#8f7440'],tx:'#2a1d08',bz:['#8a6a2a','#4e3612'],bn:'#f6e8bd'}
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
    ls('14px');g.font='500 92px "Bodoni Moda",Georgia,serif';g.fillText('ORIEL',c,c-.3*K);
    ls('9px');g.font='500 40px Manrope,Arial,sans-serif';g.fillText('AUTOMATIC',c,c+.29*K);
    g.globalAlpha=.7;g.font='500 34px Manrope,Arial,sans-serif';g.fillText('300 m / 1000 ft',c,c+.37*K);g.globalAlpha=1;
    ls('0px');
    const dx=c+.5*K,dy=c;
    g.fillStyle='#111';g.fillRect(dx-.095*K,dy-.065*K,.19*K,.13*K);
    g.fillStyle='#f7f4ea';g.fillRect(dx-.088*K,dy-.058*K,.176*K,.116*K);
    g.fillStyle='#111';g.font='500 120px Manrope,Arial,sans-serif';g.fillText(String(new Date().getDate()),dx,dy+6);
  });
}

function bezelTex(th){
  return tex(2048,2048,(g,w,h)=>{
    const c=w/2,R=c;
    const ring=()=>{g.beginPath();g.arc(c,c,R,0,TAU);g.arc(c,c,R*.82,0,TAU,true)};
    const gr=g.createRadialGradient(c,c,R*.82,c,c,R);
    gr.addColorStop(0,th.bz[0]);gr.addColorStop(1,th.bz[1]);
    g.fillStyle=gr;ring();g.fill();
    if(g.createConicGradient){
      g.save();ring();g.clip();
      const cg=g.createConicGradient(.9,c,c);
      [[0,0],[.1,.22],[.2,0],[.55,0],[.65,.2],[.75,0],[1,0]].forEach(s=>cg.addColorStop(s[0],'rgba(255,255,255,'+s[1]+')'));
      g.fillStyle=cg;g.fillRect(0,0,w,h);g.restore();
    }
    g.strokeStyle=th.bn;g.fillStyle=th.bn;
    for(let i=1;i<60;i++){
      if(i%10===0)continue;
      const a=i*PI/30,big=i%5===0,r0=R*(big?.885:.925),r1=R*.975;
      g.lineWidth=big?10:5;g.beginPath();
      g.moveTo(c+Math.sin(a)*r0,c-Math.cos(a)*r0);g.lineTo(c+Math.sin(a)*r1,c-Math.cos(a)*r1);g.stroke();
    }
    g.textAlign='center';g.textBaseline='middle';g.font='600 104px Manrope,Arial,sans-serif';
    for(let n=1;n<=5;n++){
      const a=n*PI/3,r=R*.93;
      g.save();g.translate(c+Math.sin(a)*r,c-Math.cos(a)*r);g.rotate(a);g.fillText(String(n*10),0,4);g.restore();
    }
    g.fillStyle='#eaf6ea';g.beginPath();
    g.moveTo(c,c-R*.975);g.lineTo(c-R*.05,c-R*.88);g.lineTo(c+R*.05,c-R*.88);g.closePath();g.fill();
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
    const txt='ORIEL  ·  MAISON  ·  CALIBRE 01  ·  AUTOMATIC  ·  300 M / 1000 FT  ·  SAPPHIRE CRYSTAL  ·  ';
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
function buildProcedural(opts){
  opts=opts||{};
  let theme=THEMES[opts.theme]?opts.theme:'blue';
  let strapKind=opts.strap==='leather'?'leather':'steel';
  const mats=[],reg=m=>{mats.push(m);return m};
  const DS=T.DoubleSide;

  const brush=brushedTex(),knurlC=knurlTex(),knurlB=knurlTex(),gen=genevaTex();
  knurlB.repeat.set(4,1);

  const steel=reg(new T.MeshStandardMaterial({color:0xd9dde2,metalness:1,roughness:.33,roughnessMap:brush,bumpMap:brush,bumpScale:.025,side:DS}));
  const polish=reg(new T.MeshStandardMaterial({color:0xf3f5f8,metalness:1,roughness:.06,side:DS}));
  const fpolish=reg(new T.MeshStandardMaterial({color:0xf3f5f8,metalness:1,roughness:.08,transparent:true,side:DS}));
  const gold=reg(new T.MeshStandardMaterial({color:0xdcae52,metalness:1,roughness:.22,side:DS}));
  const rhod=reg(new T.MeshStandardMaterial({color:0xffffff,map:gen,metalness:.92,roughness:.36,side:DS}));
  const blued=reg(new T.MeshStandardMaterial({color:0x2146a8,metalness:.85,roughness:.22}));
  const ruby=reg(new T.MeshPhysicalMaterial({color:0xd0102e,metalness:0,roughness:.1,clearcoat:1,clearcoatRoughness:.05}));
  const dark=reg(new T.MeshStandardMaterial({color:0x07080a,metalness:.4,roughness:.45}));
  const lume=new T.MeshStandardMaterial({color:0xdcefe2,emissive:0x35ff95,emissiveIntensity:.05,roughness:.6,transparent:true});
  const glass=reg(new T.MeshPhysicalMaterial({color:0xffffff,metalness:0,roughness:.05,ior:1.77,transparent:true,opacity:.035,clearcoat:1,clearcoatRoughness:0,side:DS,depthWrite:false}));
  const bsteel=reg(steel.clone());bsteel.transparent=true;
  const bpolish=reg(polish.clone());bpolish.transparent=true;
  const leather=reg(new T.MeshStandardMaterial({color:0x1c140e,roughness:.72,metalness:0,normalMap:leatherNormal(),normalScale:new T.Vector2(.3,.3),transparent:true}));
  const stitch=reg(new T.MeshStandardMaterial({color:0xc9b38a,roughness:.8,metalness:0,transparent:true}));

  const M=(geo,mat,x,y,z)=>{const m=new T.Mesh(geo,mat);m.position.set(x||0,y||0,z||0);return m};
  const cylZ=(r1,r2,h,mat,seg)=>{const m=new T.Mesh(new T.CylinderGeometry(r1,r2,h,seg||40),mat);m.rotation.x=PI/2;return m};
  const lathe=(pts,mat,seg)=>{
    const m=new T.Mesh(new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),seg||128),mat);
    m.rotation.x=PI/2;return m;
  };

  /* ---- case ---- */
  const caseG=new T.Group();
  caseG.add(lathe([[.86,-.27],[.96,-.27],[.99,-.24],[.99,.16],[.96,.19],[.86,.19],[.84,.17],[.84,-.25],[.86,-.27]],steel,180));
  function lugGeo(s){
    let pts=[[.68,-.26],[1.02,-.2],[1.19,-.12],[1.23,-.03],[1.16,.02],[.98,.13],[.82,.19],[.68,.19]].map(p=>[s*p[0],p[1]]);
    if(s<0)pts.reverse();
    const sh=new T.Shape();
    sh.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length;i++)sh.lineTo(pts[i][0],pts[i][1]);
    sh.closePath();
    const w=.22;
    const g=new T.ExtrudeGeometry(sh,{depth:w,bevelEnabled:true,bevelThickness:.018,bevelSize:.018,bevelSegments:2});
    g.translate(0,0,-w/2);
    g.applyMatrix4(new T.Matrix4().set(0,0,1,0, 1,0,0,0, 0,1,0,0, 0,0,0,1));
    return g;
  }
  [-1,1].forEach(sx=>[-1,1].forEach(sy=>{
    const l=new T.Mesh(lugGeo(sy),steel);l.position.x=sx*.61;caseG.add(l);
  }));
  const flange=new T.Mesh(new T.RingGeometry(.8,.86,96),polish);flange.position.z=.08;caseG.add(flange);
  const crownMat=reg(steel.clone());crownMat.roughnessMap=null;crownMat.roughness=.4;crownMat.bumpMap=knurlC;crownMat.bumpScale=1.4;
  const crown=new T.Mesh(new T.CylinderGeometry(.115,.115,.17,32),crownMat);
  crown.rotation.z=PI/2;crown.position.set(1.07,0,-.03);caseG.add(crown);
  const ccap=new T.Mesh(new T.CylinderGeometry(.1,.1,.02,32),polish);
  ccap.rotation.z=PI/2;ccap.position.set(1.16,0,-.03);caseG.add(ccap);
  caseG.add(M(new T.BoxGeometry(.2,.14,.26),steel,1.0,.2,-.03));
  caseG.add(M(new T.BoxGeometry(.2,.14,.26),steel,1.0,-.2,-.03));

  /* ---- strap / bracelet ---- */
  function strap(kind){
    const g=new T.Group(),Rw=1.7,y0=1.16,step=.205,n=kind==='steel'?9:7;
    [1,-1].forEach(s=>{
      for(let i=0;i<n;i++){
        const a=(i+.5)*step/Rw,L=new T.Group();
        L.position.set(0,s*(y0+Rw*Math.sin(a)),-.1-Rw*(1-Math.cos(a)));
        L.rotation.x=-s*a;
        if(kind==='steel'){
          L.add(M(new T.BoxGeometry(.46,.185,.07),bsteel,0,0,0));
          L.add(M(new T.BoxGeometry(.245,.185,.07),bsteel,.37,0,0));
          L.add(M(new T.BoxGeometry(.245,.185,.07),bsteel,-.37,0,0));
          L.add(M(new T.BoxGeometry(.16,.19,.012),bpolish,0,0,.036));
        }else{
          const w=.99-.2*i/n;
          L.add(M(new T.BoxGeometry(w,.21,.05),leather,0,0,0));
          L.add(M(new T.BoxGeometry(.005,.21,.004),stitch,w/2-.06,0,.027));
          L.add(M(new T.BoxGeometry(.005,.21,.004),stitch,-(w/2-.06),0,.027));
        }
        g.add(L);
      }
    });
    return g;
  }
  const strapGroups={steel:strap('steel'),leather:strap('leather')};
  caseG.add(strapGroups.steel);caseG.add(strapGroups.leather);

  /* ---- bezel ---- */
  const bezelG=new T.Group();
  const bzMat=reg(steel.clone());bzMat.roughnessMap=null;bzMat.roughness=.3;bzMat.bumpMap=knurlB;bzMat.bumpScale=1.1;
  bezelG.add(lathe([[.84,.19],[.99,.19],[1,.2],[1,.245],[.98,.256],[.82,.256],[.8,.24],[.8,.2],[.84,.19]],bzMat,200));
  const insertMat=reg(new T.MeshPhysicalMaterial({map:bezelTex(THEMES[theme]),metalness:.15,roughness:.22,clearcoat:1,clearcoatRoughness:.04}));
  const insert=new T.Mesh(new T.RingGeometry(.8,.97,180,1),insertMat);insert.position.z=.2575;bezelG.add(insert);

  /* ---- crystal ---- */
  const crystalG=new T.Group();
  const Rs=4,th0=Math.asin(.82/Rs);
  const cg=new T.SphereGeometry(Rs,96,12,0,TAU,0,th0);
  cg.rotateX(PI/2);cg.translate(0,0,-Rs*Math.cos(th0)+.175);
  crystalG.add(new T.Mesh(cg,glass));

  /* ---- dial + indices ---- */
  const dialG=new T.Group();
  const dialMat=reg(new T.MeshStandardMaterial({color:0xffffff,map:dialTex(THEMES[theme]),metalness:.3,roughness:.5,transparent:true}));
  const dialMesh=new T.Mesh(new T.CircleGeometry(.8,160),dialMat);dialMesh.position.z=.08;dialG.add(dialMesh);
  const chap=new T.Mesh(new T.RingGeometry(.77,.8,160),fpolish);chap.position.z=.085;dialG.add(chap);
  const glowMat=new T.SpriteMaterial({map:glowTex(),color:0x35ff95,blending:T.AdditiveBlending,transparent:true,opacity:0,depthWrite:false});
  const sprite=(x,y,z,s)=>{const sp=new T.Sprite(glowMat);sp.position.set(x,y,z);sp.scale.set(s,s,1);return sp};
  const tri=k=>{const s=new T.Shape();s.moveTo(-.09*k,-.07*k);s.lineTo(.09*k,-.07*k);s.lineTo(0,.1*k);s.closePath();return s};
  for(let i=0;i<12;i++){
    if(i===3)continue;
    const a=i*PI/6,g=new T.Group();
    g.position.set(Math.sin(a)*.6,Math.cos(a)*.6,.08);
    if(i===0){
      g.add(new T.Mesh(new T.ExtrudeGeometry(tri(1),{depth:.022,bevelEnabled:false}),fpolish));
      const l=new T.Mesh(new T.ExtrudeGeometry(tri(.6),{depth:.004,bevelEnabled:false}),lume);l.position.z=.0225;g.add(l);
      g.add(sprite(0,0,.04,.34));
    }else if(i===6||i===9){
      g.rotation.z=-a;
      g.add(M(new T.BoxGeometry(.078,.17,.022),fpolish,0,0,.011));
      g.add(M(new T.BoxGeometry(.05,.14,.004),lume,0,0,.0235));
      g.add(sprite(0,0,.04,.34));
    }else{
      const f=cylZ(.062,.062,.022,fpolish,32);f.position.z=.011;g.add(f);
      const l=cylZ(.045,.045,.004,lume,28);l.position.z=.0235;g.add(l);
      g.add(sprite(0,0,.04,.26));
    }
    dialG.add(g);
  }

  /* ---- hands ---- */
  const handsG=new T.Group();
  function hand(len,tail,w,zb){
    const g=new T.Group(),s=new T.Shape();
    s.moveTo(-w*.55,-tail);s.lineTo(-w,0);s.lineTo(-w*.9,len*.62);s.lineTo(0,len);s.lineTo(w*.9,len*.62);s.lineTo(w,0);s.lineTo(w*.55,-tail);s.closePath();
    g.add(M(new T.ExtrudeGeometry(s,{depth:.012,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:1}),fpolish,0,0,zb));
    const l=new T.Shape();
    l.moveTo(-w*.4,.07);l.lineTo(-w*.4,len*.6);l.lineTo(0,len*.86);l.lineTo(w*.4,len*.6);l.lineTo(w*.4,.07);l.closePath();
    g.add(M(new T.ExtrudeGeometry(l,{depth:.003,bevelEnabled:false}),lume,0,0,zb+.0155));
    g.add(sprite(0,len*.4,zb+.03,len*.55));
    return g;
  }
  const hourH=hand(.44,.1,.052,.1),minH=hand(.68,.12,.038,.12),secH=new T.Group();
  secH.add(M(new T.BoxGeometry(.011,.82,.004),fpolish,0,.18,.142));
  const lol=cylZ(.032,.032,.006,lume,24);lol.position.set(0,.46,.146);secH.add(lol);
  const cw=cylZ(.04,.04,.008,fpolish,24);cw.position.set(0,-.17,.142);secH.add(cw);
  secH.add(sprite(0,.46,.16,.16));
  handsG.add(hourH,minH,secH);
  const cap=cylZ(.05,.05,.03,fpolish,32);cap.position.z=.15;handsG.add(cap);
  const capd=cylZ(.018,.018,.032,dark,16);capd.position.z=.15;handsG.add(capd);

  /* ---- movement ---- */
  const PITCH=.07,TH=.03,ZG=.045;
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
  function movementSide(){
    const g=new T.Group(),an=[];
    const jewel=(x,y,z)=>{
      const r=new T.Mesh(new T.TorusGeometry(.034,.011,10,28),gold);r.position.set(x,y,z||.092);g.add(r);
      const j=cylZ(.026,.026,.012,ruby,24);j.position.set(x,y,z||.092);g.add(j);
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
      const grp=new T.Group();grp.position.set(gx,gy,ZG);
      const geo=new T.ExtrudeGeometry(gearShape(n,rp),{depth:TH,bevelEnabled:true,bevelThickness:.003,bevelSize:.003,bevelSegments:1,curveSegments:10});
      geo.translate(0,0,-TH/2);
      grp.add(new T.Mesh(geo,gold));
      grp.add(cylZ(.035,.035,.09,polish,24));
      g.add(grp);
      an.push(ang=>{grp.rotation.z=rot+sg*ang});
      jewel(gx,gy);
      pv={x:gx,y:gy,rp,n,st,rot,sg};
    });
    /* balance wheel + hairspring */
    const bal=new T.Group();bal.position.set(.3,.36,.075);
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
    const rs=new T.Shape();rs.absarc(0,0,.77,0,PI,false);rs.absarc(0,0,.2,PI,0,true);rs.closePath();
    [[.3,.95],[1.2,1.98],[2.2,2.84]].forEach(h=>{
      const p=new T.Path();p.absarc(0,0,.6,h[0],h[1],false);p.absarc(0,0,.32,h[1],h[0],true);p.closePath();rs.holes.push(p);
    });
    const rotor=new T.Mesh(new T.ExtrudeGeometry(rs,{depth:.022,bevelEnabled:true,bevelThickness:.005,bevelSize:.005,bevelSegments:2,curveSegments:48}),gold);
    rotor.position.z=.15;g.add(rotor);
    const hub=cylZ(.075,.075,.04,polish,32);hub.position.z=.15;g.add(hub);
    const rcap=cylZ(.03,.03,.012,ruby,20);rcap.position.z=.176;g.add(rcap);
    an.push(ang=>{rotor.rotation.z=ang*.32});
    return {g,update:(ang,t)=>an.forEach(f=>f(ang,t))};
  }
  const plateShape=new T.Shape();plateShape.absarc(0,0,.82,0,TAU,false);
  const plate=new T.Mesh(new T.ExtrudeGeometry(plateShape,{depth:.03,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:1,curveSegments:96}),rhod);
  plate.position.z=-.015;
  const mvInner=new T.Group();mvInner.position.z=-.12;
  const mvF=movementSide(),mvB=movementSide();
  mvB.g.rotation.y=PI;
  mvInner.add(plate,mvF.g,mvB.g);
  const mvWrap=new T.Group();mvWrap.add(mvInner);

  /* ---- caseback ---- */
  const backG=new T.Group();
  backG.add(lathe([[.64,-.345],[.88,-.345],[.92,-.33],[.92,-.295],[.88,-.275],[.64,-.275],[.62,-.29],[.62,-.33],[.64,-.345]],steel,160));
  const backMat=reg(new T.MeshStandardMaterial({color:0xffffff,map:backTex(),metalness:1,roughness:.3}));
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
  anchor('back',backG,0,-.9,-.31);

  let lastEI=1;
  const layers=Object.entries(LAYERS);
  function update(o){
    const E=o.E||0,f=o.front===undefined?1:o.front,lu=o.lume||0;
     layers.forEach(([name,distance],i)=>{
      const part=name==='case'?P.caseG:P[name];
      const e=layerTravel(E,i);
      part.position.z=distance*e;
      part.rotation.y=REDUCED?0:Math.sin((o.t||0)*.7+i)*e*.04;
    });
    fade(P.crystal,f);fade(P.dial,f);fade(P.hands,f);
    const br=o.brace===undefined?1:o.brace;
    Object.keys(strapGroups).forEach(k=>{if(k===strapKind)fade(strapGroups[k],br);else strapGroups[k].visible=false});
    lume.emissiveIntensity=.05+lu*2.8;
    glowMat.opacity=lu*.85*f;
    const ei=1-.88*(o.dark||0);
    if(Math.abs(ei-lastEI)>.002){lastEI=ei;mats.forEach(m=>{m.envMapIntensity=ei})}
    const d=new Date(),s=d.getSeconds()+d.getMilliseconds()/1000,m=d.getMinutes()+s/60,h=d.getHours()%12+m/60;
    hourH.rotation.z=-h*PI/6;minH.rotation.z=-m*PI/30;secH.rotation.z=-s*PI/30;
    const t=o.t||0,ang=o.ang||0;
    mvF.update(ang,t);mvB.update(ang,t);
  }
  function setTheme(n){
    if(!THEMES[n]||n===theme)return;
    theme=n;
    const a=dialMat.map,b=insertMat.map;
    dialMat.map=dialTex(THEMES[n]);insertMat.map=bezelTex(THEMES[n]);
    if(a)a.dispose();if(b)b.dispose();
  }
  function setStrap(k){strapKind=k==='leather'?'leather':'steel'}
  function setMetal(a,b){[steel,bsteel,bzMat,crownMat].forEach(m=>m.color.set(a));[polish,fpolish,bpolish].forEach(m=>m.color.set(b||a))}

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

function buildModel(source,opts){
  const root=new T.Group(),model=source.clone(true);
  root.add(model);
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
  model.scale.multiplyScalar(2/size.x);
  model.position.sub(center.multiplyScalar(2/size.x));
  root.updateMatrixWorld(true);

  // Detach layers in world space while keeping each exported hand pivot intact.
  const layers={};
  for(const key of Object.keys(LAYERS)){
    const group=layers[key]=new T.Group();
    root.add(group);
    if(key==='hands') for(const hand of ['hour','minute','second'])group.attach(parts[hand]);
    else group.attach(parts[key]);
  }
  parts.hands=layers.hands;
  parts.caseG=parts.case;
  for(const key of ['crystal','bezel','dial','case','movement','caseback']){
    const bounds=new T.Box3().setFromObject(layers[key]);
    const point=bounds.getCenter(new T.Vector3());
    if(!bounds.isEmpty())point.y=(key==='bezel'||key==='case'||key==='caseback')?bounds.min.y:bounds.max.y;
    const anchor=new T.Object3D();
    anchor.position.copy(layers[key].worldToLocal(point));
    layers[key].add(anchor);
    anchors[key==='caseback'?'back':key]=anchor;
  }
  const cloned=new Map(),lume=[],dial=[],metal=[],strap=[],materials=new Set();
  const partNodes=new Set(Object.values(parts));
  const metallicParts=new Set([parts.case,parts.caseback,parts.steel]);
  root.traverse(node=>{
    if(!node.isMesh)return;
    let under=node;
    while(under&&!partNodes.has(under))under=under.parent;
    const convert=original=>{
      const materialKey=under||root;
      if(!cloned.has(materialKey))cloned.set(materialKey,new Map());
      const bucket=cloned.get(materialKey);
      if(bucket.has(original))return bucket.get(original);
      let mat=original.clone();
      if(under===parts.crystal&&!mat.transmission){
        mat.dispose();
        mat=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.055,transmission:1,
          thickness:.075,ior:1.77,clearcoat:1,clearcoatRoughness:.035});
      }
      for(const value of Object.values(mat)){
        if(value?.isTexture)value.anisotropy=Math.min(16,opts.aniso||16);
      }
      if(/lume|luminova/i.test(original.name)&&mat.emissive){
        if(!mat.emissive.getHex())mat.emissive.set(0x64ffc5);
        lume.push([mat,mat.emissiveIntensity]);
      }
      if(under===parts.dial&&mat.color&&!/lume|index|marker|print/i.test(original.name))dial.push(mat);
      if(metallicParts.has(under)&&mat.color&&mat.metalness>=.5)metal.push([mat,mat.roughness<.2]);
      if(under===parts.steel||under===parts.leather)strap.push(mat);
      materials.add(mat);
      bucket.set(original,mat);
      return mat;
    };
    node.material=Array.isArray(node.material)?node.material.map(convert):convert(node.material);
    if(!Array.isArray(node.material)&&/lume|luminova/i.test(node.material.name))node.layers.enable(LUME_LAYER);
  });
  let theme=opts.theme||'blue';
  const setTheme=name=>{
    if(!THEMES[name])return;
    theme=name;
    dial.forEach(mat=>mat.color.set(THEMES[name].d[0]));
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
  let lastDark=-1;
  const travelLayers=Object.entries(LAYERS);
  function update(o){
    travelLayers.forEach(([key,distance],i)=>{
      const travel=layerTravel(o.E||0,i);
      layers[key].position.z=distance*travel;
      layers[key].rotation.y=REDUCED?0:Math.sin((o.t||0)*.7+i)*travel*.04;
    });
    const front=o.front??1;
    for(const key of ['crystal','bezel','hands','dial'])layers[key].visible=front>.45;
    for(const mat of strap)mat.visible=(o.brace??1)>.25;
    const d=new Date(),s=d.getSeconds()+d.getMilliseconds()/1000,m=d.getMinutes()+s/60,h=d.getHours()%12+m/60;
    const angle=[-h*PI/6,-m*PI/30,-s*PI/30,(o.ang||0)*.32,Math.sin((o.t||0)*7+(o.ang||0))*.9];
    ['hour','minute','second','rotor','balance'].forEach((key,i)=>{
      parts[key]?.quaternion.copy(pivots[i]);
      parts[key]?.rotateOnAxis(axis,angle[i]);
    });
    gears.forEach(([node,z],i)=>{node.rotation.z=z+(o.ang||0)*(i%2?-1:1)*(1+i*.13)});
    for(const [mat,intensity] of lume)mat.emissiveIntensity=intensity+(o.lume||0)*2.5;
    if(Math.abs((o.dark||0)-lastDark)>.01){
      lastDark=o.dark||0;
      for(const mat of materials)mat.envMapIntensity=1-lastDark*.88;
    }
  }
  setStrap(opts.strap);
  return {root,parts,anchors,update,setTheme,setStrap,setMetal,getTheme:()=>theme};
}

/* The API stays synchronous. ready resolves once the selected asset or fallback is mounted. */
function build(opts={}){
  const root=new T.Group(),parts={},anchors={};
  let watch,theme=opts.theme||'blue',strap=opts.strap||'steel',metal,last;
  const mount=value=>{
    watch=value;
    root.add(value.root);
    Object.assign(parts,value.parts);
    Object.assign(anchors,value.anchors);
    value.setTheme(theme);
    value.setStrap(strap);
    if(metal)value.setMetal(...metal);
    if(last)value.update(last);
    opts.onProgress?.(1);
  };
  const fallback=()=>mount(buildProcedural({...opts,theme,strap}));
  let ready;
  if(opts.glb&&registered(opts.glb)){
    ready=loadModel(opts.glb,opts.renderer,opts.onProgress||(()=>{}))
      .then(gltf=>mount(buildModel(gltf.scene,opts))).catch(error=>{
        console.warn('ORIEL could not use '+opts.glb+'. Using procedural watch.',error);
        fallback();
      });
  }else{
    fallback();
    ready=Promise.resolve();
  }
  return {root,parts,anchors,ready,
    update(o){last=o;watch?.update(o)},
    setTheme(name){if(THEMES[name]){theme=name;watch?.setTheme(name)}},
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
  }).catch(error=>console.warn('ORIEL studio HDRI unavailable. Using studio lights.',error));
}

function createPipeline(renderer,scene,camera){
  const mobile=matchMedia('(pointer: coarse)').matches;
  let ratio=Math.min(devicePixelRatio||1,mobile?1.25:1.75);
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
        for(int i=0;i<8;i++){
          float angle=float(i)*.785398;
          halo+=texture2D(glow,uvOut+vec2(cos(angle),sin(angle))*texel*2.7).rgb;
        }
        color.rgb+=halo*amount*.065*color.a;
      }
      color.rgb*=1.0-.16*smoothstep(.15,.68,length(uvOut-.5));
      gl_FragColor=color;
    }
  `};
  if(!mobile&&!REDUCED&&(devicePixelRatio||1)<=2){
    composer=new EffectComposer(renderer);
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
    resize(w,h){
      width=w;height=h;
      renderer.setSize(w,h,false);
      composer?.setSize(w,h);
      composer?.resizeAA();
      bloom?.setSize(Math.max(1,w>>2),Math.max(1,h>>2));
    },
    render(dt,lume=0){
      if(dt>0&&frames<75){frames++;total+=dt}
      if(frames===75&&(total/frames>.026)){
        composer?.passes.forEach(pass=>pass.dispose?.());
        composer?.dispose();
        composer=null;
        bloom?.dispose();
        bloom=null;
        ratio=Math.min(devicePixelRatio||1,mobile?1.35:1.5);
        renderer.setPixelRatio(ratio);
        renderer.setSize(width,height,false);
        frames++;
      }
      if(composer){
        if(lume>.03){
          const mask=camera.layers.mask;
          camera.layers.set(LUME_LAYER);
          renderer.setRenderTarget(bloom);
          renderer.clear();
          renderer.render(scene,camera);
          renderer.setRenderTarget(null);
          camera.layers.mask=mask;
        }
        composer.finish.uniforms.amount.value=lume>.03?lume:0;
        composer.finish.uniforms.texel.value.set(1/bloom.width,1/bloom.height);
        composer.render(dt);
      }
      else renderer.render(scene,camera);
    }
  };
}

const Watch={build,makeEnv,studioEnvironment,createPipeline,THEMES};
window.Watch=Watch;
export { T, Watch };
