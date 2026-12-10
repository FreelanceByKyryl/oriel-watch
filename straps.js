// The band's centreline follows the wrist from each pair of lugs to the clasp.
const RADIUS_Y = 2.05;
const RADIUS_Z = 1.40;
const START = Math.asin(1.07 / RADIUS_Y);
const SWEEP = Math.PI - START;
const surfaceCache = new Map();
export const STRAP_TUCK = .10;

export function loadStrapSurface(T, modelId, aniso = 8) {
  const id = ['abyssal', 'aurelia', 'nocturne', 'sylva'].includes(modelId) ? modelId : 'sylva';
  if (!surfaceCache.has(id)) {
    const promise = new T.TextureLoader().loadAsync('assets/materials/strap/' + id + '.webp')
      .then(texture => {
        texture.colorSpace = T.SRGBColorSpace;
        texture.wrapS = texture.wrapT = T.MirroredRepeatWrapping;
        texture.anisotropy = Math.min(16, aniso);
        return texture;
      }).catch(error => {
        console.warn('ORIEL: leather texture unavailable', error);
        surfaceCache.delete(id);
        return null;
      });
    surfaceCache.set(id, promise);
  }
  return surfaceCache.get(id);
}

function bandFrame(t, side) {
  const angle = START + SWEEP * t;
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const dy = RADIUS_Y * cos, dz = -RADIUS_Z * sin;
  const speed = Math.hypot(dy, dz);
  return {
    y: side * RADIUS_Y * sin,
    z: -.10 + RADIUS_Z * (cos - Math.cos(START)),
    ny: -side * dz / speed,
    nz: dy / speed,
    ty: side * dy / speed,
    tz: dz / speed,
    speed
  };
}

const halfWidth = t => .492 - .082 * Math.min(t * 2.1, 1);

function leatherRibbon(T, side) {
  const vertices = [], normals = [], uv = [], indices = [];
  // Cross-section includes the padded grain side, rolled edges, and lining.
  const section = [
    [-1, .005], [-.97, .033], [-.91, .045], [-.71, .054],
    [-.50, .081], [0, .090], [.50, .081], [.71, .054],
    [.91, .045], [.97, .033], [1, .005], [.98, -.043],
    [.91, -.056], [0, -.058], [-.91, -.056], [-.98, -.043]
  ];
  const segments = 56;
  const geometry = new T.BufferGeometry();
  for (let j = 0; j < section.length; j++) {
    const [u0, d0] = section[j], [u1, d1] = section[(j+1) % section.length];
    const base = vertices.length / 3;
    const indexStart = indices.length;
    for (let i = 0; i <= segments; i++) {
      const t = i / segments, width = halfWidth(t);
      const frame = bandFrame(t, side);
      const dx = (u1-u0) * width, dd = d1-d0, length = Math.hypot(dx, dd);
      for (const [u, depth] of [[u0,d0],[u1,d1]]) {
        vertices.push(side*u*width, frame.y+frame.ny*depth, frame.z+frame.nz*depth);
        normals.push(-side*dd/length, frame.ny*dx/length, frame.nz*dx/length);
        uv.push((u+1)/2, t*3.75);
      }
      if (i < segments) {
        const a = base + i*2;
        indices.push(a, a+1, a+2, a+2, a+1, a+3);
      }
    }
    geometry.addGroup(indexStart, indices.length-indexStart, j < 10 ? 0 : 1);
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('normal', new T.Float32BufferAttribute(normals,3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
  geometry.setIndex(indices);
  return geometry;
}

const linkProfiles = new Map();

function linkPlate(T, centre) {
  if (linkProfiles.has(centre)) return linkProfiles.get(centre);
  const x = centre ? .204 : .132, y = centre ? .49 : .475;
  const vertices = [], uv = [], indices = [];
  // A rounded rectangular blank, rolled over its top and bevelled along its shoulders.
  const rings = [[.025,.006],[.90,.006],[.97,.012],[1,.025],[1,.055],
    [.985,.068],[.945,.08],[.87,.088],[.69,.097],[.44,.103],[.19,.106],[.025,.107]];
  const steps = 24;
  const round = v => Math.sign(v)*Math.pow(Math.abs(v),.32);
  for (const [radius,height] of rings) {
    for (let i=0;i<steps;i++) {
      const a=i/steps*Math.PI*2;
      const u=round(Math.cos(a))*radius, v=round(Math.sin(a))*radius;
      vertices.push(u*x,v*y,height*(centre ? 1 : .84)-.013*v*v);
      uv.push((u+1)/2,(v+1)/2);
    }
  }
  for(let row=1;row<rings.length;row++)for(let i=0;i<steps;i++){
    const a=(row-1)*steps+i,b=(row-1)*steps+(i+1)%steps;
    indices.push(a,b,a+steps,b,b+steps,a+steps);
  }
  const last=(rings.length-1)*steps;
  for(let i=1;i<steps-1;i++)indices.push(0,i+1,i,last,last+i,last+i+1);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  linkProfiles.set(centre,geo);
  return geo;
}

// The GLB supplies the per-link pivots and taper. The close-up profile is shared by all instances.
export function finishBracelet(T, bracelet) {
  const bridges=[], centreOf=new Map();
  bracelet?.traverse(mesh => {
    if(!mesh.isInstancedMesh)return;
    // Both bracelet halves share their materials: decide once per material, before it is edited below,
    // otherwise the second half is mistaken for a side row and loses its tongues and end link.
    if(!centreOf.has(mesh.material))centreOf.set(mesh.material,mesh.material.roughness<.18);
    const centre=centreOf.get(mesh.material);
    mesh.geometry=linkPlate(T,centre);
    mesh.material.color.set(centre ? 0xbec4c7 : 0xb9bec1);
    mesh.material.metalness=.94;
    mesh.material.roughness=centre ? .23 : .39;
    mesh.computeBoundingSphere();
    if(centre)bridges.push(mesh);
  });
  // The tongues connect all three rows below the polished face. A wider end link seats between the lugs.
  for(const links of bridges){
    const matrix=new T.Matrix4(), local=new T.Matrix4();
    const tongues=new T.InstancedMesh(new T.BoxGeometry(.83,.88,.054),links.material,links.count);
    for(let i=0;i<links.count;i++){
      links.getMatrixAt(i,matrix);
      tongues.setMatrixAt(i,matrix.multiply(local.makeTranslation(0,-.16,-.008)));
    }
    const end=new T.Mesh(linkPlate(T,true),links.material);
    links.getMatrixAt(0,matrix);
    matrix.multiply(local.makeTranslation(0,-.93,-.016)).scale(new T.Vector3(2.42,1.42,.84));
    matrix.decompose(end.position,end.quaternion,end.scale);
    links.parent.add(tongues,end);
  }
}

export function buildStraps(T, opts = {}, materials) {
  const leather = new T.Group(), steel = new T.Group();
  const {bsteel,bpolish} = materials;
  const top = new T.MeshPhysicalMaterial({
    color:opts.strapSurface ? 0xffffff : 0x27231f,
    map:opts.strapSurface || null,
    roughness:.54, metalness:0, clearcoat:.18, clearcoatRoughness:.43,
    bumpMap:opts.strapSurface || null, bumpScale:.006, transparent:true
  });
  const lining = new T.MeshStandardMaterial({
    color:0x584337,roughness:.87,transparent:true,side:T.DoubleSide
  });
  const thread = new T.MeshStandardMaterial({
    color:0x494138,roughness:.88,transparent:true
  });
  const tmp = new T.Object3D(), basis = new T.Matrix4();
  const tangent = new T.Vector3(), normal = new T.Vector3(), across = new T.Vector3();

  function place(frame, side, x, depth) {
    tangent.set(0,frame.ty,frame.tz);
    normal.set(0,frame.ny,frame.nz);
    across.set(side,0,0);
    tmp.quaternion.setFromRotationMatrix(basis.makeBasis(across,tangent,normal));
    tmp.position.set(side*x,frame.y+frame.ny*depth,frame.z+frame.nz*depth);
    tmp.scale.set(1,1,1);
  }

  // Each strap half turns about its spring bar to reveal the caseback.
  const hinges = [];
  function hingedHalf(parent, side) {
    const pivot = new T.Group(), content = new T.Group();
    const frame = bandFrame(0,side);
    pivot.position.set(0,frame.y,frame.z);
    content.position.copy(pivot.position).negate();
    pivot.position.y -= side * STRAP_TUCK;   // slide the band under the case so it meets the lugs without a gap
    pivot.add(content);
    parent.add(pivot);
    hinges.push({pivot,side});
    return content;
  }

  const stitchCount = 42, stitchGeometry = new T.SphereGeometry(1,8,5);
  for (const side of [1,-1]) {
    const half = hingedHalf(leather,side);
    const stitches = new T.InstancedMesh(stitchGeometry,thread,stitchCount*2);
    let stitchIndex = 0;
    const shell = new T.Mesh(leatherRibbon(T,side),[top,lining]);
    half.add(shell,stitches);
    for (let i = 0; i < stitchCount; i++) {
      const t = (i+.5)/stitchCount;
      const frame = bandFrame(t,side);
      for (const edge of [-1,1]) {
        place(frame,side,edge*halfWidth(t)*.85,.050);
        tmp.scale.set(.008,.038,.006);
        tmp.updateMatrix();
        stitches.setMatrixAt(stitchIndex++,tmp.matrix);
      }
    }
  }


  const pitchCount = 20, pitchAngle = SWEEP/pitchCount;
  const plates = [
    {geometry:linkPlate(T,true),mat:bpolish,columns:[0],delay:.24},
    {geometry:linkPlate(T,false),mat:bsteel,columns:[-.355,.355],delay:0}
  ];
  for (const side of [1,-1]) {
    const half = hingedHalf(steel,side);
    for (const plate of plates) {
      const mesh = new T.InstancedMesh(plate.geometry,plate.mat,pitchCount*plate.columns.length);
      let index = 0;
      for (let row = 0; row < pitchCount; row++) {
        const t = (row+.5+plate.delay)/pitchCount;
        const frame = bandFrame(t,side), taper=halfWidth(t)/halfWidth(0);
        for (const x of plate.columns) {
          place(frame,side,x*taper,-.034);
          tmp.scale.set(taper,pitchAngle*frame.speed,1);
          tmp.updateMatrix();
          mesh.setMatrixAt(index++,tmp.matrix);
        }
      }
      half.add(mesh);
    }
  }
  return {steel,leather,
    open(amount) {
      for (const {pivot,side} of hinges) pivot.rotation.x = side*amount*.74;
    }
  };
}
