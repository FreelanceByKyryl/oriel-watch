/* VALDOR home: one continuous 3D film.
   Gold dust gathers into the watch, a scan line turns the dust into the real watch in the same pose,
   then the page scroll lifts the layers apart, looks into the calibre, lights the lume and closes again. */
import {T, Watch} from './watch.js';
import {createFloorMirror} from './floor-mirror.js';

const $ = s => document.querySelector(s);
const all = s => [...document.querySelectorAll(s)];
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOut = v => 1 - (1 - clamp(v)) ** 3;
const inOut = v => { v = clamp(v); return v < .5 ? 4 * v * v * v : 1 - (-2 * v + 2) ** 3 / 2; };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = innerWidth < 760 || matchMedia('(pointer: coarse)').matches;

const canvas = $('#gl');
const intro = $('#intro');
const nav = $('.nav');
const pct = $('#pct');
const chapter = $('#secname');
const rail = $('#rail');
const hint = $('#hint');
const labelBox = $('#labels');
const panels = all('.panel').map(el => ({el, start: +el.dataset.a, end: +el.dataset.b}));
const specItems = [...document.querySelectorAll('.spec li')];
let specStop = 0, scatterAt = null;
document.addEventListener('click', e => {
  const a = e.target.closest?.('.cta[href]');
  if (!a || a.dataset.scattered || e.button !== 0 || matchMedia('(prefers-reduced-motion: reduce)').matches || !document.body.classList.contains('intro-done')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  a.classList.add('fill'); scatterAt = performance.now();
  setTimeout(() => { a.dataset.scattered = '1'; a.click(); }, 950);
}, true);
addEventListener('pageshow', e => { if (e.persisted) { scatterAt = null; document.querySelectorAll('.cta').forEach(c => { delete c.dataset.scattered; c.classList.remove('fill'); }); } });
const sections = [['Dive', 0], ['Design', .14], ['Anatomy', .34], ['Inside', .56], ['Lume', .72], ['Specs', .87]];
const dots = sections.map(([label, at]) => {
  const btn = document.createElement('button');
  btn.type = 'button'; btn.dataset.go = at; btn.setAttribute('aria-label', label);
  btn.innerHTML = '<span>' + label + '</span><i></i>';
  rail.append(btn);
  return btn;
});
for (const {el} of panels) {
  const heading = el.querySelector('h1,h2');
  heading.innerHTML = heading.innerHTML.split(/<br\s*\/?\s*>/i).map(line =>
    '<span class="headline-line"><span>' + line + '</span></span>').join('');
}

/* The opening wordmark is built from particles: they spiral in from a wide ring and settle into the letters. */
function buildTitle(h1, mobile) {
  const range = document.createRange(); range.selectNodeContents(h1);
  const r = range.getBoundingClientRect(), cs = getComputedStyle(h1);
  const W = Math.ceil(r.width), H = Math.ceil(r.height * 1.2);
  const off = document.createElement('canvas'); off.width = W; off.height = H;
  const g = off.getContext('2d');
  g.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
  g.textBaseline = 'middle'; g.fillStyle = '#fff';
  if ('letterSpacing' in g) g.letterSpacing = cs.letterSpacing;
  const tw = g.measureText('VALDOR').width || W;
  g.setTransform(W / tw, 0, 0, 1, 0, 0);
  g.fillText('VALDOR', 0, H / 2);
  const px = g.getImageData(0, 0, W, H).data, step = mobile ? 3 : 2, pts = [];
  for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (px[(y * W + x) * 4 + 3] > 140) pts.push(x, y);
  const max = mobile ? 5500 : 15000;
  let n = pts.length / 2;
  const idx = Array.from({length: n}, (_, i) => i);
  if (n > max) { for (let i = n - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [idx[i], idx[j]] = [idx[j], idx[i]]; } idx.length = max; n = max; }
  const cvs = document.createElement('canvas');
  cvs.className = 'intro-ptitle';
  $('#intro').prepend(cvs);
  const ctx = cvs.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  cvs.width = innerWidth * dpr; cvs.height = innerHeight * dpr;
  const cxm = innerWidth * .5, cym = innerHeight * .5, R = Math.hypot(innerWidth, innerHeight) * .5;
  const P = idx.map(i => {
    const a = Math.random() * 6.283, d = R * (.55 + Math.random() * .6);
    return {tx: r.left + pts[i * 2], ty: r.top + (r.height - H) / 2 + pts[i * 2 + 1], sx: cxm + Math.cos(a) * d, sy: cym + Math.sin(a) * d * .7, s: Math.random()};
  });
  document.getElementById('intro').classList.add('pt');
  return function draw(t, lift, time) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, t / 800) * (1 - lift) * .95;
    ctx.fillStyle = '#eaf1ff';
    const sz = (mobile ? 1.7 : 1.5);
    for (const p of P) {
      const q = Math.min(1, Math.max(0, (t - 1300 - p.s * 1500) / 1700)), e = q * q * (3 - 2 * q);
      const dx = (p.sx - p.tx) * (1 - e), dy = (p.sy - p.ty) * (1 - e), rot = (1 - e) * (1.6 + p.s * 1.8), c = Math.cos(rot), s = Math.sin(rot);
      let x = p.tx + dx * c - dy * s, y = p.ty + dx * s + dy * c;
      x += Math.sin(time * 1.6 + p.s * 60) * .7 * e; y += Math.cos(time * 1.3 + p.s * 40) * .7 * e - lift * lift * 140 * (.4 + p.s);
      ctx.fillRect(x, y, sz, sz);
    }
  };
}

const PARTS = ['crystal', 'bezel', 'hands', 'dial', 'case', 'movement', 'caseback'];
const WEIGHT = {crystal: .35, bezel: 1.6, hands: 4, dial: 1.1, case: 1.3, movement: 1.4, caseback: .8};
const NAMES = {
  crystal: ['Sapphire crystal', 'Domed, anti-reflective'], bezel: ['Bezel', 'Polished rim'],
  hands: ['Hands', 'Faceted, luminous'], dial: ['Dial', 'Sunburst finish'],
  case: ['Case', 'Machined from one block'], movement: ['Calibre 01', '312 components'],
  caseback: ['Caseback', 'Sapphire window']
};

/* ---------- scroll story: keyframes for the camera, the layers and the light ---------- */
const track = [];
let pose = {yaw: -8, pitch: 2, f: 1, cx: .55, rise: 0, clear: 0, lume: 0, k: 1.14, ty: -.4};
const mark = (at, delta = {}) => { pose = {...pose, ...delta}; track.push([at, pose]); };
mark(0); mark(.09);
mark(.17, {yaw: -7, pitch: 2, f: .72, cx: .95, k: 1, ty: 0});
mark(.27, {yaw: -9, pitch: -4, f: .8});
mark(.35, {yaw: -3, pitch: -52, f: 1.7, cx: -.45});
mark(.46, {rise: 1, yaw: -3, pitch: -60, f: 1.72, cx: -.25});
mark(.53);
mark(.61, {yaw: -34, pitch: -30, f: 1.5, cx: .9});
mark(.69, {yaw: -44, pitch: -20, f: 1.5});
mark(.76, {yaw: -12, pitch: 3, f: 1.02, cx: .9, rise: 0, lume: 1});
mark(.83);
mark(.875, {yaw: -8, pitch: 3, f: 1.0, cx: -1.9, lume: 0, k: 1.14, ty: -.4});
// Specifications: a macro tour (crown and case, crystal and dial, the movement through the caseback), then the watch turns to dust and re-forms.
mark(.90, {yaw: -8, pitch: 3, f: 1.0, cx: .95, k: 1.14, ty: -.4});
mark(.965, {yaw: -368, pitch: 3, f: 1.0, cx: .95});
mark(.972, {yaw: -368, pitch: 2, f: 1.0, cx: .95});
mark(1, {yaw: -368, pitch: 2, f: 1.0, cx: .95});
const keys = Object.keys(pose);
const sampled = {};
function sample(p) {
  let i = 0;
  while (i < track.length - 2 && p > track[i + 1][0]) i++;
  const [a, from] = track[i], [b, to] = track[i + 1];
  if (a >= .875 && a < .9) {
    // Specs chapter: one continuous Catmull-Rom flight through the keys, no stop-and-go between them.
    const u = (p - a) / (b - a), u2 = u * u, u3 = u2 * u, dt = b - a;
    const prev = track[i - 1], next = track[i + 2];
    for (const k of keys) {
      const m1 = i > 0 && track[i][0] > .875 ? (to[k] - prev[1][k]) / (b - prev[0]) * dt : 0;
      const m2 = next ? (next[1][k] - from[k]) / (next[0] - a) * dt : 0;
      sampled[k] = (2 * u3 - 3 * u2 + 1) * from[k] + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * to[k] + (u3 - u2) * m2;
    }
  } else {
    const t = smooth(a, b, p);
    for (const k of keys) sampled[k] = from[k] + (to[k] - from[k]) * t;
  }
  if (p >= .9) sampled.yaw = -8 - 360 * smooth(.9, .965, p); // one even, unhurried turn
  return sampled;
}

/* ---------- dust -> steel: a noise field decides where the dust crystallises into the real watch ---------- */
const DISSOLVE_GLSL = `
  float dh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float dn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(dh(i), dh(i + vec3(1,0,0)), f.x), mix(dh(i + vec3(0,1,0)), dh(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(dh(i + vec3(0,0,1)), dh(i + vec3(1,0,1)), f.x), mix(dh(i + vec3(0,1,1)), dh(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float dissolveField(vec3 w){ float n = dn(w * 2.0) * .7 + dn(w * 6.0) * .3; return n * .55 + clamp((3.4 - w.y) / 6.8, 0.0, 1.0) * .45; }
`;
function patchDissolve(root, uniform) {
  const seen = new Set();
  root.traverse(node => {
    if (!node.isMesh) return;
    for (const mat of Array.isArray(node.material) ? node.material : [node.material]) {
      if (!mat || seen.has(mat) || mat.isShaderMaterial) continue;
      seen.add(mat);
      mat.onBeforeCompile = shader => {
        shader.uniforms.uDis = uniform;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vDW;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvDW = transpose(mat3(viewMatrix)) * mvPosition.xyz + cameraPosition;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vDW; uniform float uDis;\n' + DISSOLVE_GLSL)
          .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uDis < 1.0 && dissolveField(vDW) > uDis + (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .06) discard;');
      };
      mat.customProgramCacheKey = () => 'dissolve';
      mat.needsUpdate = true;
    }
  });
}

/* ---------- particles sampled from the watch surfaces ---------- */
function sampleWatch(watch, count) {
  watch.root.updateMatrixWorld(true);
  const partOf = new Map();
  PARTS.forEach((key, i) => watch.parts[key]?.traverse(node => partOf.set(node, i)));
  const meshes = [], mats = [];   // one entry per mesh, or per instance of an instanced mesh (bracelet links)
  const inst = new T.Matrix4();
  watch.root.traverse(node => {
    if (!node.isMesh || !partOf.has(node)) return;
    for (let n = node; n; n = n.parent) if (!n.visible) return;
    const mat = Array.isArray(node.material) ? node.material[0] : node.material;
    if (mat?.transparent && mat.opacity < .2 && partOf.get(node) !== 0) return;
    if (node.isInstancedMesh) {
      for (let k = 0; k < node.count; k++) { node.getMatrixAt(k, inst); meshes.push(node); mats.push(new T.Matrix4().multiplyMatrices(node.matrixWorld, inst)); }
    } else { meshes.push(node); mats.push(node.matrixWorld); }
  });
  const tris = [], cdf = [];
  let total = 0;
  const va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3();
  meshes.forEach((mesh, mi) => {
    const pos = mesh.geometry.attributes.position, index = mesh.geometry.index;
    const n = index ? index.count : pos.count;
    const weight = WEIGHT[PARTS[partOf.get(mesh)]];
    for (let i = 0; i < n; i += 3) {
      const a = index ? index.getX(i) : i, b = index ? index.getX(i + 1) : i + 1, c = index ? index.getX(i + 2) : i + 2;
      va.fromBufferAttribute(pos, a).applyMatrix4(mats[mi]);
      vb.fromBufferAttribute(pos, b).applyMatrix4(mats[mi]);
      vc.fromBufferAttribute(pos, c).applyMatrix4(mats[mi]);
      vb.sub(va); vc.sub(va);
      const area = vb.cross(vc).length() * .5 * weight;
      if (!(area > 0)) continue;
      total += area;
      tris.push(mi, a, b, c);
      cdf.push(total);
    }
  });
  const local = new Float32Array(count * 3), part = new Float32Array(count), color = new Float32Array(count * 3),
    strap = new Float32Array(count);
  const box = new T.Box3(), size = new T.Vector3(), mid = new T.Vector3();
  const flagCache = new Map();
  const strapFlags = meshes.map((mesh, mi) => {
    if (PARTS[partOf.get(mesh)] !== 'case') return false;
    if (mesh.isInstancedMesh) return Math.abs(mats[mi].elements[13]) > 1.2;
    if (!flagCache.has(mesh)) {
      box.setFromObject(mesh); box.getSize(size); box.getCenter(mid);
      flagCache.set(mesh, Math.abs(mid.y) > 1.2 || (size.y > 1.5 && size.x < .7));
    }
    return flagCache.get(mesh);
  });
  const gold = new T.Color('#dfe8f5');
  const colors = meshes.map(mesh => {
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const c = new T.Color(1, 1, 1);
    if (PARTS[partOf.get(mesh)] === 'dial' && (mat?.map || !mat?.color)) c.set('#e8e3d6');
    else if (mat?.color) c.copy(mat.color);
    c.convertLinearToSRGB();
    return c.lerp(gold, .72);
  });
  const p = new T.Vector3();
  for (let i = 0; i < count; i++) {
    const target = Math.random() * total;
    let lo = 0, hi = cdf.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cdf[mid] < target) lo = mid + 1; else hi = mid; }
    const mi = tris[lo * 4], a = tris[lo * 4 + 1], b = tris[lo * 4 + 2], c = tris[lo * 4 + 3];
    const mesh = meshes[mi], pos = mesh.geometry.attributes.position;
    let u = Math.random(), v = Math.random();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    va.fromBufferAttribute(pos, a); vb.fromBufferAttribute(pos, b); vc.fromBufferAttribute(pos, c);
    vb.sub(va); vc.sub(va);
    p.copy(va).addScaledVector(vb, u).addScaledVector(vc, v).applyMatrix4(mats[mi]);
    local.set([p.x, p.y, p.z], i * 3);
    part[i] = partOf.get(mesh);
    strap[i] = strapFlags[mi] ? 1 : 0;
    const col = colors[mi];
    color.set([col.r, col.g, col.b], i * 3);
  }
  return {local, part, color, strap};
}

function fallback(error) {
  console.warn('VALDOR: 3D scene unavailable.', error);
  document.documentElement.classList.remove('intro-lock');
  document.body.classList.add('intro-done', 'no-webgl');
  intro?.remove();
  canvas.hidden = true;
  panels[0].el.style.opacity = 1; panels[0].el.style.visibility = 'visible';
}

(async function main() {
  let renderer;
  try {
    renderer = new T.WebGLRenderer({canvas, antialias: !narrow && devicePixelRatio < 1.5, alpha: true, powerPreference: 'high-performance'});
  } catch (error) { return fallback(error); }
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .94;
  renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, .1, 100);
  const rig = new T.Group();
  rig.rotation.order = 'YXZ';
  scene.add(rig);
  const keyLight = new T.DirectionalLight(0xfff1df, 1.9); keyLight.position.set(-3, 4, 6);
  const rimLight = new T.DirectionalLight(0xffd9a0, 2.0); rimLight.position.set(4, 1, -3);
  const fillLight = new T.HemisphereLight(0xfff8ec, 0x2a2118, .42);
  scene.add(keyLight, rimLight, fillLight);
  Watch.studioEnvironment(renderer, scene);
  const pipeline = Watch.createPipeline(renderer, scene, camera);

  // The hero watch: a steel sports model with a bracelet, rendered live.
  const model = window.ORIEL_MODELS.find(m => m.id === 'meridian');
  all('[data-case-spec]').forEach(el => { el.textContent = model.mat; });
  const watch = Watch.build({modelId: model.id, procedural: true, glb: null, theme: 'ocean', strap: 'steel',
    renderer, aniso: renderer.capabilities.getMaxAnisotropy()});
  await watch.ready;
  watch.setMetal(model.mc, model.pc);
  watch.setTheme('ocean');
  rig.add(watch.root);
  const state = {t: 0, ang: 0, E: 0, front: 1, brace: 1, lume: 0, dark: 0, open: 0};
  watch.update(state);
  watch.root.updateMatrixWorld(true);

  const disU = {value: reduced ? 2 : -.2};
  patchDissolve(watch.root, disU);

  // Dust cloud.
  const COUNT = narrow ? 110000 : 420000;
  const sampleData = sampleWatch(watch, COUNT);
  // A slow white vortex: the dust starts as a wide spiral disc and is pulled into the watch.
  const start = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const r = 3.5 + Math.pow(Math.random(), .65) * 15, a = Math.random() * Math.PI * 2 + r * .35;
    start.set([r * Math.cos(a), (Math.random() - .5) * r * .55 + Math.sin(a * 2) * .6, r * Math.sin(a) * .8 - 2], i * 3);
    seed[i] = Math.random();
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(COUNT * 3), 3));
  geometry.setAttribute('aLocal', new T.BufferAttribute(sampleData.local, 3));
  geometry.setAttribute('aStart', new T.BufferAttribute(start, 3));
  geometry.setAttribute('aColor', new T.BufferAttribute(sampleData.color, 3));
  geometry.setAttribute('aPart', new T.BufferAttribute(sampleData.part, 1));
  geometry.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
  geometry.setAttribute('aStrap', new T.BufferAttribute(sampleData.strap, 1));
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 60);
  const partMatrices = PARTS.map(() => new T.Matrix4());
  const dustMaterial = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: {
      uPart: {value: partMatrices}, uForm: {value: 0}, uTime: {value: 0}, uAura: {value: 0}, uStrap: {value: 0},
      uCut: {value: 5}, uDis: disU, uDust: {value: 1}, uBoost: {value: 1},
      uSize: {value: narrow ? 1.5 : 1.0}, uMouse: {value: new T.Vector3(0, 0, 99)}, uMouseOn: {value: 0}, uScale: {value: renderer.getPixelRatio()}
    },
    vertexShader: `
      attribute vec3 aLocal, aStart, aColor; attribute float aPart, aSeed, aStrap;
      uniform mat4 uPart[7];
      uniform vec3 uMouse; uniform float uMouseOn;
      uniform float uForm, uTime, uAura, uStrap, uCut, uDis, uDust, uBoost, uSize, uScale;
      varying vec3 vC; varying float vA;
      ${DISSOLVE_GLSL}
      void main(){
        int id = int(aPart + .5);
        vec3 target = (uPart[id] * vec4(aLocal, 1.0)).xyz;
        float p = clamp((uForm - aSeed * .62) / .38, 0.0, 1.0);
        float e = p * p * (3.0 - 2.0 * p);
        float arm = floor(fract(aSeed * 91.7) * 7.0) / 7.0 * 6.2832 + uTime * .35;
        vec3 sun = aStart;
        vec3 dir = normalize(target - aStart);
        vec3 a1 = normalize(cross(dir, vec3(.3, .9, .2))), a2 = cross(dir, a1);
        float bend = 3.4 + 4.2 * fract(aSeed * 53.1);
        vec3 ctrl = mix(sun, target, .5) + (a1 * cos(arm) + a2 * sin(arm)) * bend;
        float q = 1.0 - e;
        vec3 pos = q * q * sun + 2.0 * q * e * ctrl + e * e * target;
        float settle = smoothstep(.75, 1.0, e);
        float shimmer = (.004 + uAura * .02) * settle;
        pos += vec3(sin(uTime*1.7 + aSeed*50.), cos(uTime*1.3 + aSeed*43.), sin(uTime*1.1 + aSeed*31.)) * (shimmer + (1.0 - settle) * .025);
        pos += normalize(aLocal + vec3(.001)) * uAura * (.05 + aSeed * .32) * (.5 + .5 * sin(uTime * 1.6 + aSeed * 20.));
        vec3 dm = pos - uMouse; float dl = length(dm); float fo = exp(-dl * dl * 1.7) * uMouseOn * smoothstep(.55, 1., e);
        pos += (dm / (dl + .001)) * fo * (.35 + aSeed * .55) + cross(dm, vec3(0., 0., 1.)) * fo * .9;
        vec4 world = modelMatrix * vec4(pos, 1.0);
        float fld = dissolveField(world.xyz);
        float revealed = 1.0 - smoothstep(uDis - .16, uDis + .02, fld);
        float edge = exp(-pow((fld - uDis) * 9.0, 2.0)) * smoothstep(-.1, .0, uDis) * (1.0 - smoothstep(.95, 1.1, uDis));
        vec4 mv = viewMatrix * world;
        gl_Position = projectionMatrix * mv;
        float spark = pow(.5 + .5 * sin(uTime * 2.4 + aSeed * 90.0), 8.0);
        gl_PointSize = uSize * uScale * (10.0 / -mv.z) * (.7 + aSeed * .9 + spark * mix(1.6, .45, min(uAura, 1.0))) * (1.0 + (1.0 - e) * .6);
        vec3 hot = vec3(.8, .9, 1.0) * 2.1;
        vC = mix(hot, aColor, smoothstep(.45, 1.0, e)) * (.34 + spark * mix(1.1, .35, min(uAura, 1.0)));
        float launched = smoothstep(.0, .06, p);
        vA = (.25 + .75 * e) * launched * mix(1.0, uDust, revealed) * (1.0 - aStrap * uStrap) * uBoost * (1.0 + edge * 1.6);
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vA;
      void main(){
        float d = length(gl_PointCoord - .5);
        float a = smoothstep(.5, .05, d);
        gl_FragColor = vec4(vC * a * vA * .6, a * vA);
      }`
  });
  const dust = new T.Points(geometry, dustMaterial);
  dust.frustumCulled = false;
  rig.add(dust);

  // Drifting mist behind the watch (screen-filling, cheap 3-octave noise).
  const smoke = new T.Mesh(new T.PlaneGeometry(34, 22), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: {uTime: {value: 0}, uA: {value: 0}},
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `varying vec2 vUv; uniform float uTime, uA;
      float h(vec2 p){return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);}
      float n(vec2 p){vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<2;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}
      void main(){
        vec2 p = vUv * vec2(4.2, 2.6);
        float t = uTime * .045;
        float w = fbm(p + vec2(t, -t * .6));
        float m = fbm(p * 1.6 + w * 1.7 + vec2(-t * 1.3, t));
        float v = smoothstep(.34, .85, m);
        float mask = smoothstep(.0, .35, vUv.x) * smoothstep(1., .55, vUv.x) * smoothstep(.0, .3, vUv.y) * smoothstep(1., .6, vUv.y);
        float a = v * mask * uA;
        gl_FragColor = vec4(vec3(.5, .52, .58) * a, a * .55);
      }`
  }));
  smoke.position.z = -8; smoke.renderOrder = -2;
  scene.add(smoke);

  // Fine white motes in the air, drifting up, catching the light.
  const MOTES = narrow ? 700 : 2200;
  const mpos = new Float32Array(MOTES * 3), mseed = new Float32Array(MOTES);
  for (let i = 0; i < MOTES; i++) { mpos.set([(Math.random() - .5) * 16, Math.random() * 7, (Math.random() - .55) * 9], i * 3); mseed[i] = Math.random(); }
  const motesGeo = new T.BufferGeometry();
  motesGeo.setAttribute('position', new T.BufferAttribute(mpos, 3));
  motesGeo.setAttribute('aSeed', new T.BufferAttribute(mseed, 1));
  const motes = new T.Points(motesGeo, new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: {uTime: {value: 0}, uA: {value: 0}, uScale: {value: renderer.getPixelRatio()}},
    vertexShader: `attribute float aSeed; uniform float uTime, uScale; varying float vA;
      void main(){ vec3 p = position; p.y = mod(p.y + uTime * (.05 + aSeed * .16), 7.) - 3.5; p.x += sin(uTime * .25 + aSeed * 30.) * .5; p.z += cos(uTime * .2 + aSeed * 20.) * .4;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = uScale * (1.4 + aSeed * 3.4) * (7.0 / -mv.z);
        vA = (.25 + .6 * aSeed) * (.4 + .6 * sin(uTime * (.6 + aSeed) + aSeed * 40.0) * sin(uTime * (.6 + aSeed) + aSeed * 40.0)); }`,
    fragmentShader: `uniform float uA; varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .0, d);
      gl_FragColor = vec4(vec3(.88, .94, 1.) * a * vA * uA, a * vA * uA); }`
  }));
  motes.frustumCulled = false;
  scene.add(motes);

  // Anatomy glow: every layer is circled by orbiting sparks, and thin ribbons of light climb through the whole tower.
  const orbit = new T.Group();
  watch.root.add(orbit);
  const caseBox = new T.Box3().setFromObject(watch.parts.case || watch.root), caseSize = caseBox.getSize(new T.Vector3());
  const orbitR = Math.max(.4, Math.min(caseSize.x, caseSize.y) * .5);
  const SP_VERT = `attribute float aSeed; uniform float uTime, uScale, uA, uR, uDir; uniform vec3 uC; varying float vA;
    void main(){
      float a = aSeed * 6.2832 + uTime * uDir * (.35 + fract(aSeed * 13.) * .6);
      float rr = uR * (1.02 + .22 * fract(aSeed * 7.7));
      float z = (fract(aSeed * 31.) - .5) * .12 + sin(uTime * .8 + aSeed * 20.) * .025;
      vec4 mv = modelViewMatrix * vec4(uC + vec3(cos(a) * rr, sin(a) * rr, z), 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = uScale * (2.6 + aSeed * 5.0) * (9.0 / -mv.z);
      vA = uA * 2.2 * (.3 + .7 * fract(aSeed * 5.)) * (.55 + .45 * sin(uTime * 2.0 + aSeed * 50.));
    }`;
  const ST_VERT = `attribute float aSeed; uniform float uTime, uScale, uA, uR, uZ0, uZ1; varying float vA;
    void main(){
      float fil = floor(aSeed * 16.) / 16.;
      float ang = fil * 6.2832 + fil * 9.0;
      float rad = uR * (.15 + .85 * fract(fil * 7.3 + .21));
      float t = fract(aSeed * 160. + uTime * (.05 + .06 * fract(fil * 11.7)));
      float z = mix(uZ0, uZ1, t);
      vec3 p = vec3(cos(ang) * rad, sin(ang) * rad, z) + vec3(sin(aSeed * 90. + uTime), cos(aSeed * 70. + uTime * .8), 0.) * .02;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = uScale * (2.2 + fract(aSeed * 40.) * 3.5) * (9.0 / -mv.z);
      vA = uA * 2.4 * sin(t * 3.1416) * (.35 + .65 * fract(aSeed * 17.));
    }`;
  const SP_FRAG = `varying float vA; void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .0, d);
    gl_FragColor = vec4(vec3(.82, .92, 1.) * a * vA, a * vA); }`;
  const sparkMat = (vs, extra) => new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexShader: vs, fragmentShader: SP_FRAG,
    uniforms: {uTime: {value: 0}, uScale: {value: renderer.getPixelRatio()}, uA: {value: 0}, uR: {value: orbitR}, ...extra}
  });
  const seedGeo = n => {
    const g = new T.BufferGeometry(), sd = new Float32Array(n);
    for (let i = 0; i < n; i++) sd[i] = Math.random();
    g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aSeed', new T.BufferAttribute(sd, 1));
    return g;
  };
  const ringMats = PARTS.map((key, i) => {
    const m = sparkMat(SP_VERT, {uC: {value: new T.Vector3()}, uDir: {value: i % 2 ? -1 : 1}});
    const pts = new T.Points(seedGeo(narrow ? 420 : 1300), m);
    pts.frustumCulled = false; orbit.add(pts);
    return m;
  });
  const streamMat = sparkMat(ST_VERT, {uZ0: {value: -1}, uZ1: {value: 1}});
  const streamPts = new T.Points(seedGeo(narrow ? 1800 : 4800), streamMat);
  streamPts.frustumCulled = false; orbit.add(streamPts);
  orbit.visible = false;
  const orbitV = new T.Vector3();

  // Light shapes for the assembly: a shockwave ring and the scan line that turns dust into steel.
  const glowShader = frag => new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    uniforms: {uA: {value: 0}, uR: {value: 0}},
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec2 vUv; uniform float uA, uR;' + frag
  });
  const wave = new T.Mesh(new T.PlaneGeometry(22, 22), glowShader(`
    void main(){ float d = length(vUv - .5) * 2.; float ring = smoothstep(.09, .0, abs(d - uR)) * (1. - uR);
      gl_FragColor = vec4(vec3(.82, .92, 1.) * ring * uA * 1.6, ring * uA); }`));
  wave.position.z = .3;
  rig.add(wave);
  const scan = new T.Mesh(new T.PlaneGeometry(7, .05), glowShader(`
    void main(){ float y = abs(vUv.y - .5) * 2.; float core = pow(1. - y, 2.); float x = 1. - abs(vUv.x - .5) * 2.;
      float a = core * smoothstep(.0, .3, x) * uA;
      gl_FragColor = vec4(vec3(.8, .92, 1.) * a * 2.2, a); }`));
  scan.position.z = .6;
  scene.add(scan);
  const glow = scan.clone();
  glow.material = scan.material.clone();
  glow.scale.set(1, 8, 1);
  scene.add(glow);
  renderer.clippingPlanes = [];
  scan.visible = glow.visible = false;   // the line is gone: dust now crystallises into steel through a noise field
  if (reduced) wave.visible = false;

  // Dust bed the layers rise from.
  const FLOOR = narrow ? 9000 : 24000;
  const fpos = new Float32Array(FLOOR * 3), fseed = new Float32Array(FLOOR);
  for (let i = 0; i < FLOOR; i++) {
    const r = Math.sqrt(Math.random()) * 8, a = Math.random() * Math.PI * 2;
    fpos.set([Math.cos(a) * r, 0, Math.sin(a) * r], i * 3);
    fseed[i] = Math.random();
  }
  const floorGeo = new T.BufferGeometry();
  floorGeo.setAttribute('position', new T.BufferAttribute(fpos, 3));
  floorGeo.setAttribute('aSeed', new T.BufferAttribute(fseed, 1));
  const floorMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: {uTime: {value: 0}, uRise: {value: 0}, uI: {value: .3}, uScale: {value: renderer.getPixelRatio()}},
    vertexShader: `
      attribute float aSeed; uniform float uTime, uRise, uScale; varying float vA;
      void main(){
        vec3 p = position;
        float r = length(p.xz);
        p.y += sin(r * 2.2 - uTime * 1.3 + aSeed * 6.0) * .05;
        float lift = uRise * pow(aSeed, 2.0) * 4.2 * (1.0 - smoothstep(0.0, 4.5, r));
        p.y += mod(lift + uTime * .25 * aSeed, 4.4) * step(.001, uRise) * (.4 + aSeed);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uScale * (1.0 + aSeed * 2.2) * (9.0 / -mv.z);
        vA = (1.0 - smoothstep(1.5, 8.0, r)) * (.45 + .55 * sin(uTime + aSeed * 40.0));
      }`,
    fragmentShader: `
      uniform float uI; varying float vA;
      void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,.0,d);
      gl_FragColor=vec4(vec3(.82,.88,.97)*a*vA*uI,a*vA*uI);}`
  });
  const floor = new T.Points(floorGeo, floorMat);
  floor.position.y = -3.1;
  floor.frustumCulled = false;
  scene.add(floor);

  // A black glossy floor under the bracelet. It mirrors the real watch (not the dust) from a camera placed under the floor.
  const footY = new T.Box3().setFromObject(watch.root).min.y - .04;
  const mirror = createFloorMirror(T, renderer, scene, camera, {mobile: narrow, hide: [dust, smoke, motes, wave, scan, glow, floor]});


  // Part labels for the anatomy chapter.
  const labels = PARTS.map((key, i) => {
    const el = document.createElement('div');
    el.className = 'il';
    el.innerHTML = '<i class="ln"></i><div class="t"><b>' + NAMES[key][0] + '</b><small>' + NAMES[key][1] + '</small></div>';
    el.style.opacity = '1';
    labelBox.append(el);
    return {key, el};
  });
  const anchorOf = key => watch.anchors[key === 'caseback' ? 'back' : key] || watch.parts[key];

  const resize = () => {
    pipeline.resize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener('resize', resize);

  /* ---------- driver ---------- */
  const maxScroll = () => Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const span = (h, w) => Math.max(h, w / camera.aspect) / (2 * Math.tan(camera.fov * Math.PI / 360));
  const tmp = new T.Vector3();
  let progress = 0, introT = 0, introDone = reduced, clock = 0, last = performance.now();
  let mx = 0, my = 0, turnX = 0, turnY = 0, slow = 0, frames = 0, skip = false;
  if (reduced) { dustMaterial.uniforms.uForm.value = 1; dustMaterial.uniforms.uDust.value = .2; }
  let pointerAge = 9;
  addEventListener('pointermove', e => { pointerAge = 0; mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; }, {passive: true});
  addEventListener('pointerdown', () => { skip = true; });
  addEventListener('keydown', () => { skip = true; });

  // Auto tour: the story plays by itself like a film; any wheel, touch or key press hands control back.
  const AUTO_DUR = 64;
  let auto = false, autoY = 0;
  const tour = document.createElement('button');
  tour.className = 'tour'; tour.type = 'button'; tour.hidden = true;
  tour.innerHTML = '<i></i><span></span>';
  document.body.append(tour);
  function setAuto(on) {
    auto = on; autoY = scrollY;
    tour.dataset.on = on ? '1' : '0';
    tour.querySelector('span').textContent = on ? 'Pause tour' : (scrollY > maxScroll() - 4 ? 'Replay tour' : 'Play tour');
  }
  tour.addEventListener('click', () => {
    if (!auto && scrollY > maxScroll() - 4) scrollTo(0, 0);
    setAuto(!auto);
  });
  for (const ev of ['wheel', 'touchstart']) addEventListener(ev, () => { if (auto) setAuto(false); }, {passive: true});
  addEventListener('keydown', () => { if (auto && introDone) setAuto(false); });
  let titleDraw = null, liftAt = 0;
  if (!reduced) { try { await document.fonts.ready; titleDraw = buildTitle($('.intro-title h1'), narrow); } catch (e) { console.warn(e); } }

  /* Headlines made of particles: each panel's heading is sampled from the real text and drawn as one tiny screen-space point cloud.
     The points gather into the words as the panel arrives and scatter again as it leaves. One draw call per visible heading. */
  const tcv = document.createElement('canvas'), tctx = tcv.getContext('2d');
  tcv.className = 'ptx-canvas'; document.body.appendChild(tcv);
  let tdpr = 1, textDirty = true;
  const sizeText = () => { tdpr = Math.min(devicePixelRatio || 1, 1.5); tcv.width = Math.round(innerWidth * tdpr); tcv.height = Math.round(innerHeight * tdpr); textDirty = true; };
  const textPts = [];
  function buildText() {
    textPts.forEach(t => t.el.classList.remove('ptx'));
    textPts.length = 0;
    sizeText(); textDirty = true;
    if (reduced) return;
    const step = narrow ? 3 : 2, cap = narrow ? 3500 : 9000;
    panels.slice(1).forEach(({el, start, end}) => {
      const h = el.querySelector('h1,h2');
      if (!h) return;
      const wasHidden = el.hidden;
      el.hidden = false; el.style.visibility = 'hidden';
      el.style.setProperty('--line-shift', '0%'); el.style.setProperty('--line-shift-next', '0%');
      const words = [];
      const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
      for (let node; (node = walk.nextNode());) {
        const cs = getComputedStyle(node.parentElement), re = /\S+/g;
        for (let m; (m = re.exec(node.data));) {
          const range = document.createRange(); range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
          const r = range.getBoundingClientRect();
          if (r.width > 1) words.push({text: m[0], r, font: cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily, color: cs.color, ls: cs.letterSpacing});
        }
      }
      el.hidden = wasHidden; el.style.visibility = wasHidden ? 'hidden' : 'visible';
      if (!words.length) return;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      words.forEach(({r}) => { x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); });
      x0 = Math.floor(x0) - 6; y0 = Math.floor(y0) - 6;
      const W = Math.ceil(x1 - x0) + 6, H = Math.ceil(y1 - y0) + 6;
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d', {willReadFrequently: true});
      g.textBaseline = 'middle';
      for (const w of words) {
        g.font = w.font; g.fillStyle = '#f6f1e7';
        if ('letterSpacing' in g) g.letterSpacing = w.ls === 'normal' ? '0px' : w.ls;
        const tw = g.measureText(w.text).width || w.r.width;
        g.setTransform(w.r.width / tw, 0, 0, 1, w.r.left - x0, w.r.top - y0 + w.r.height / 2);
        g.fillText(w.text, 0, 0);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      const px = g.getImageData(0, 0, W, H).data, idx = [];
      for (let y = 0; y < H; y += step) for (let x = 0; x < W; x += step) if (px[(y * W + x) * 4 + 3] > 120) idx.push(x, y);
      let n = idx.length / 2;
      if (n < 20) return;
      const keep = n > cap ? cap : n, order = Array.from({length: n}, (_, i) => i);
      if (n > cap) for (let i = n - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
      const aT = new Float32Array(keep * 2), aSeed = new Float32Array(keep);
      for (let i = 0; i < keep; i++) {
        aT[i * 2] = idx[order[i] * 2] + x0; aT[i * 2 + 1] = idx[order[i] * 2 + 1] + y0;
        aSeed[i] = Math.random();
      }
      el.classList.add('ptx');
      textPts.push({n: keep, aT, aSeed, el, a: start, b: end, form: 0, dwell: 0});
    });
  }
  buildText();
  let textTimer = 0, textLast = 0;
  addEventListener('resize', () => { clearTimeout(textTimer); textTimer = setTimeout(buildText, 300); });
  const T_FORM = 3800, T_SCAN0 = 4100, T_SCAN1 = 6700, T_TITLE = 2500, T_END = 7500;
  let tIntro = 0;
  function finishIntro() {
    introDone = true;
    renderer.clippingPlanes = [];
    disU.value = 2;
    scan.visible = glow.visible = wave.visible = false;
    dustMaterial.uniforms.uDust.value = .35;
    geometry.setDrawRange(0, Math.floor(COUNT * (narrow ? .5 : .32)));
    intro.classList.add('lift'); liftAt = performance.now();
    if (!reduced) { setAuto(false); setTimeout(() => { if (scrollY < 5) setAuto(true); }, 1800); }
    document.documentElement.classList.remove('intro-lock');
    document.body.classList.add('intro-done');
    setTimeout(() => intro.remove(), 900);
  }
  const t0 = performance.now();
  const freezeAt = new URLSearchParams(location.search).has('at') ? +new URLSearchParams(location.search).get('at') : null;

  let ema = .016, adaptTick = 0, ratioNow = renderer.getPixelRatio();
  const ratioMin = narrow ? .7 : .8;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (document.hidden) return;
    clock += dt;
    frames++;
    if (frames > 30 && frames < 75) {
      slow += dt > .034 ? 1 : 0;
      if (frames === 74 && slow > 28) { geometry.setDrawRange(0, Math.floor(COUNT * .25)); mirror.lighten(); }
    }

    if (auto && introDone) {
      if (Math.abs(scrollY - autoY) > 4) setAuto(false);
      else {
        autoY = Math.min(maxScroll(), autoY + dt * maxScroll() / AUTO_DUR);
        scrollTo(0, autoY);
        if (autoY >= maxScroll() - 1) setAuto(false);
      }
    }
    // Scroll progress, eased.
    const target = clamp(scrollY / maxScroll());
    progress += (target - progress) * (reduced ? 1 : 1 - Math.exp(-7 * dt));
    if (Math.abs(target - progress) < .0001) progress = target;
    const s = introDone ? sample(progress) : sample(0);

    // Intro clock.
    let form = 1, spin = 0;
    if (!introDone) {
      let t = freezeAt === null ? now - t0 : freezeAt;
      if (skip && t < T_SCAN0 - 300) { introT = T_SCAN0 - 300; }
      t = Math.max(t, introT);
      tIntro = t;
      form = clamp(t / T_FORM);
      spin = 1 - easeOut(clamp(t / (T_SCAN0 - 200)));
      const scanP = inOut((t - T_SCAN0) / (T_SCAN1 - T_SCAN0));
      disU.value = -.08 + 1.12 * scanP;
      dustMaterial.uniforms.uDust.value = 1 - .78 * smooth(0, 1, scanP);
      const wv = clamp((t - (T_FORM - 400)) / 1400);
      wave.material.uniforms.uA.value = Math.sin(wv * Math.PI) * .9; wave.material.uniforms.uR.value = wv;
      s.f *= 1 + .5 * (1 - smooth(0, T_FORM, t)) + .06 * (1 - smooth(T_SCAN0, T_END, t));
      intro.classList.toggle('on', t >= T_TITLE);
      if (t >= T_END) finishIntro();
    }
    if (titleDraw) {
      const lift = introDone ? Math.min(1, (now - liftAt) / 700) : 0;
      titleDraw(tIntro, lift, clock);
      if (lift >= 1) { titleDraw = null; $('.intro-ptitle')?.remove(); }
    }
    smoke.material.uniforms.uTime.value = clock;
    smoke.material.uniforms.uA.value = (introDone ? (narrow ? .55 : .75) * (1 - smooth(.02, .16, progress)) : smooth(0, 1800, tIntro) * (narrow ? .55 : .75));
    smoke.visible = smoke.material.uniforms.uA.value > .01;
    motes.material.uniforms.uTime.value = clock;
    motes.material.uniforms.uA.value = (introDone ? .8 * (1 - smooth(.3, .5, progress)) : smooth(0, 1200, tIntro)) * (1 - .8 * s.lume);
    motes.visible = motes.material.uniforms.uA.value > .01;
    dustMaterial.uniforms.uForm.value = form;

    // Pose.
    turnX += (mx * 10 - turnX) * (1 - Math.exp(-3 * dt));
    turnY += (my * 5 - turnY) * (1 - Math.exp(-3 * dt));
    const idle = reduced ? 0 : Math.sin(clock * .5) * 3 * (1 - smooth(.06, .14, progress));
    const free = 1 - smooth(.5, .62, progress) * (1 - smooth(.72, .78, progress));
    rig.rotation.set((s.pitch + turnY * free + 10 * spin) * Math.PI / 180, (s.yaw + idle + turnX * free - 74 * spin) * Math.PI / 180, 0);
    const cx = narrow ? 0 : s.cx;
    const base = span(5.6, 3.4);
    rig.position.set(cx, narrow ? .35 * (1 - s.rise) : 0, 0);
    // On a phone the watch stands higher and smaller in the opening and closing poses, so its reflection fits above the text.
    const zoom = narrow ? 1 + (s.k - 1) * 2.4 : s.k, lift = narrow ? s.ty * 2.4 : s.ty;
    camera.position.set(0, .5 + lift, base * s.f * zoom * (narrow ? 1.04 + .62 * s.rise : 1));
    if (introDone && !reduced) { camera.position.x += Math.sin(clock * .17) * .16; camera.position.y += Math.cos(clock * .13) * .06; }
    camera.lookAt(0, .1 + lift, 0);
    camera.updateMatrixWorld(); rig.updateMatrixWorld();
    // Anatomy glow follows the layers.
    const orbitA = smooth(.25, .95, s.rise) * (1 - s.clear) * (1 - s.lume);
    orbit.visible = orbitA > .01;
    if (orbit.visible) {
      let z0 = 1e9, z1 = -1e9;
      PARTS.forEach((key, i) => {
        const part = watch.parts[key], m = ringMats[i];
        if (!part) { m.uniforms.uA.value = 0; return; }
        part.getWorldPosition(orbitV); watch.root.worldToLocal(orbitV);
        m.uniforms.uC.value.copy(orbitV); m.uniforms.uA.value = orbitA; m.uniforms.uTime.value = clock;
        z0 = Math.min(z0, orbitV.z); z1 = Math.max(z1, orbitV.z);
      });
      streamMat.uniforms.uA.value = orbitA; streamMat.uniforms.uTime.value = clock;
      streamMat.uniforms.uZ0.value = z0 - .25; streamMat.uniforms.uZ1.value = z1 + .25;
    }
    pointerAge += dt;
    const mOn = !narrow && pointerAge < 2.2 && (introDone || form > .9) ? 1 : 0;
    dustMaterial.uniforms.uMouseOn.value += (mOn - dustMaterial.uniforms.uMouseOn.value) * (1 - Math.exp(-6 * dt));
    if (mOn) {
      tmp.set(mx * 2, -my * 2, .5).unproject(camera).sub(camera.position);
      const k = -camera.position.z / tmp.z;
      tmp.multiplyScalar(k).add(camera.position);
      rig.worldToLocal(tmp);
      dustMaterial.uniforms.uMouse.value.copy(tmp);
    }

    // Watch layers.
    state.t = clock; state.ang = clock * .9 + progress * 46;
    state.E = s.rise; state.front = 1 - s.clear; state.brace = 1 - smooth(0, .6, s.rise);
    state.lume = s.lume; state.dark = s.lume;
    watch.update(state);
    watch.root.updateMatrixWorld(true);
    PARTS.forEach((key, i) => { watch.parts[key].updateMatrix(); partMatrices[i].copy(watch.parts[key].matrix); });

    // Light.
    keyLight.intensity = 1.9 * (1 - .98 * s.lume);
    rimLight.intensity = 2.0 * (1 - .96 * s.lume);
    fillLight.intensity = .42 * (1 - .98 * s.lume);
    renderer.toneMappingExposure = .94 - .5 * s.lume;
    dustMaterial.uniforms.uTime.value = clock;
    // Specs finale: the watch turns to dust and gathers itself again.
    // "Choose your watch": the watch bursts into dust, then the page changes.
    const dustP = scatterAt === null ? 0 : clamp((now - scatterAt) / 1050);
    if (introDone) disU.value = dustP > .001 ? 1.05 - 1.2 * smooth(0, .75, dustP) : 2;
    specStop = progress < .915 ? 0 : progress < .935 ? 1 : progress < .95 ? 2 : 3;
    specItems.forEach((li, i) => li.classList.toggle('on', i === specStop));
    dustMaterial.uniforms.uAura.value = s.rise * (1 - s.clear * .6) + 9 * dustP * dustP;
    dustMaterial.uniforms.uStrap.value = smooth(0, .5, s.rise);
    dustMaterial.uniforms.uBoost.value = introDone ? (.7 + 1.2 * s.rise) * (1 - .5 * s.clear) * (1 - .85 * s.lume) * (1 + 1.4 * dustP) : 1;
    floorMat.uniforms.uTime.value = clock;
    floorMat.uniforms.uRise.value = s.rise * (1 - s.lume);
    floorMat.uniforms.uI.value = (.22 + .75 * s.rise) * (1 - .9 * s.lume) * (introDone ? 1 : smooth(3000, 4200, now - t0));
    // The floor shows in the calm poses only: the opening, and the closing turn. Never in the dive into the movement.
    const calm = Math.max(1 - smooth(.07, .16, progress), smooth(.84, .9, progress)) * (1 - s.lume) * (1 - s.rise) * (1 - smooth(.885, .895, progress) * (1 - smooth(.955, .965, progress)));
    mirror.update(rig.position.y + footY, rig.position.x, reduced && !introDone ? 0 : calm * (introDone ? 1 : smooth(T_SCAN0 - 200, T_SCAN1, tIntro)));
    // The dust is only worth drawing while it shows: the opening, the anatomy, the finale.
    dust.visible = !introDone || s.rise > .02 || dustP > .001;
    // The burst uses every particle for its one second; the rest of the page keeps the light count.
    if (introDone) {
      const want = dustP > .001 ? COUNT : Math.floor(COUNT * ((narrow ? .5 : .32) + (narrow ? .25 : .5) * s.rise));
      if (geometry.drawRange.count !== want) geometry.setDrawRange(0, want);
      dustMaterial.uniforms.uSize.value = (narrow ? 1.5 : 1.0) * (1 + .5 * dustP);
    }
    // Adaptive resolution: if the device cannot hold ~48 fps, the picture gets a little softer until it can.
    if (introDone && frames > 90) {
      ema += (dt - ema) * .06;
      if (++adaptTick > 40 && ema > .021 && ratioNow > ratioMin) {
        adaptTick = 0; ratioNow = Math.max(ratioMin, ratioNow * .86);
        pipeline.setRatio(ratioNow);
        dustMaterial.uniforms.uScale.value = motes.material.uniforms.uScale.value = floorMat.uniforms.uScale.value = streamMat.uniforms.uScale.value = ratioNow;
        ringMats.forEach(m => { m.uniforms.uScale.value = ratioNow; });
      }
    }
    pipeline.render(dt, s.lume);

    // Particle headlines: a 2D layer above the page that is repainted only while a heading is forming or leaving.
    if (introDone && textPts.length) {
      let changed = textDirty;
      const rdt = Math.min(.25, Math.max(0, (now - textLast) / 1000)); textLast = now; // real time, so slow devices do not stretch it
      for (const t of textPts) {
        // Time-based, not scroll-based: a heading forms over ~1.3 s once the reader actually stays in its chapter,
        // and a fast flick through a chapter shows nothing instead of a flash.
        const inside = progress > t.a + .004 && progress < t.b - .004;
        t.dwell = inside ? t.dwell + rdt : 0;
        const goal = t.dwell > .18 ? 1 : 0, prev = t.form;
        t.form = goal > prev ? Math.min(1, prev + rdt / 1.3) : Math.max(0, prev - rdt / .55);
        if (t.form !== prev) changed = true;
      }
      if (changed) {
        textDirty = false;
        tctx.setTransform(tdpr, 0, 0, tdpr, 0, 0);
        tctx.clearRect(0, 0, innerWidth, innerHeight);
        tctx.fillStyle = '#f6f1e7';
        for (const t of textPts) {
          const form = t.form;
          if (form <= .002) continue;
          let lastA = -1;
          for (let i = 0; i < t.n; i++) {
            const seed = t.aSeed[i], p = Math.min(1, Math.max(0, (form - seed * .55) / .45));
            if (p <= 0) continue;
            const e = p * p * (3 - 2 * p), tx = t.aT[i * 2], ty = t.aT[i * 2 + 1];
            let x = tx, y = ty;
            if (e < .999) {
              const ang = seed * 31.4, dist = 140 + 520 * ((seed * 91.7) % 1), dx = Math.cos(ang) * dist, dy = Math.sin(ang) * dist * .6;
              const rot = (1 - e) * (1.4 + seed * 1.6), c = Math.cos(rot), sn = Math.sin(rot);
              x = tx + (dx * c - dy * sn) * (1 - e); y = ty + (dx * sn + dy * c) * (1 - e);
            }
            const alpha = Math.min(1, (.25 + .75 * e) * Math.min(1, p / .08));
            if (alpha !== lastA) { tctx.globalAlpha = alpha; lastA = alpha; }
            tctx.fillRect(x - 1, y - 1, e < .999 ? 2.6 : 2.2, e < .999 ? 2.6 : 2.2);
          }
        }
        tctx.globalAlpha = 1;
      }
    }

    // Labels: one clean column on each side, leader lines run to the floating parts.
    const show = smooth(.88, 1, s.rise) * (1 - smooth(.5, .56, progress));
    if (show < .02) { if (labelBox.style.opacity !== '0') labelBox.style.opacity = '0'; }
    else {
      labelBox.style.opacity = show.toFixed(2);
      const pts = labels.map(({key}) => {
        anchorOf(key).getWorldPosition(tmp); tmp.project(camera);
        return {x: (tmp.x * .5 + .5) * innerWidth, y: (-tmp.y * .5 + .5) * innerHeight};
      });
      const colW = narrow ? 118 : Math.min(210, innerWidth * .17), pad = narrow ? 10 : innerWidth * .035;
      const order = pts.map((p, i) => i).sort((x, y) => pts[x].y - pts[y].y);
      const gap = narrow ? 34 : 46, lane = [];
      order.forEach((i, n) => { lane[i] = n ? Math.max(pts[i].y, lane[order[n - 1]] + gap) : pts[i].y; });
      const shift = Math.max(0, lane[order[order.length - 1]] - (innerHeight - 70));
      const farX = Math.max(...pts.map(p => p.x));
      const lx = Math.min(innerWidth - pad - colW, farX + (narrow ? 26 : 90));
      pts.forEach((p, i) => {
        const ly = lane[i] - shift, dx = lx - p.x, dy = ly - p.y, el = labels[i].el;
        el.dataset.side = 'r';
        el.style.transform = 'translate(' + p.x.toFixed(1) + 'px,' + p.y.toFixed(1) + 'px)';
        el.style.setProperty('--dx', dx.toFixed(1) + 'px'); el.style.setProperty('--dy', dy.toFixed(1) + 'px');
        el.style.setProperty('--len', Math.hypot(dx, dy).toFixed(1) + 'px');
        el.style.setProperty('--ang', Math.atan2(dy, dx).toFixed(4) + 'rad');
        el.style.setProperty('--w', colW + 'px');
      });
    }

    // Page chrome.
    if (!introDone) return;
    panels.forEach(({el, start: a0, end}) => {
      const a = smooth(a0, a0 + .022, progress), opacity = a * (1 - smooth(end - .022, end, progress));
      el.style.opacity = opacity.toFixed(3);
      el.hidden = opacity <= .01;
      el.style.visibility = el.hidden ? 'hidden' : 'visible';
      el.style.setProperty('--line-shift', reduced ? '0%' : (1 - a) * 100 + '%');
      el.style.setProperty('--line-shift-next', reduced ? '0%' : (1 - a * a) * 100 + '%');
    });
    nav.classList.toggle('solid', progress > .02);
    pct.textContent = Math.round(progress * 100);
    hint.style.opacity = 1 - smooth(0, .04, progress);
    let current = 0;
    sections.forEach(([, p], i) => { if (progress >= p - .04) current = i; });
    chapter.textContent = sections[current][0];
    dots.forEach((btn, i) => btn.classList.toggle('on', i === current));
  }
  requestAnimationFrame(frame);

  /* Anchor navigation with an eased scroll. */
  let navigation = 0;
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-go]');
    if (!button) return;
    event.preventDefault();
    const from = scrollY, to = Number(button.dataset.go) * maxScroll(), id = ++navigation, begin = performance.now();
    const advance = now => {
      if (id !== navigation) return;
      const t = reduced ? 1 : clamp((now - begin) / 1400);
      scrollTo(0, from + (to - from) * smooth(0, 1, t));
      if (t < 1) requestAnimationFrame(advance);
    };
    requestAnimationFrame(advance);
  });
  for (const type of ['wheel', 'touchstart']) addEventListener(type, () => { navigation++; }, {passive: true});
})().catch(fallback);
