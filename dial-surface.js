/* The photograph supplies fine printing and machining marks; the mask identifies the lacquer. */
const surfaces = new Map();
const MODELS = new Set(['abyssal', 'aurelia', 'nocturne', 'sylva']);
const FINISHES = {blue: '#254d82', black: '#38383b', green: '#236144', champagne: '#d8b26b'};

export function loadDialSurface(T, modelId, aniso) {
  const name = MODELS.has(modelId) ? modelId : 'sylva';
  if (!surfaces.has(name)) {
    const loader = new T.TextureLoader();
    const base = new URL('./assets/materials/dials/' + name, import.meta.url).href;
    const loaded = Promise.all([loader.loadAsync(base + '.webp'), loader.loadAsync(base + '-mask.webp')])
      .then(([map, mask]) => {
        map.colorSpace = T.SRGBColorSpace;
        map.anisotropy = mask.anisotropy = Math.min(16, aniso || 8);
        return {map, mask};
      });
    surfaces.set(name, loaded);
    loaded.catch(() => surfaces.delete(name));
  }
  return surfaces.get(name);
}

export function makeDialMaterial(T, surface) {
  const material = new T.MeshPhysicalMaterial({
    map: surface.map, metalness: .12, roughness: .59, clearcoat: .16,
    clearcoatRoughness: .32, transparent: true, side: T.DoubleSide
  });
  const tint = {value: new T.Color(0xffffff)};
  const strength = {value: 0};
  material.onBeforeCompile = shader => {
    shader.uniforms.dialMask = {value: surface.mask};
    shader.uniforms.dialTint = tint;
    shader.uniforms.dialTintStrength = strength;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      uniform sampler2D dialMask;
      uniform vec3 dialTint;
      uniform float dialTintStrength;
    `).replace('#include <map_fragment>', `
      #include <map_fragment>
      float finish = texture2D(dialMask, vMapUv).r * dialTintStrength;
      float value = dot(diffuseColor.rgb, vec3(.2126,.7152,.0722));
      vec3 lacquer = dialTint * (.12 + 1.2 * sqrt(value)) + vec3(.22 * value * value);
      diffuseColor.rgb = mix(diffuseColor.rgb, lacquer, finish);
    `);
  };
  material.customProgramCacheKey = () => 'oriel-photo-dial-v1';
  return {
    material,
    setTheme(name) {
      strength.value = Object.hasOwn(FINISHES, name) ? 1 : 0;
      if (strength.value) tint.value.set(FINISHES[name]);
    }
  };
}
