/* Separate the metal finish from the printing, applied indices and date window. */
const surfaces = new Map();
const MODELS = new Set(['abyssal', 'aurelia', 'nocturne', 'sylva']);
const FINISHES = {blue: '#254d82', black: '#38383b', green: '#296447', champagne: '#d8b26b'};

export function loadDialSurface(T, modelId, aniso) {
  // Built-in calibres draw their own dial, so they take no photographic surface.
  if (!MODELS.has(modelId)) return Promise.resolve(null);
  const name = modelId;
  if (!surfaces.has(name)) {
    const loader = new T.TextureLoader();
    const base = new URL('./assets/materials/dials/' + name, import.meta.url).href;
    const dress=name==='aurelia';
    const loaded = Promise.all([loader.loadAsync(base + '.webp'), loader.loadAsync(base + (dress?'-print.png':'-mask.webp'))])
      .then(([map, mask]) => {
        map.colorSpace = T.SRGBColorSpace;
        map.anisotropy = mask.anisotropy = Math.min(16, aniso || 8);
        return {map, mask, dress};
      });
    surfaces.set(name, loaded);
    loaded.catch(() => surfaces.delete(name));
  }
  return surfaces.get(name);
}

// Tangent direction follows the paths of the radial brush around the spindle.
let brush;
function radialBrush(T) {
  if(brush)return brush;
  const size=128, data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x+.5-size/2,v=y+.5-size/2,r=Math.hypot(u,v),i=4*(y*size+x);
    data[i]=128+126*u/r;data[i+1]=128+126*v/r;data[i+2]=230;data[i+3]=255;
  }
  brush=new T.DataTexture(data,size,size);
  brush.magFilter=brush.minFilter=T.LinearFilter;
  brush.needsUpdate=true;
  return brush;
}

export function mountDressIndices(T, dial){
  // Each applied index has two inclined faces and a bevel at either end.
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([
    -.36,-.5,0, .36,-.5,0, .5,.5,0, -.5,.5,0, 0,-.46,.75, 0,.46,1
  ],3));
  geometry.setIndex([0,1,4, 1,2,5, 1,5,4, 2,3,5, 3,0,4, 3,4,5]);
  const faceted=geometry.toNonIndexed();geometry.dispose();faceted.computeVertexNormals();
  const metal=new T.MeshStandardMaterial({color:0xd9a482,metalness:.89,roughness:.27,envMapIntensity:.5});
  const indices=new T.InstancedMesh(faceted,metal,12), pose=new T.Object3D();
  const unit=.896/192;
  for(let i=0;i<12;i++){
    const inner=i===6 ? 150 : 117, outer=175, radius=(inner+outer)*.5*unit, angle=i*Math.PI/6;
    pose.position.set(Math.sin(angle)*radius,Math.cos(angle)*radius,.086);
    pose.rotation.z=-angle;
    pose.scale.set(12*unit,(outer-inner)*unit,.011);
    pose.updateMatrix();indices.setMatrixAt(i,pose.matrix);
  }
  dial.add(indices);
  return metal;
}

export function makeDialMaterial(T, surface) {
  const material = new T.MeshPhysicalMaterial({
    map: surface.map, metalness: .12, roughness: .59, clearcoat: .16,
    clearcoatRoughness: .32, transparent: true, side: T.DoubleSide
  });
  const tint = {value: new T.Color(0xffffff)};
  const strength = {value: 0};
  if(surface.dress){
    material.anisotropy=.53;
    material.anisotropyMap=radialBrush(T);
    material.clearcoat=.08;
    material.clearcoatRoughness=.36;
    material.roughness=.43;
    material.metalness=.32;
  }
  material.onBeforeCompile = shader => {
    shader.uniforms.dialMask = {value: surface.mask};
    shader.uniforms.dialTint = tint;
    shader.uniforms.dialTintStrength = strength;
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      uniform sampler2D dialMask;
      uniform vec3 dialTint;
      uniform float dialTintStrength;
    `).replace('#include <map_fragment>', surface.dress ? `
      vec3 printMask=texture2D(dialMask,vMapUv).rgb;
      float finish=dialTintStrength;
      // Sample the original silver between the hands and the inscription for the plate's grain.
      float value=texture2D(map,vec2(.5,.53)+(vMapUv-.5)*vec2(.16,.10)).r;
      vec3 base=mix(vec3(.64,.62,.58),dialTint,finish)*(.66+.45*value);
      float lightInk=finish*(1.-smoothstep(.15,.43,dot(dialTint,vec3(.2126,.7152,.0722))));
      vec3 ink=mix(vec3(.025,.022,.018),vec3(.88,.77,.58),lightInk*(1.-printMask.g));
      base=mix(base,vec3(.53,.31,.16),printMask.b);
      base=mix(base,vec3(.83,.79,.69),printMask.g);
      diffuseColor.rgb=mix(base,ink,printMask.r);
    ` : `
      #include <map_fragment>
      float finish = texture2D(dialMask, vMapUv).r * dialTintStrength;
      float value = dot(diffuseColor.rgb, vec3(.2126,.7152,.0722));
      vec3 lacquer = dialTint * (.065 + 1.55 * sqrt(value)) + diffuseColor.rgb * (.08 + .18 * value);
      diffuseColor.rgb = mix(diffuseColor.rgb, lacquer, finish);
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, .43 - .13 * sqrt(value), finish);
    `).replace('#include <metalnessmap_fragment>', `
      #include <metalnessmap_fragment>
      metalnessFactor = mix(metalnessFactor, .35, finish);
    `);
  };
  material.customProgramCacheKey = () => surface.dress ? 'oriel-applied-dial' : 'oriel-photo-dial-v2';
  return {
    material,
    setTheme(name) {
      strength.value = Object.hasOwn(FINISHES, name) ? 1 : 0;
      if (strength.value) tint.value.set(FINISHES[name]);
    }
  };
}
