import {T, Watch, scatterParts} from './watch.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const inOut = v => { v = clamp(v); return v < .5 ? 4 * v * v * v : 1 - (-2 * v + 2) ** 3 / 2; };
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Headline letters rise one after another. */
for (const root of $$('[data-split]')) {
  let i = 0;
  const walk = node => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const frag = document.createDocumentFragment();
        for (const ch of child.textContent) {
          const span = document.createElement('span');
          span.className = 'ch'; span.style.setProperty('--i', i++);
          span.textContent = ch === ' ' ? ' ' : ch;
          frag.append(span);
        }
        child.replaceWith(frag);
      } else if (child.nodeName !== 'BR') walk(child);
    }
  };
  walk(root);
}

/* Reveal blocks and count up the figures. */
const io = new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  entry.target.classList.add('in');
  io.unobserve(entry.target);
}), {threshold: .15});
$$('.reveal').forEach(el => io.observe(el));

const counter = new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  const el = entry.target, end = +el.dataset.count, start = performance.now(), dur = 1800;
  counter.unobserve(el);
  if (reduced) { el.textContent = end.toLocaleString('en-US'); return; }
  const step = now => {
    const t = clamp((now - start) / dur), e = 1 - (1 - t) ** 4;
    el.textContent = Math.round(end * e).toLocaleString('en-US');
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}), {threshold: .6});
$$('[data-count]').forEach(el => counter.observe(el));

/* Private-viewing form (demo). */
const select = $('#visit-watch');
select.innerHTML = window.ORIEL_MODELS.map(m => '<option value="' + m.id + '">' + m.n + '</option>').join('');
const toast = $('#toast');
$('#visit').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  let ok = true;
  for (const input of form.querySelectorAll('input')) {
    const valid = input.type === 'email' ? /^\S+@\S+\.\S+$/.test(input.value) : input.value.trim().length > 1;
    input.classList.toggle('bad', !valid);
    ok = ok && valid;
  }
  toast.textContent = ok ? 'Thank you. This is a concept project, so nothing was sent.' : 'Please check your name and email';
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 3400);
  if (ok) form.reset();
});

/* Scroll-driven watch: whole, apart, together again, one full turn. */
const STEPS = [
  [0, '01 — Whole', 'One watch.', 'Seven layers, held in a single case. From the front, a calm face.'],
  [.24, '02 — Apart', 'Seven layers.', 'Crystal, bezel, hands, dial, case, movement and caseback, each cut and finished on its own.'],
  [.56, '03 — Inside', 'Every part has its place.', 'The calibre sits between dial and caseback, a gear train you can see through the sapphire window.'],
  [.84, '04 — Together', 'Closed again.', 'Back in one piece and tested for twenty-one days before it is signed.']
];
try { craft(); } catch (error) { console.warn('VALDOR craft view unavailable.', error); }

async function craft() {
  const canvas = $('#craft-canvas');
  const section = $('.craft');
  const narrow = innerWidth < 760 || matchMedia('(pointer: coarse)').matches;
  const renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, narrow ? 1.25 : 1.5));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, .1, 80);
  const rig = new T.Group();
  rig.rotation.order = 'YXZ';
  scene.add(rig);
  Watch.studioEnvironment(renderer, scene);
  const key = new T.DirectionalLight(0xfff1df, 1.9); key.position.set(-3, 4, 6);
  const rim = new T.DirectionalLight(0xffd9a0, 2.2); rim.position.set(4, 1, -3);
  scene.add(key, rim, new T.HemisphereLight(0xfff8ec, 0x2a2118, .4));

  const model = window.ORIEL_MODELS.find(m => m.id === 'solstice');
  const watch = Watch.build({modelId: model.id, procedural: true, glb: null, theme: 'ivory', strap: 'leather',
    renderer, aniso: renderer.capabilities.getMaxAnisotropy()});
  await watch.ready;
  watch.setMetal(model.mc, model.pc);
  watch.setTheme('ivory');
  rig.add(watch.root);

  const copy = $('.craft-copy'), eyebrow = copy.querySelector('.eyebrow'), title = copy.querySelector('[data-title]'),
    text = copy.querySelector('[data-text]'), dots = $$('.craft-steps li');
  let stage = 0, visible = true, frame = 0, shown = 0, last = performance.now();
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible && !frame) frame = requestAnimationFrame(loop); })
    .observe(section);

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const frameState = {t: 0, ang: 0, E: 0, front: 1, brace: 1, lume: 0, dark: 0, open: 0};
  const span = (h, w) => Math.max(h, w / camera.aspect) / (2 * Math.tan(camera.fov * Math.PI / 360));

  function loop(now) {
    frame = 0;
    if (!visible) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const box = section.getBoundingClientRect();
    const target = clamp(-box.top / Math.max(1, box.height - innerHeight));
    shown += (target - shown) * (reduced ? 1 : 1 - Math.exp(-6 * dt));
    const p = shown;
    // 0-.2 whole, .2-.5 opening, .5-.8 apart, .8-1 closing with a full turn.
    const open = p < .5 ? inOut((p - .2) / .3) : 1 - inOut((p - .8) / .2);
    const spin = inOut((p - .8) / .2);
    const time = now / 1000;
    // Opening: the case tips back so its face looks up and the layers rise into one clean tower; closing: a full turn.
    rig.rotation.order = 'YXZ';
    rig.rotation.set((5 - 66 * open) * Math.PI / 180, ((-22 + p * 30) * (1 - open) - 4 * open - 360 * spin) * Math.PI / 180, 0);
    const base = span(5.6 + 3.6 * open, 3.3 + 8 * open);
    camera.position.set(narrow ? 0 : 1.1 * (1 - open) - .9 * open, narrow ? .9 * (1 - open) : .1, base);
    camera.lookAt(narrow ? 0 : 1.1 * (1 - open) - .9 * open, narrow ? .9 * (1 - open) - .1 : -.1, 0);
    frameState.t = time; frameState.ang = time * .9; frameState.E = open;
    frameState.brace = 1 - smooth(0, .6, open);
    watch.update(frameState);
    scatterParts(watch.parts, reduced ? 0 : open, time, narrow ? .62 : Math.min(1, .5 + camera.aspect * .28));
    renderer.render(scene, camera);

    let s = 0; STEPS.forEach(([at], i) => { if (p >= at) s = i; });
    if (s !== stage) {
      stage = s;
      copy.classList.add('swap');
      setTimeout(() => {
        eyebrow.textContent = STEPS[s][1]; title.textContent = STEPS[s][2]; text.textContent = STEPS[s][3];
        copy.classList.remove('swap');
      }, 260);
      dots.forEach((d, i) => d.classList.toggle('on', i === s));
    }
    frame = requestAnimationFrame(loop);
  }
  frame = requestAnimationFrame(loop);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && visible && !frame) { last = performance.now(); frame = requestAnimationFrame(loop); } });
}
