import {T, Watch} from './watch.js';

// Width and height are the required framing spans in model units.
const views = {
  front: {yaw:0, pitch:0, width:3, height:5, depth:0, E:0, lume:0, brace:1, open:0},
  side: {yaw:-90, pitch:0, width:3.9, height:5.1, depth:-1.15, E:0, lume:0, brace:1, open:0},
  back: {yaw:-180, pitch:0, width:3.4, height:6.45, depth:-.72, E:0, lume:0, brace:1, open:1},
  parts: {yaw:-66, pitch:10, width:7.9, height:3.75, depth:.6, E:1, lume:0, brace:0, open:0},
  lume: {yaw:0, pitch:0, width:3, height:4.9, depth:0, E:0, lume:1, brace:1, open:0}
};
const degrees = Math.PI/180;
const keys = Object.keys(views.front);

export function createShopScene(canvas, unavailable) {
  const contextOptions = {alpha:true, antialias:true, powerPreference:'high-performance'};
  const context = canvas.getContext('webgl2',contextOptions);
  if (!context) throw new Error('WebGL 2 is unavailable');

  const renderer = new T.WebGLRenderer({canvas,context,...contextOptions});
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.setClearColor(0,0);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(30,1,.03,80);
  const rig = new T.Group();
  rig.rotation.order = 'YXZ';
  const shadow=Watch.studioShadow();
  scene.add(rig,shadow);

  const key = new T.DirectionalLight(0xfff1df,1.8);
  key.position.set(-3,4,6);
  const rim = new T.DirectionalLight(0xd9e6f7,1.5);
  rim.position.set(4,1,-3);
  const fill = new T.HemisphereLight(0xfff8ec,0x544637,.45);
  scene.add(key,rim,fill);
  Watch.studioEnvironment(renderer,scene);
  const pipeline = Watch.createPipeline(renderer,scene,camera);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');

  const watches = new Map();
  const current = {...views.front};
  const target = {...current};
  const frameCenter = new T.Vector3();
  let activeModel, watch, selectedView, frame = 0, lastTime = 0, elapsed = 0;
  let enabled = false, visible = true;

  function load(model, progress) {
    if (!watches.has(model.id)) {
      const loaded = Watch.build({modelId:model.id,glb:model.glb,theme:null,strap:'leather',
        renderer,aniso:renderer.capabilities.getMaxAnisotropy(),onProgress:progress});
      const ready = loaded.ready.then(() => loaded).catch(error => {
        watches.delete(model.id);
        throw error;
      });
      watches.set(model.id,ready);
    }
    return watches.get(model.id);
  }

  function mount(model, next) {
    watch?.root.removeFromParent();
    watch = next;
    activeModel = model.id;
    watch.setMetal(model.mc,model.pc);
    rig.add(watch.root);
    // Give the incoming case a small settling turn on a change of model.
    Object.assign(current,views.front,{yaw:reduced.matches ? 0 : -17});
    selectedView = null;
  }

  function setView(name, reset = false) {
    if (!reset && name === selectedView) return;
    selectedView = name;
    Object.assign(target,views[name]);
    // Always turn along the shorter arc from the user's last orbit.
    target.yaw += 360 * Math.round((current.yaw-target.yaw)/360);
  }

  function orbit(dx,dy) {
    target.yaw += dx;
    target.pitch = T.MathUtils.clamp(target.pitch+dy,-85,85);
  }

  function render(now) {
    frame = 0;
    const dt = Math.max(0, Math.min(.12,(now-lastTime)*.001));
    lastTime = now;
    elapsed += dt;
    const ease = reduced.matches ? 1 : 1-Math.exp(-7*dt);
    for (const k of keys) current[k] += (target[k]-current[k])*ease;

    rig.rotation.set(current.pitch*degrees,current.yaw*degrees,0);
    frameCenter.set(0,0,current.depth).applyQuaternion(rig.quaternion);
    rig.position.copy(frameCenter).negate();
    const span = Math.max(current.height,current.width/camera.aspect);
    camera.position.z = span/(2*Math.tan(camera.fov*degrees/2));
    key.intensity = 1.8*(1-.98*current.lume);
    rim.intensity = 1.5*(1-.96*current.lume);
    fill.intensity = .45*(1-.98*current.lume);
    renderer.toneMappingExposure = .89-.49*current.lume;
    watch.update({t:elapsed,ang:elapsed*.82,E:current.E,front:1,
      dark:current.lume,lume:current.lume,brace:current.brace,open:current.open});
    shadow.material.opacity=Math.max(0,1-current.lume-current.E-current.open);
    shadow.visible=shadow.material.opacity>.01;
    shadow.position.set(0,-2.15,-1);
    pipeline.render(dt,current.lume);
    frame = requestAnimationFrame(render);
  }

  function schedule() {
    const shouldRun = enabled && visible && !document.hidden && watch;
    if (shouldRun && !frame) {
      lastTime = performance.now();
      frame = requestAnimationFrame(render);
    } else if (!shouldRun && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }

  function resize() {
    const w = Math.max(1,canvas.clientWidth), h = Math.max(1,canvas.clientHeight);
    pipeline.resize(w,h);
    camera.aspect = w/h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  new IntersectionObserver(([entry]) => {visible = entry.isIntersecting; schedule();}).observe(canvas);
  document.addEventListener('visibilitychange',schedule);
  canvas.addEventListener('webglcontextlost',() => {enabled = false; schedule(); unavailable();});

  return {
    get activeModel() {return activeModel;},
    load,mount,setView,orbit,
    applyFinish(dial,strap) {watch.setTheme(dial); watch.setStrap(strap);},
    start() {enabled = true; schedule();},
    pause() {enabled = false; schedule();}
  };
}
