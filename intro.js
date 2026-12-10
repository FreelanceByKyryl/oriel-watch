/* Opening film: a cloud of gold dust gathers into a watch, the watch comes apart part by part,
   closes again and turns once. The particles are sampled from the real 3D watch surfaces. */
import {T, Watch, scatterParts} from './watch.js';

const overlay = document.getElementById('intro');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const unlock = () => {
  document.documentElement.classList.remove('intro-lock');
  document.body.classList.add('intro-done');
};
if (!overlay || reduced) {
  unlock();
  overlay?.remove();
} else {
  run().catch(error => {
    console.warn('ORIEL intro skipped.', error);
    unlock();
    overlay.remove();
  });
}

const PARTS = ['crystal', 'bezel', 'hands', 'dial', 'case', 'movement', 'caseback'];
const WEIGHT = {crystal: .35, bezel: 1.6, hands: 4, dial: 1.1, case: 1.3, movement: 1.4, caseback: .8};
const NAMES = {
  crystal: ['Sapphire crystal', 'Domed, anti-reflective'], bezel: ['Bezel', 'Polished rim'],
  hands: ['Hands', 'Faceted, luminous'], dial: ['Dial', 'Sunburst finish'],
  case: ['Case', 'Machined from one block'], movement: ['Calibre 01', '312 components'],
  caseback: ['Caseback', 'Sapphire window']
};
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const inOut = v => { v = clamp(v); return v < .5 ? 4 * v * v * v : 1 - (-2 * v + 2) ** 3 / 2; };
const outCubic = v => 1 - (1 - clamp(v)) ** 3;

/* Pick random points on the visible surfaces of the watch, weighted by area, in the space of each part. */
function sampleWatch(watch, count) {
  watch.root.updateMatrixWorld(true);
  const partOf = new Map();
  PARTS.forEach((key, i) => watch.parts[key]?.traverse(node => partOf.set(node, i)));
  const meshes = [];
  watch.root.traverse(node => {
    if (!node.isMesh || node.isInstancedMesh || !partOf.has(node)) return;
    for (let n = node; n; n = n.parent) if (!n.visible) return;
    const mat = Array.isArray(node.material) ? node.material[0] : node.material;
    if (mat?.transparent && mat.opacity < .2 && partOf.get(node) !== 0) return;
    meshes.push(node);
  });
  const tris = [];           // [meshIndex, a, b, c]
  const cdf = [];
  let total = 0;
  const va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3();
  meshes.forEach((mesh, mi) => {
    const pos = mesh.geometry.attributes.position, index = mesh.geometry.index;
    const n = index ? index.count : pos.count;
    const weight = WEIGHT[PARTS[partOf.get(mesh)]];
    for (let i = 0; i < n; i += 3) {
      const a = index ? index.getX(i) : i, b = index ? index.getX(i + 1) : i + 1, c = index ? index.getX(i + 2) : i + 2;
      va.fromBufferAttribute(pos, a).applyMatrix4(mesh.matrixWorld);
      vb.fromBufferAttribute(pos, b).applyMatrix4(mesh.matrixWorld);
      vc.fromBufferAttribute(pos, c).applyMatrix4(mesh.matrixWorld);
      const area = vb.clone().sub(va).cross(vc.clone().sub(va)).length() * .5 * weight;
      if (!(area > 0)) continue;
      total += area;
      tris.push(mi, a, b, c);
      cdf.push(total);
    }
  });
  const local = new Float32Array(count * 3), part = new Float32Array(count), color = new Float32Array(count * 3), strap = new Float32Array(count);
  const strapRoots = [watch.parts.steel, watch.parts.leather].filter(Boolean);
  const isStrap = mesh => strapRoots.some(root => { for (let n = mesh; n; n = n.parent) if (n === root) return true; return false; });
  const strapFlags = meshes.map(isStrap);
  const tint = new T.Color(), gold = new T.Color('#e9c77c');
  const colors = meshes.map(mesh => {
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const c = new T.Color(1, 1, 1);
    if (mat?.map && PARTS[partOf.get(mesh)] === 'dial') c.set('#efe3c2');
    else if (mat?.color) c.copy(mat.color);
    c.convertLinearToSRGB();
    return c.lerp(gold, .55);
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
    p.copy(va).addScaledVector(vb, u).addScaledVector(vc, v).applyMatrix4(mesh.matrixWorld);
    local.set([p.x, p.y, p.z], i * 3);
    part[i] = partOf.get(mesh);
    strap[i] = strapFlags[mi] ? 1 : 0;
    tint.copy(colors[mi]);
    color.set([tint.r, tint.g, tint.b], i * 3);
  }
  return {local, part, color, strap};
}

async function run() {
  const canvas = overlay.querySelector('canvas');
  const percent = overlay.querySelector('[data-pct]');
  const caption = overlay.querySelector('[data-cap]');
  const barFill = overlay.querySelector('.intro-bar i');
  const labelBox = overlay.querySelector('.intro-labels');
  const narrow = innerWidth < 760 || matchMedia('(pointer: coarse)').matches;
  const COUNT = narrow ? 110000 : 380000;

  const renderer = new T.WebGLRenderer({canvas, antialias: !narrow, alpha: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, narrow ? 1.5 : 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.setClearColor(0x000000, 0);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, .1, 80);
  const rig = new T.Group();
  rig.rotation.order = 'YXZ';
  scene.add(rig);
  Watch.studioEnvironment(renderer, scene);
  const key = new T.DirectionalLight(0xfff1df, 1.9); key.position.set(-3, 4, 6);
  const rim = new T.DirectionalLight(0xffd9a0, 2.2); rim.position.set(4, 1, -3);
  const fill = new T.HemisphereLight(0xfff8ec, 0x2a2118, .4);
  scene.add(key, rim, fill);

  const model = window.ORIEL_MODELS.find(m => m.id === 'solstice');
  const watch = Watch.build({modelId: 'solstice', procedural: true, glb: null, theme: 'ivory', strap: 'leather',
    renderer, aniso: renderer.capabilities.getMaxAnisotropy()});
  await watch.ready;
  watch.setMetal(model.mc, model.pc);
  watch.setTheme('ivory');
  watch.setStrap('leather');
  rig.add(watch.root);
  const frame = {t: 0, ang: 0, E: 0, front: 1, brace: 1, lume: 0, dark: 0, open: 0};
  watch.update(frame);
  scatterParts(watch.parts, 0, 0);
  watch.root.updateMatrixWorld(true);

  // Particles: scattered start, target on the watch, part id and colour.
  const sample = sampleWatch(watch, COUNT);
  const start = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const r = 5 + Math.pow(Math.random(), .6) * 14, a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1);
    start.set([r * Math.sin(b) * Math.cos(a), r * Math.cos(b) * .75, r * Math.sin(b) * Math.sin(a) - 2], i * 3);
    seed[i] = Math.random();
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(COUNT * 3), 3));
  geometry.setAttribute('aLocal', new T.BufferAttribute(sample.local, 3));
  geometry.setAttribute('aStart', new T.BufferAttribute(start, 3));
  geometry.setAttribute('aColor', new T.BufferAttribute(sample.color, 3));
  geometry.setAttribute('aPart', new T.BufferAttribute(sample.part, 1));
  geometry.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
  geometry.setAttribute('aStrap', new T.BufferAttribute(sample.strap, 1));
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 40);
  const partMatrices = PARTS.map(() => new T.Matrix4());
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: {
      uPart: {value: partMatrices}, uForm: {value: 0}, uTime: {value: 0}, uAlpha: {value: 1},
      uAura: {value: 0}, uStrap: {value: 0}, uSize: {value: narrow ? 1.7 : 1.2}, uScale: {value: renderer.getPixelRatio()}
    },
    vertexShader: `
      attribute vec3 aLocal, aStart, aColor; attribute float aPart, aSeed, aStrap;
      uniform mat4 uPart[7];
      uniform float uForm, uTime, uAlpha, uAura, uSize, uScale, uStrap;
      varying vec3 vC; varying float vA;
      mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
      void main(){
        int id = int(aPart + .5);
        vec3 target = (uPart[id] * vec4(aLocal, 1.0)).xyz;
        float p = clamp((uForm - aSeed * .5) / .5, 0.0, 1.0);
        float e = 1.0 - pow(1.0 - p, 3.0);
        vec3 s = aStart;
        s.xz = rot((1.0 - e) * (2.4 + aSeed * 2.2)) * s.xz;
        vec3 pos = mix(s, target, e);
        float shimmer = .004 + uAura * .02;
        pos += vec3(sin(uTime*1.7 + aSeed*50.), cos(uTime*1.3 + aSeed*43.), sin(uTime*1.1 + aSeed*31.)) * shimmer * e;
        pos += normalize(aLocal + vec3(.001)) * uAura * (.05 + aSeed * .32) * (.5 + .5 * sin(uTime * 1.6 + aSeed * 20.));
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float spark = pow(.5 + .5 * sin(uTime * 2.4 + aSeed * 90.0), 8.0);
        gl_PointSize = uSize * uScale * (10.0 / -mv.z) * (.8 + aSeed * .9 + spark * 1.6);
        vC = aColor * (.75 + spark * 1.5);
        vA = uAlpha * (.3 + .7 * e) * (1.0 - aStrap * uStrap);
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vA;
      void main(){
        float d = length(gl_PointCoord - .5);
        float a = smoothstep(.5, .05, d);
        gl_FragColor = vec4(vC * a * vA * .6, a * vA);
      }`
  });
  const dust = new T.Points(geometry, material);
  dust.frustumCulled = false;
  rig.add(dust);

  // Part labels shown while the watch is apart.
  const labels = PARTS.map(key => {
    const el = document.createElement('div');
    el.className = 'il';
    el.innerHTML = '<div class="t"><i></i><b>' + NAMES[key][0] + '</b><small>' + NAMES[key][1] + '</small></div>';
    el.style.setProperty('--dy', [-30, 26, -12, 30, 4, -34, 24][PARTS.indexOf(key)] + 'px');
    labelBox.append(el);
    return {key, el};
  });
  const anchorOf = key => watch.anchors[key === 'caseback' ? 'back' : key] || watch.parts[key];

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener('resize', resize);

  const CAPTIONS = [[0, 'Gathering'], [2250, 'Assembly'], [3000, 'Anatomy'], [5300, 'Calibre 01'], [7000, 'Maison ORIEL']];
  const T_FORM = 2300, T_OPEN0 = 3050, T_OPEN1 = 4950, T_CLOSE0 = 5650, T_CLOSE1 = 7250, T_END = 8100;
  let leaving = false, shown = false, lifted = false, capIndex = -1, slow = 0, frames = 0;
  const skip = () => { leaving = true; };
  overlay.addEventListener('pointerdown', skip);
  addEventListener('keydown', skip, {once: true});
  overlay.classList.add('on');
  watch.root.visible = false;
  const cam = new T.Vector3(), tmp = new T.Vector3();
  const span = (h, w) => Math.max(h, w / camera.aspect) / (2 * Math.tan(camera.fov * Math.PI / 360));

  const finish = () => {
    removeEventListener('resize', resize);
    geometry.dispose(); material.dispose(); renderer.dispose();
    overlay.remove();
  };

  await new Promise(resolve => {
    const t0 = performance.now();
    let last = t0;
    const tick = now => {
      let t = now - t0;
      if (leaving && t < T_CLOSE1) t = Math.max(t, T_CLOSE1);
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      frames++;
      if (frames > 20 && frames < 60) {
        slow += dt > .034 ? 1 : 0;
        if (frames === 59 && slow > 24) geometry.setDrawRange(0, Math.floor(COUNT * .45));
      }

      const form = clamp(t / T_FORM);
      const open = t < T_OPEN0 ? 0 : t < T_CLOSE0 ? inOut((t - T_OPEN0) / (T_OPEN1 - T_OPEN0)) :
        1 - inOut((t - T_CLOSE0) / (T_CLOSE1 - T_CLOSE0));
      const spinT = inOut((t - T_CLOSE0) / (T_CLOSE1 - T_CLOSE0 + 300));
      const revealed = t >= T_FORM + 120;
      if (revealed && !shown) {
        shown = true;
        watch.root.visible = true;
        overlay.classList.add('flash');
        setTimeout(() => overlay.classList.remove('flash'), 420);
      }

      // Watch pose: gentle turn while forming, three-quarter view when apart, one full turn on closing.
      const turn = t < T_OPEN0 ? -26 + 34 * outCubic(t / T_FORM) : -8;
      const yaw = turn - 56 * open - 360 * spinT;
      rig.rotation.set((4 + 8 * open) * Math.PI / 180, yaw * Math.PI / 180, 0);
      const h = 5.6 + 3.6 * open, w = 3.3 + 8 * open;
      const base = span(h, w);
      const dolly = 1 + .55 * (1 - outCubic(t / T_FORM));
      camera.position.set(0, .15 * open, base * dolly * (narrow ? 1.04 : 1));
      camera.lookAt(0, -.1 * open, 0);

      frame.t = t / 1000;
      frame.ang = t / 1000 * .9;
      frame.E = open;
      frame.brace = 1 - smooth(0, .6, open);
      watch.update(frame);
      scatterParts(watch.parts, open, t / 1000, narrow ? .62 : Math.min(1, .5 + camera.aspect * .28));
      watch.root.updateMatrixWorld(true);
      PARTS.forEach((key, i) => { watch.parts[key].updateMatrix(); partMatrices[i].copy(watch.parts[key].matrix); });

      material.uniforms.uForm.value = form;
      material.uniforms.uTime.value = t / 1000;
      material.uniforms.uStrap.value = smooth(0, .5, open);
      material.uniforms.uAura.value = open * .9 + (1 - smooth(T_FORM, T_FORM + 700, t)) * 0;
      material.uniforms.uAlpha.value = revealed ? .3 + .3 * open : 1;
      renderer.render(scene, camera);

      // Labels follow their parts.
      const show = smooth(.78, 1, open) * (t < T_CLOSE0 + 200 ? 1 : 0);
      labels.forEach(({key, el}, i) => {
        if (show < .02) { if (el.style.opacity !== '0') el.style.opacity = '0'; return; }
        anchorOf(key).getWorldPosition(tmp);
        tmp.project(camera);
        const x = (tmp.x * .5 + .5) * innerWidth, y = (-tmp.y * .5 + .5) * innerHeight;
        const side = x < 170 ? 1 : x > innerWidth - 170 ? -1 : x < innerWidth / 2 ? -1 : 1;
        el.style.opacity = show.toFixed(2);
        el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
        el.dataset.side = side < 0 ? 'l' : 'r';
        el.style.setProperty('--d', (i * 60) + 'ms');
      });

      // Counter, bar, captions.
      const pctValue = Math.round(clamp(t / T_END) * 100);
      percent.textContent = String(pctValue).padStart(2, '0');
      barFill.style.transform = 'scaleX(' + clamp(t / T_END).toFixed(3) + ')';
      let c = 0; CAPTIONS.forEach(([at], i) => { if (t >= at) c = i; });
      if (c !== capIndex) {
        capIndex = c;
        caption.classList.remove('in');
        void caption.offsetWidth;
        caption.textContent = CAPTIONS[c][1];
        caption.classList.add('in');
      }

      if (t >= T_END && !lifted) {
        lifted = true;
        overlay.classList.add('lift');
        unlock();
        setTimeout(finish, 1200);
      }
      if (t >= T_END + 300) return resolve();
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}
