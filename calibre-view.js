/* A live exploded watch that replaces the stock photograph in the "Inside the movement" block. */
import {T, Watch, scatterParts} from './watch.js';

const host = document.querySelector('.atelier-title img');
if (host) {
  const canvas = document.createElement('canvas');
  canvas.className = 'calibre-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'A watch slowly separating into its seven layers');
  host.replaceWith(canvas);
  start(canvas).catch(error => { console.warn('VALDOR calibre view unavailable.', error); canvas.remove(); });
}

async function start(canvas) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = innerWidth < 760 || matchMedia('(pointer: coarse)').matches;
  const renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, narrow ? 1.25 : 1.5));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30, 1, .1, 80);
  const rig = new T.Group(); rig.rotation.order = 'YXZ'; scene.add(rig);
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
  const state = {t: 0, ang: 0, E: 0, front: 1, brace: 1, lume: 0, dark: 0, open: 0};
  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas); resize();
  let visible = false, raf = 0, last = performance.now(), clock = 0;
  const smooth = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
  function frame(now) {
    raf = 0;
    if (!visible) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
    // 9 s loop: rest, open, hold, close.
    const c = (clock % 9) / 9;
    const open = reduced ? .8 : smooth(c / .28) * (1 - smooth((c - .62) / .28));
    rig.rotation.set((6 + 10 * open) * Math.PI / 180, (-18 - 50 * open + Math.sin(clock * .4) * 6) * Math.PI / 180, 0);
    const h = 5.2 + 2.6 * open, w = 3.0 + 4.6 * open;
    const d = Math.max(h, w / camera.aspect) / (2 * Math.tan(camera.fov * Math.PI / 360));
    camera.position.set(0, .3, d); camera.lookAt(0, 0, 0);
    state.t = clock; state.ang = clock * .9; state.E = open; state.brace = 1 - smooth(open / .6);
    watch.update(state);
    scatterParts(watch.parts, open, clock, narrow ? .62 : .75);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }).observe(canvas);
}
