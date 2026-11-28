const frames = {
  studio: [667, 895, 42, 46, 33, 24],
  abyssal: [313, 589, 46, 47, 39, 21],
  aurelia: [389, 660, 44, 45, 40, 22],
  nocturne: [384, 682, 45.5, 47.2, 40.4, 21.7],
  sylva: [362, 668, 45, 46.5, 40, 22.2]
};

const colors = {blue: '#2865b4', black: '#252627', green: '#227b58', champagne: '#c39449'};
const key = 'oriel-portrait';

export function readPortrait() {
  try {
    const {model, theme, strap} = JSON.parse(localStorage.getItem(key));
    if (Object.hasOwn(frames, model) && (theme === null || Object.hasOwn(colors, theme))) return {model, theme, strap};
  } catch {}
  return {model: 'sylva', theme: null, strap: 'leather'};
}

export function savePortrait(model, theme, strap) {
  try { localStorage.setItem(key, JSON.stringify({model, theme, strap})); } catch {}
}

export function updatePortrait(frame, model, theme, strap) {
  const [width, height, x, y, rx, ry] = frames[model];
  const image = frame.querySelector('img');
  const src = 'assets/img/' + model + (strap === 'steel' && model !== 'studio' ? '-steel' : '') + '.webp';
  frame.style.setProperty('--photo-source', 'url(' + src + ')');
  for (const [name,value] of Object.entries({x,y,rx,ry})) frame.style.setProperty('--dial-' + name, value + '%');
  const [top,bottom] = ({abyssal:[25,74],aurelia:[20,78],nocturne:[22,74],sylva:[23,75]})[model] ?? [22,78];
  frame.style.setProperty('--cut-top', top + '%');
  frame.style.setProperty('--cut-bottom', bottom + '%');
  if (image.getAttribute('src') !== src) image.src = src;
  image.width = width;
  image.height = height;
  frame.style.setProperty('--portrait-ratio', width / height);
  frame.style.setProperty('--dial-shape', `ellipse(${rx}% ${ry}% at ${x}% ${y}%)`);
  frame.style.setProperty('--dial-color', colors[theme] ?? 'transparent');
}

// The detached pieces use the same pixels as the assembled watch.
export function addPhotoLayers(frame) {
  for (const part of ['upper', 'lower', 'case', 'movement', 'dial']) {
    const layer = document.createElement('div');
    layer.className = 'photo-piece photo-' + part;
    layer.setAttribute('aria-hidden', 'true');
    frame.append(layer);
  }
}
