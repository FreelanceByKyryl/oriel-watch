/* Inspect the live assembly. Camera layers isolate one part while its gears and hands keep moving. */
const descriptions = {
  crystal: ['Sapphire crystal', 'The domed crystal protects the dial. Turn it edge-on to see the rise of its profile.'],
  bezel: ['Bezel', 'The outer ring seats the crystal and finishes the edge of the case.'],
  hands: ['Hands', 'Three hands turn around one axis at different heights so they can pass each other.'],
  dial: ['Dial', 'The dial sits just below the hands. Its surface carries the minute track and hour markers.'],
  case: ['Case', 'The middle case holds the movement. The crown connects to the winding stem, and the lugs hold the strap.'],
  movement: ['Calibre ORI-01', 'The gear train transmits power to the escapement. Look for the oscillating balance and its hairspring.'],
  caseback: ['Exhibition caseback', 'A rear window lets you see the rotor and bridges while the caseback encloses the movement.']
};

export function createInspector({T, canvas, camera, rig, watch, markHover = () => {}, onSelect = () => {}}) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const parts = new Map(Object.keys(descriptions).map(key => [key, watch.parts[key]]).filter(([, part]) => part));
  const meshOwners = new Map();
  const targets = [];
  for (const [key, part] of parts) {
    part.traverse(object => {
      if (!object.isMesh) return;
      meshOwners.set(object, key);
      targets.push(object);
    });
  }
  const ray = new T.Raycaster(), pointer = new T.Vector2();
  const hits = [];
  const bounds = new T.Box3(), meshBounds = new T.Box3(), relativeMatrix = new T.Matrix4();
  const localCenter = new T.Vector3(), center = new T.Vector3(), aim = new T.Vector3();
  const eye = new T.Vector3(), destination = new T.Vector3(), direction = new T.Vector3();
  const inspectLayer = 2;
  const modifiedMasks = new Map();
  const listener = new AbortController();
  const options = {signal: listener.signal};
  let enabled = false, active = null, hovered = null, returnFocus = null;
  let yaw = 0, pitch = 0, radius = 1, cameraMask, pendingHover = 0, hoverEvent;
  let pointerId = null, lastX = 0, lastY = 0, downX = 0, downY = 0;
  let entryScroll = 0, magnification = 1;

  const panel = document.createElement('aside');
  panel.className = 'part-inspector';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-labelledby', 'part-inspector-title');
  panel.innerHTML = `<div class="part-inspector-heading"><h2 id="part-inspector-title"></h2>
    <button type="button" class="part-inspector-close">Back to anatomy</button></div>
    <p class="part-description"></p>
    <div class="part-inspector-tools"><span>Drag to rotate</span>
      <button type="button" data-turn="-1" aria-label="Rotate part left">←</button>
      <button type="button" data-turn="1" aria-label="Rotate part right">→</button>
      <button type="button" data-zoom=".8" aria-label="Zoom out">−</button>
      <button type="button" data-zoom="1.25" aria-label="Zoom in">+</button>
    </div>`;
  document.body.append(panel);
  const closeButton = panel.querySelector('.part-inspector-close');
  const title = panel.querySelector('h2'), description = panel.querySelector('.part-description');
  const hint = document.createElement('div');
  hint.className = 'part-hover-hint';
  hint.setAttribute('aria-hidden', 'true');
  hint.hidden = true;
  document.body.append(hint);

  function setHover(key, event) {
    if (key !== hovered) {
      hovered = key;
      markHover(key);
      canvas.classList.toggle('part-under-pointer', Boolean(key));
    }
    hint.hidden = !key || !event || event.pointerType === 'touch';
    if (hint.hidden) return;
    hint.textContent = descriptions[key][0];
    hint.style.left = Math.min(innerWidth - 146, event.clientX + 16) + 'px';
    hint.style.top = Math.max(8, event.clientY - 36) + 'px';
  }

  function isVisible(object) {
    for (let parent = object; parent; parent = parent.parent) {
      if (!parent.visible) return false;
    }
    return true;
  }

  function hitAt(event) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    pointer.set((event.clientX - rect.left) / rect.width * 2 - 1,
      -(event.clientY - rect.top) / rect.height * 2 + 1);
    camera.updateMatrixWorld();
    rig.updateWorldMatrix(true, true);
    ray.setFromCamera(pointer, camera);
    hits.length = 0;
    ray.intersectObjects(targets, false, hits);
    const hit = hits.find(({object}) => isVisible(object));
    return hit ? meshOwners.get(hit.object) : null;
  }

  function enableLayer(object) {
    if (!modifiedMasks.has(object)) modifiedMasks.set(object, object.layers.mask);
    object.layers.enable(inspectLayer);
  }

  function enter(key, trigger) {
    const part = parts.get(key);
    if (!enabled || !part || active) return;
    setHover(null);
    returnFocus = trigger instanceof HTMLElement ? trigger : document.activeElement;
    rig.updateWorldMatrix(true, true);
    // Bounds in part space exclude hidden strap variants. Rotation stays centred on this
    // same pivot if the assembly continues to float while the inspector is open.
    const inverse = new T.Matrix4().copy(part.matrixWorld).invert();
    bounds.makeEmpty();
    part.traverseVisible(object => {
      if (!object.isMesh) return;
      const geometry = object.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      relativeMatrix.multiplyMatrices(inverse, object.matrixWorld);
      meshBounds.copy(geometry.boundingBox).applyMatrix4(relativeMatrix);
      bounds.union(meshBounds);
    });
    if (bounds.isEmpty()) return;
    bounds.getCenter(localCenter);
    radius = bounds.getSize(direction).length() / 2 * part.getWorldScale(destination).length() / Math.sqrt(3);
    active = key;
    magnification = 1;
    cameraMask = camera.layers.mask;
    part.traverse(enableLayer);
    let scene = rig;
    while (scene.parent) scene = scene.parent;
    scene.traverse(object => { if (object.isLight) enableLayer(object); });
    camera.layers.set(inspectLayer);
    center.copy(localCenter);
    part.localToWorld(center);
    eye.copy(camera.position);
    camera.getWorldDirection(direction);
    aim.copy(eye).addScaledVector(direction, Math.max(.1, eye.distanceTo(center)));
    // Start from a shallow three-quarter angle even for a layer revealed edge-on.
    part.getWorldQuaternion(orientation);
    direction.set(.28,.12,1).applyQuaternion(orientation).normalize();
    yaw = Math.atan2(direction.x, direction.z);
    pitch = Math.asin(direction.y);
    entryScroll = scrollY;
    title.textContent = descriptions[key][0];
    description.textContent = descriptions[key][1];
    panel.hidden = false;
    document.body.classList.add('part-inspecting');
    closeButton.focus({preventScroll:true});
    onSelect(key);
  }

  const orientation = new T.Quaternion();

  function close() {
    if (!active) return;
    active = null;
    camera.layers.mask = cameraMask;
    for (const [object, mask] of modifiedMasks) object.layers.mask = mask;
    modifiedMasks.clear();
    if (pointerId !== null && canvas.hasPointerCapture(pointerId)) canvas.releasePointerCapture(pointerId);
    pointerId = null;
    panel.hidden = true;
    document.body.classList.remove('part-inspecting');
    onSelect(null);
    if (returnFocus?.isConnected && returnFocus !== document.body) returnFocus.focus({preventScroll:true});
    returnFocus = null;
  }

  function update(available, dt = 1/60) {
    enabled = available;
    if (active && (!enabled || Math.abs(scrollY - entryScroll) > 8)) close();
    canvas.classList.toggle('part-pickable', Boolean(enabled));
    if (!enabled && hovered) setHover(null);
    if (!active) return;
    const part = parts.get(active);
    part.updateWorldMatrix(true, false);
    center.copy(localCenter).applyMatrix4(part.matrixWorld);
    const halfFov = T.MathUtils.degToRad(camera.getEffectiveFOV()) / 2;
    const limitingFov = Math.min(halfFov, Math.atan(Math.tan(halfFov) * camera.aspect));
    const distance = radius * 1.15 / (magnification * Math.sin(limitingFov));
    const cosPitch = Math.cos(pitch);
    direction.set(Math.sin(yaw) * cosPitch, Math.sin(pitch), Math.cos(yaw) * cosPitch);
    destination.copy(center).addScaledVector(direction, distance);
    const blend = reducedMotion ? 1 : 1 - Math.exp(-9 * dt);
    eye.lerp(destination, blend);
    aim.lerp(center, blend);
    camera.position.copy(eye);
    camera.lookAt(aim);
    camera.updateMatrixWorld();
  }

  function rotate(dx, dy) {
    yaw -= dx * .009;
    pitch = T.MathUtils.clamp(pitch + dy * .008, -1.47, 1.47);
  }
  panel.addEventListener('click', event => {
    if (event.target === closeButton) close();
    const zoom=event.target.closest('[data-zoom]');
    if(active && zoom)magnification=T.MathUtils.clamp(magnification*Number(zoom.dataset.zoom),.65,2.4);
    const turn = event.target.closest('[data-turn]');
    if (active && turn) yaw += Number(turn.dataset.turn) * Math.PI / 6;
  }, options);
  window.addEventListener('keydown', event => {
    if (!active) return;
    if (event.key === 'Escape') close();
    else if (event.key === 'ArrowLeft') yaw -= Math.PI / 12;
    else if (event.key === 'ArrowRight') yaw += Math.PI / 12;
    else if (event.key === 'ArrowUp') rotate(0, -20);
    else if (event.key === 'ArrowDown') rotate(0, 20);
    else return;
    event.preventDefault();
  }, options);
  canvas.addEventListener('pointerdown', event => {
    if ((!enabled && !active) || event.button !== 0 || pointerId !== null) return;
    pointerId = event.pointerId;
    downX = lastX = event.clientX;
    downY = lastY = event.clientY;
    if (active) canvas.setPointerCapture(pointerId);
  }, options);
  canvas.addEventListener('pointermove', event => {
    if (active && pointerId === event.pointerId) {
      rotate(event.clientX - lastX, event.clientY - lastY);
      lastX = event.clientX;
      lastY = event.clientY;
      return;
    }
    if (!enabled || active || event.pointerType === 'touch') return;
    hoverEvent = event;
    if (!pendingHover) pendingHover = requestAnimationFrame(() => {
      pendingHover = 0;
      if (enabled && !active && hoverEvent) setHover(hitAt(hoverEvent), hoverEvent);
    });
  }, options);
  canvas.addEventListener('pointerleave', () => {
    hoverEvent = null;
    setHover(null);
    if (!active) pointerId = null;
  }, options);
  canvas.addEventListener('pointercancel', () => { pointerId = null; }, options);
  canvas.addEventListener('pointerup', event => {
    if (pointerId !== event.pointerId) return;
    pointerId = null;
    if (active || !enabled || Math.hypot(event.clientX-downX, event.clientY-downY)>7) return;
    const key = hitAt(event);
    if (key) enter(key);
  }, options);
  window.addEventListener('wheel', () => { if (active) close(); }, {...options, passive:true});

  return {
    update, enter, close,
    get active(){return active;},
    dispose(){
      close();
      listener.abort();
      cancelAnimationFrame(pendingHover);
      panel.remove();
      hint.remove();
      canvas.classList.remove('part-pickable','part-under-pointer');
    }
  };
}
