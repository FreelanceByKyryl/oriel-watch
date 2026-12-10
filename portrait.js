// Coordinates are fractions of the uncropped product portrait. Centers and
// radii follow the inner edge of the bezel on each photographed watch.
const portraits = {
  aurelia:  {width:389, height:660, dial:[180/389,288/660,147/389,147/660], midtone:216},
  abyssal:  {width:313, height:589, dial:[145/313,276/589,126/313,126/589], midtone:189, open:true},
  nocturne: {width:384, height:682, dial:[179/384,322/682,147/384,146/682], midtone:57},
  sylva:    {width:362, height:668, dial:[167/362,311/668,144/362,145/668], midtone:87}
};
const finishes = {blue:[29,75,127], black:[49,48,46], green:[32,94,72], champagne:[190,165,113]};
const key = 'oriel-portrait';

export function readPortrait() {
  try {
    const {model, theme, strap} = JSON.parse(localStorage.getItem(key));
    if (Object.hasOwn(portraits, model)) {
      return {model, theme:Object.hasOwn(finishes, theme) ? theme : null,
        strap:strap === 'steel' ? 'steel' : 'leather'};
    }
  } catch {}
  return {model:'aurelia', theme:null, strap:'leather'};
}

export function savePortrait(model, theme, strap) {
  try { localStorage.setItem(key, JSON.stringify({model, theme, strap})); } catch {}
}

const clamp = v => Math.max(0, Math.min(1, v));
const versions = new WeakMap();

// Use the photographed illumination as a shading map. Protect gold hands,
// glints, printed markings and the opening over the Abyssal movement.
const masks=new Map();
function lacquerMask(model){
  if(!masks.has(model)){
    const mask=new Image();
    mask.src='assets/materials/dials/'+model+'-mask.webp';
    masks.set(model,mask.decode().then(()=>mask).catch(()=>null));
  }
  return masks.get(model);
}

function paintFinish(canvas, image, profile, color, mask) {
  const {width, height, dial:[cx,cy,rx,ry], midtone} = profile;
  canvas.width=width;
  canvas.height=height;
  const ctx=canvas.getContext('2d');
  let weights;
  if(mask){
    ctx.drawImage(mask,(cx-rx)*width,(cy-ry)*height,2*rx*width,2*ry*height);
    weights=ctx.getImageData(0,0,width,height).data;
    ctx.clearRect(0,0,width,height);
  }
  ctx.drawImage(image,0,0,width,height);
  const pixels=ctx.getImageData(0,0,width,height);
  const data=pixels.data;
  const left=Math.floor((cx-rx)*width), right=Math.ceil((cx+rx)*width);
  const top=Math.floor((cy-ry)*height), bottom=Math.ceil((cy+ry)*height);
  for(let y=top;y<bottom;y++){
    for(let x=left;x<right;x++){
      const r=Math.hypot((x/width-cx)/rx,(y/height-cy)/ry);
      if(r>=1 || (profile.open && r<.67))continue;
      const i=4*(y*width+x), red=data[i], green=data[i+1], blue=data[i+2];
      const light=.2126*red+.7152*green+.0722*blue;
      const neutral=1-clamp((red-blue-12)/30);
      const weight=neutral*(weights?weights[i]/255:1)*clamp((1-r)*90)*clamp(light/24)*clamp((250-light)/18);
      const shade=Math.pow(light/midtone,.88);
      const reflection=Math.max(0,light-midtone)*.48;
      for(let c=0;c<3;c++){
        const target=color[c]*shade+reflection;
        data[i+c]+=(target-data[i+c])*weight;
      }
    }
  }
  ctx.putImageData(pixels,0,0);
}

export function updatePortrait(frame, model, theme, strap) {
  const profile=portraits[model] ?? portraits.aurelia;
  if(!portraits[model])model='aurelia';
  const image=frame.querySelector('img');
  const src='assets/img/'+model+(strap==='steel'?'-steel':'')+'.webp';
  image.width=profile.width;
  image.height=profile.height;
  frame.style.setProperty('--portrait-ratio',profile.width/profile.height);
  const version=(versions.get(frame) ?? 0)+1;
  versions.set(frame,version);
  frame.querySelector('.portrait-finish')?.remove();
  if(image.getAttribute('src')!==src)image.src=src;
  if(!Object.hasOwn(finishes,theme))return;
  Promise.all([image.decode(),lacquerMask(model)]).then(([,mask])=>{
    if(versions.get(frame)!==version)return;
    const canvas=document.createElement('canvas');
    canvas.className='portrait-finish';
    canvas.setAttribute('aria-hidden','true');
    paintFinish(canvas,image,profile,finishes[theme],mask);
    frame.append(canvas);
  }).catch(()=>{ /* The original product image remains available. */ });
}
