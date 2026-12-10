/* Soft gold dust drifting behind the page. One draw call, paused when the tab is hidden. */
import * as T from 'three';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = innerWidth < 760 || matchMedia('(pointer: coarse)').matches;
if (!reduced) start();

function start() {
  const canvas = document.createElement('canvas');
  canvas.id = 'dust-bg';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  let renderer;
  try {
    renderer = new T.WebGLRenderer({canvas, alpha: true, antialias: false, powerPreference: 'low-power'});
  } catch { canvas.remove(); return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0, 0);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(50, 1, .1, 50);
  camera.position.z = 8;

  const N = narrow ? 900 : 2600;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos.set([(Math.random() - .5) * 26, (Math.random() - .5) * 16, (Math.random() - .5) * 14], i * 3);
    seed[i] = Math.random();
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(pos, 3));
  geometry.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: {uTime: {value: 0}, uScroll: {value: 0}, uScale: {value: renderer.getPixelRatio()}, uMouse: {value: new T.Vector2()}},
    vertexShader: `
      attribute float aSeed; uniform float uTime, uScroll, uScale; uniform vec2 uMouse; varying float vA;
      void main(){
        vec3 p = position;
        p.y = mod(p.y + uTime * (.12 + aSeed * .22) + uScroll * (1.2 + aSeed * 2.0) + 8.0, 16.0) - 8.0;
        p.x += sin(uTime * .3 + aSeed * 40.0) * .5 + uMouse.x * (.4 + aSeed);
        p.y += uMouse.y * (.3 + aSeed * .6);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uScale * (1.5 + aSeed * 2.6) * (9.0 / -mv.z);
        vA = (.25 + .75 * pow(.5 + .5 * sin(uTime * 1.2 + aSeed * 60.0), 3.0)) * smoothstep(8.0, 0.0, abs(p.y));
      }`,
    fragmentShader: `
      varying float vA;
      void main(){
        float d = length(gl_PointCoord - .5);
        float a = smoothstep(.5, .0, d);
        gl_FragColor = vec4(vec3(.95, .74, .38) * a * vA * .55, a * vA * .6);
      }`
  });
  scene.add(new T.Points(geometry, material));

  const resize = () => {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener('resize', resize);
  let mx = 0, my = 0;
  addEventListener('pointermove', event => {
    mx = (event.clientX / innerWidth - .5) * 2; my = -(event.clientY / innerHeight - .5) * 2;
  }, {passive: true});

  let frame = 0, last = performance.now(), time = 0;
  const loop = now => {
    const dt = Math.min(.05, (now - last) / 1000); last = now; time += dt;
    material.uniforms.uTime.value = time;
    material.uniforms.uScroll.value = scrollY / Math.max(1, innerHeight) * .35;
    material.uniforms.uMouse.value.x += (mx - material.uniforms.uMouse.value.x) * .04;
    material.uniforms.uMouse.value.y += (my - material.uniforms.uMouse.value.y) * .04;
    renderer.render(scene, camera);
    frame = requestAnimationFrame(loop);
  };
  document.addEventListener('visibilitychange', () => {
    cancelAnimationFrame(frame);
    if (!document.hidden) { last = performance.now(); frame = requestAnimationFrame(loop); }
  });
  frame = requestAnimationFrame(loop);
}
