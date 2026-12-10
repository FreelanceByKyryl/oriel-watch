/* A black glossy floor.
   The scene is drawn once more from a camera mirrored in the floor plane; that picture is laid on the floor,
   softer and dimmer the further it runs from the contact line. Light on black, so it is blended additively.
   Phones get a smaller picture that is refreshed every other frame. */

const VERTEX = `
  varying vec3 vW;
  void main(){
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;

const FRAGMENT = `
  uniform sampler2D tMirror;
  uniform mat4 uTex;
  uniform vec2 uTexel, uContactSt;
  uniform vec3 uContact;
  uniform float uA, uReach, uBlur, uBlurK, uGain, uPool;
  varying vec3 vW;
  void main(){
    vec4 q = uTex * vec4(vW, 1.0);
    if (q.w <= 0.0) discard;
    vec2 st = q.xy / q.w;
    float h = abs(st.y - uContactSt.y);
    float fade = 1.0 - smoothstep(0.0, uReach, h);
    fade = pow(fade, 1.6);
    float edge = smoothstep(0.0, .04, st.x) * smoothstep(1.0, .96, st.x) * smoothstep(0.0, .04, st.y) * smoothstep(1.0, .96, st.y);
    float radius = uBlur + h * uBlurK;
    float turn = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    vec3 acc = vec3(0.0);
    for (int i = 0; i < TAPS; i++) {
      float a = float(i) * 2.3999632 + turn;
      float r = sqrt((float(i) + .5) / float(TAPS));
      acc += texture2D(tMirror, st + vec2(cos(a), sin(a)) * r * radius * uTexel).rgb;
    }
    vec3 col = acc / float(TAPS) * fade * edge * uGain;
    vec2 d = (vW.xz - uContact.xz) / vec2(2.6, 1.8);
    col += vec3(.80, .87, 1.0) * exp(-dot(d, d)) * uPool;
    gl_FragColor = vec4(col * uA, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.a = max(max(gl_FragColor.r, gl_FragColor.g), gl_FragColor.b);
  }`;

export function createFloorMirror(T, renderer, scene, camera, {mobile = false, hide = []} = {}) {
  const supported = renderer.capabilities.isWebGL2 && (renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'));
  let scale = mobile ? .34 : .5, off = !supported, tick = 0;
  const rt = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType, depthBuffer: true});
  const virtual = new T.PerspectiveCamera();
  const texMat = new T.Matrix4();
  const uniforms = {
    tMirror: {value: rt.texture}, uTex: {value: texMat}, uTexel: {value: new T.Vector2(1 / 4, 1 / 4)},
    uContactSt: {value: new T.Vector2()}, uContact: {value: new T.Vector3()},
    uA: {value: 0}, uReach: {value: mobile ? .2 : .34}, uBlur: {value: mobile ? 2.8 : 1.1}, uBlurK: {value: mobile ? 26 : 40},
    uGain: {value: mobile ? .55 : .62}, uPool: {value: .02}
  };
  const material = new T.ShaderMaterial({
    defines: {TAPS: mobile ? 6 : 12}, uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation,
    blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneFactor
  });
  const mesh = new T.Mesh(new T.PlaneGeometry(90, 90), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.frustumCulled = false;
  mesh.visible = false;
  scene.add(mesh);

  const n = new T.Vector3(0, 1, 0), p = new T.Vector3(), eye = new T.Vector3(), pos = new T.Vector3();
  const look = new T.Vector3(), aim = new T.Vector3(), rot = new T.Matrix4(), c4 = new T.Vector4(), size = new T.Vector2();
  const was = [];

  // floorY: world height of the floor; contactX: where the watch stands; amount: 0..1 visibility.
  function update(floorY, contactX, amount) {
    uniforms.uA.value = amount;
    mesh.visible = !off && amount > .012;
    if (!mesh.visible) return;
    mesh.position.y = floorY;
    uniforms.uContact.value.set(contactX, floorY, 0);
    if (tick++ & 1) return;

    p.set(0, floorY, 0);
    camera.updateMatrixWorld();
    eye.setFromMatrixPosition(camera.matrixWorld);
    if (pos.subVectors(p, eye).dot(n) > 0) { mesh.visible = false; return; } // the camera is under the floor
    pos.reflect(n).negate().add(p);
    rot.extractRotation(camera.matrixWorld);
    look.set(0, 0, -1).applyMatrix4(rot).add(eye);
    aim.subVectors(p, look).reflect(n).negate().add(p);
    virtual.position.copy(pos);
    virtual.up.set(0, 1, 0).applyMatrix4(rot).reflect(n);
    virtual.lookAt(aim);
    virtual.near = camera.near; virtual.far = camera.far; virtual.fov = camera.fov; virtual.aspect = camera.aspect;
    virtual.updateMatrixWorld();
    virtual.projectionMatrix.copy(camera.projectionMatrix);
    virtual.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    texMat.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)
      .multiply(virtual.projectionMatrix).multiply(virtual.matrixWorldInverse);
    c4.set(contactX, floorY, 0, 1).applyMatrix4(texMat);
    uniforms.uContactSt.value.set(c4.x / c4.w, c4.y / c4.w);

    renderer.getDrawingBufferSize(size);
    const w = Math.max(8, Math.round(size.x * scale)), h = Math.max(8, Math.round(size.y * scale));
    if (w !== rt.width || h !== rt.height) { rt.setSize(w, h); uniforms.uTexel.value.set(1 / w, 1 / h); }

    // Only the watch itself is mirrored: dust, mist and the scan line are not.
    was.length = 0;
    for (const object of hide) { was.push(object.visible); object.visible = false; }
    mesh.visible = false;
    const previous = renderer.getRenderTarget();
    renderer.setRenderTarget(rt);
    renderer.render(scene, virtual);
    renderer.setRenderTarget(previous);
    hide.forEach((object, i) => { object.visible = was[i]; });
    mesh.visible = true;
  }

  return {
    update,
    // Slow machines get a smaller picture; phones that are still slow lose the floor.
    lighten() { if (mobile) off = true; else scale = .36; },
    get active() { return mesh.visible; },
    dispose() { scene.remove(mesh); mesh.geometry.dispose(); material.dispose(); rt.dispose(); }
  };
}
