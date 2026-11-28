const frames = {
  studio: [667, 895, 42, 46, 33, 24],
  abyssal: [313, 589, 46, 48, 31, 16],
  aurelia: [389, 660, 46, 45, 36, 21],
  nocturne: [384, 682, 43, 48, 34, 19],
  sylva: [362, 668, 45, 48, 35, 19]
};

const colors = {blue: '#2865b4', black: '#252627', green: '#227b58', champagne: '#c39449'};
const key = 'oriel-portrait';

export function readPortrait() {
  try {
    const {model, theme} = JSON.parse(localStorage.getItem(key));
    if (Object.hasOwn(frames, model) && (theme === null || Object.hasOwn(colors, theme))) return {model, theme};
  } catch {}
  return {model: 'studio', theme: null};
}

export function savePortrait(model, theme) {
  try { localStorage.setItem(key, JSON.stringify({model, theme})); } catch {}
}

export function updatePortrait(frame, model, theme) {
  const [width, height, x, y, rx, ry] = frames[model];
  const image = frame.querySelector('img');
  const src = 'assets/img/' + model + '.webp';
  if (image.getAttribute('src') !== src) image.src = src;
  image.width = width;
  image.height = height;
  frame.style.setProperty('--portrait-ratio', width / height);
  frame.style.setProperty('--dial-shape', `ellipse(${rx}% ${ry}% at ${x}% ${y}%)`);
  frame.style.setProperty('--dial-color', colors[theme] ?? 'transparent');
}
