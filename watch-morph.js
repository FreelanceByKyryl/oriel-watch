/* Dust morph: a watch dissolves into white dust, or the dust gathers into a watch.
   The dust is sampled from the real meshes, so the cloud has the exact shape of the model being shown. */

const SILVER = '#dfe8f5';

export function createMorph(T, renderer, scene, rig, {mobile = false} = {}) {
  const COUNT = mobile ? 45000 : 120000;
  const local = new Float32Array(COUNT * 3), color = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) seed[i] = Math.random();

  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(COUNT * 3), 3));
  const aLocal = new T.BufferAttribute(local, 3), aColor = new T.BufferAttribute(color, 3);
  geometry.setAttribute('aLocal', aLocal);
  geometry.setAttribute('aColor', aColor);
  geometry.setAttribute('aSeed', new T.BufferAttribute(seed, 1));
  geometry.boundingSphere = new T.Sphere(new T.Vector3(), 60);

  const material = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: {
      uMode: {value: 0}, uP: {value: 0}, uCut: {value: 0}, uTime: {value: 0}, uFade: {value: 1}, uDust: {value: .12},
      uSize: {value: mobile ? 1.5 : 1.1}, uScale: {value: 1}
    },
    vertexShader: `
      attribute vec3 aLocal, aColor; attribute float aSeed;
      uniform float uMode, uP, uCut, uTime, uFade, uDust, uSize, uScale;
      varying vec3 vC; varying float vA;
      vec3 swirl(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c * v.x - s * v.z, v.y, s * v.x + c * v.z); }
      void main(){
        vec3 target = aLocal;
        float wy = (modelMatrix * vec4(target, 1.0)).y;
        vec3 pos; float alpha; float heat;
        if (uMode < .5) {
          float f = clamp((uCut - wy) / 1.8, 0.0, 1.0);
          vec3 dir = normalize(vec3(target.x, target.y * .35, target.z) + vec3(.0001));
          pos = swirl(target + dir * f * (.9 + 2.4 * aSeed), f * (1.4 + aSeed * 2.6));
          pos.y += f * f * (1.0 + 2.6 * aSeed);
          alpha = smoothstep(.0, .05, f) * (1.0 - smoothstep(.5, 1.0, f));
          heat = 1.0 - f;
        } else {
          float ang = aSeed * 43.98;
          float rr = 2.8 + 5.5 * fract(aSeed * 17.31);
          vec3 start = vec3(cos(ang) * rr, (fract(aSeed * 91.7) - .5) * 7.0, sin(ang) * rr);
          float p = clamp((uP - aSeed * .5) / .5, 0.0, 1.0);
          float e = p * p * (3.0 - 2.0 * p);
          pos = target + swirl((start - target) * (1.0 - e), (1.0 - e) * (2.2 + aSeed * 2.5));
          pos += vec3(sin(uTime * 1.7 + aSeed * 50.), cos(uTime * 1.3 + aSeed * 43.), sin(uTime * 1.1 + aSeed * 31.)) * .012 * e;
          float rv = smoothstep(uCut - .1, uCut + .12, wy);
          alpha = smoothstep(.0, .12, p) * mix(1.0, uDust, rv);
          heat = 1.0 - e;
        }
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float spark = pow(.5 + .5 * sin(uTime * 2.4 + aSeed * 90.0), 8.0);
        gl_PointSize = uSize * uScale * (9.0 / -mv.z) * (.8 + aSeed * .9 + spark * 1.4);
        vC = mix(aColor, vec3(.8, .9, 1.0) * 2.0, heat * .8) * (.55 + spark);
        vA = alpha * uFade;
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vA;
      void main(){
        float d = length(gl_PointCoord - .5);
        float a = smoothstep(.5, .05, d);
        gl_FragColor = vec4(vC * a * vA * .62, a * vA);
      }`
  });
  const points = new T.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  rig.add(points);

  // A thin bright line marks the front where steel turns into dust (and back).
  const lineMaterial = () => new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    uniforms: {uA: {value: 0}},
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `varying vec2 vUv; uniform float uA;
      void main(){ float y = abs(vUv.y - .5) * 2.0; float core = pow(1.0 - y, 2.0); float x = 1.0 - abs(vUv.x - .5) * 2.0;
        float a = core * smoothstep(.0, .3, x) * uA; gl_FragColor = vec4(vec3(.8, .92, 1.0) * a * 2.0, a); }`
  });
  const scan = new T.Mesh(new T.PlaneGeometry(3.4, .05), lineMaterial());
  const glow = new T.Mesh(new T.PlaneGeometry(3.4, .05), lineMaterial());
  glow.scale.y = 8;
  scan.position.z = glow.position.z = 1.2;
  scan.visible = glow.visible = false;
  scene.add(scan, glow);

  const plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
  const center = new T.Vector3(), tmp = new T.Vector3();
  let radius = 3, active = false;

  // Sample the watch in its current pose into the dust buffers (positions are relative to the rig).
  function fill(watch) {
    rig.updateMatrixWorld(true);
    watch.root.updateMatrixWorld(true);
    const inv = new T.Matrix4().copy(rig.matrixWorld).invert();
    const meshes = [];
    watch.root.traverse(node => {
      if (!node.isMesh || node.isInstancedMesh) return;
      for (let n = node; n; n = n.parent) if (!n.visible) return;
      const mat = Array.isArray(node.material) ? node.material[0] : node.material;
      if (mat?.transparent && mat.opacity < .2) return;
      meshes.push(node);
    });
    const tris = [], cdf = [], mats = [];
    let total = 0;
    const va = new T.Vector3(), vb = new T.Vector3(), vc = new T.Vector3(), m = new T.Matrix4();
    meshes.forEach((mesh, mi) => {
      m.multiplyMatrices(inv, mesh.matrixWorld);
      mats.push(m.clone());
      const pos = mesh.geometry.attributes.position, index = mesh.geometry.index;
      const n = index ? index.count : pos.count;
      for (let i = 0; i + 2 < n; i += 3) {
        const a = index ? index.getX(i) : i, b = index ? index.getX(i + 1) : i + 1, c = index ? index.getX(i + 2) : i + 2;
        va.fromBufferAttribute(pos, a).applyMatrix4(m);
        vb.fromBufferAttribute(pos, b).applyMatrix4(m);
        vc.fromBufferAttribute(pos, c).applyMatrix4(m);
        vb.sub(va); vc.sub(va);
        const area = vb.cross(vc).length() * .5;
        if (!(area > 0)) continue;
        total += area;
        tris.push(mi, a, b, c);
        cdf.push(total);
      }
    });
    if (!cdf.length) return false;
    const silver = new T.Color(SILVER);
    const colors = meshes.map(mesh => {
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      const c = new T.Color(1, 1, 1);
      if (mat?.map && !mat?.color) c.set('#e8e8e8'); else if (mat?.color) c.copy(mat.color);
      c.convertLinearToSRGB();
      return c.lerp(silver, .72);
    });
    const min = new T.Vector3(1e9, 1e9, 1e9), max = new T.Vector3(-1e9, -1e9, -1e9), p = new T.Vector3();
    for (let i = 0; i < COUNT; i++) {
      const target = Math.random() * total;
      let lo = 0, hi = cdf.length - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (cdf[mid] < target) lo = mid + 1; else hi = mid; }
      const mi = tris[lo * 4], a = tris[lo * 4 + 1], b = tris[lo * 4 + 2], c = tris[lo * 4 + 3];
      const pos = meshes[mi].geometry.attributes.position;
      let u = Math.random(), v = Math.random();
      if (u + v > 1) { u = 1 - u; v = 1 - v; }
      va.fromBufferAttribute(pos, a); vb.fromBufferAttribute(pos, b); vc.fromBufferAttribute(pos, c);
      vb.sub(va); vc.sub(va);
      p.copy(va).addScaledVector(vb, u).addScaledVector(vc, v).applyMatrix4(mats[mi]);
      local[i * 3] = p.x; local[i * 3 + 1] = p.y; local[i * 3 + 2] = p.z;
      const col = colors[mi];
      color[i * 3] = col.r; color[i * 3 + 1] = col.g; color[i * 3 + 2] = col.b;
      min.min(p); max.max(p);
    }
    aLocal.needsUpdate = true; aColor.needsUpdate = true;
    center.addVectors(min, max).multiplyScalar(.5);
    radius = Math.max(1, min.distanceTo(max) * .5);
    return true;
  }

  // World-space height range the sweep has to cover, following the rig as it moves.
  function range() {
    rig.updateMatrixWorld();
    const cy = tmp.copy(center).applyMatrix4(rig.matrixWorld).y;
    return [cy - radius - .15, cy + radius + .15];
  }

  /* mode 'out': dust leaves the model from the bottom up. mode 'in': dust gathers (t 0..1) and the steel is
     revealed from the top down (r 0..1). */
  function set(mode, t, r, time) {
    const [lo, hi] = range();
    let cut, line;
    if (mode === 'out') {
      cut = lo + (hi + 1.8 - lo) * t;
      line = Math.min(cut, hi);
      material.uniforms.uMode.value = 0;
      scan.material.uniforms.uA.value = glow.material.uniforms.uA.value = Math.sin(Math.min(1, t * 1.25) * Math.PI) * .9 * (cut < hi ? 1 : 0);
    } else {
      cut = hi - (hi - lo + .3) * r;
      line = cut;
      material.uniforms.uMode.value = 1;
      material.uniforms.uP.value = t;
      scan.material.uniforms.uA.value = glow.material.uniforms.uA.value = Math.sin(Math.min(1, r) * Math.PI) * .9;
    }
    material.uniforms.uCut.value = cut;
    material.uniforms.uTime.value = time;
    material.uniforms.uScale.value = renderer.getPixelRatio();
    plane.constant = -cut;
    scan.position.y = glow.position.y = line;
  }

  function begin() {
    active = true;
    points.visible = scan.visible = glow.visible = true;
    renderer.clippingPlanes = [plane];
  }
  function end() {
    active = false;
    points.visible = scan.visible = glow.visible = false;
    renderer.clippingPlanes = [];
  }

  return {fill, set, begin, end, get active() { return active; }, dispose() { end(); geometry.dispose(); material.dispose(); points.removeFromParent(); }};
}
