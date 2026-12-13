import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { profile } from './shapes.js';
import { TIP_H } from './content/tips.js';

export function createView(canvas) {
  const quality = window.patch?.quality ?? 'high';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = quality !== 'low';
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#07090f');
  scene.fog = new THREE.Fog('#07090f', 22, 48);
  // reflections: a plain room to start with, then a real white photo studio (White Studio 02,
  // a Poly Haven HDRI, CC0, from Patch's asset library) once it has loaded, so metal gleams
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.9;
  new HDRLoader().load('assets/hdri/whiteStudio02/white_studio_02_1k.hdr', (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const old = scene.environment;
    scene.environment = pmrem.fromEquirectangular(hdr).texture;
    old?.dispose(); hdr.dispose(); pmrem.dispose();
  }, undefined, () => pmrem.dispose());

  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 120);
  camera.position.set(0, 9, 10);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.HemisphereLight('#9fb8ff', '#1a1208', 0.55));
  const key = new THREE.DirectionalLight('#ffffff', 2.2);
  key.position.set(5, 14, 6);
  key.castShadow = quality !== 'low';
  key.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
  const sc = key.shadow.camera; sc.left = -8; sc.right = 8; sc.top = 8; sc.bottom = -8; sc.near = 2; sc.far = 30;
  key.shadow.bias = -0.0008;
  scene.add(key);
  const rimA = new THREE.PointLight('#4da3ff', 30, 30); rimA.position.set(-9, 4, -6); scene.add(rimA);
  const rimB = new THREE.PointLight('#ff4d8a', 24, 30); rimB.position.set(9, 4, -6); scene.add(rimB);

  // floor of the hall
  const hall = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ map: gridTexture(), color: '#4a5570', roughness: 0.9 }));
  hall.material.map.repeat.set(30, 30);
  hall.rotation.x = -Math.PI / 2; hall.position.y = -2.2; hall.receiveShadow = true;
  scene.add(hall);

  addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });
  window.patch?.addEventListener?.('qualitychange', () => {
    const q = window.patch.quality;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = q !== 'low';
  });

  return { renderer, scene, camera, quality };
}

function gridTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#20263a'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#3a4566'; g.lineWidth = 2; g.strokeRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// ---------- stadium ----------

export function buildStadium(st) {
  const group = new THREE.Group();
  const N = 64;
  const pts = [];
  for (let i = 0; i <= N; i++) {
    const r = (i / N) * st.R;
    pts.push(new THREE.Vector2(r, st.h(r)));
  }
  const floorGeo = new THREE.LatheGeometry(pts, 128);
  const floorTex = floorTexture(st);
  const floor = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.45, metalness: 0.15, side: THREE.DoubleSide }));
  floor.receiveShadow = true;
  floor.name = 'floor';
  group.add(floor);

  // underside / plinth
  const rimH = st.h(st.R);
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(st.R + 0.35, st.R + 0.9, rimH + 2.2, 64, 1, true),
    new THREE.MeshStandardMaterial({ color: st.wall, roughness: 0.6, metalness: 0.3, side: THREE.DoubleSide }),
  );
  plinth.position.y = (rimH - 2.2) / 2;
  group.add(plinth);
  const lip = new THREE.Mesh(new THREE.RingGeometry(st.R, st.R + 0.35, 128), new THREE.MeshStandardMaterial({ color: st.wall, roughness: 0.5, metalness: 0.4 }));
  lip.rotation.x = -Math.PI / 2; lip.position.y = rimH + 0.001;
  group.add(lip);

  const accent = new THREE.MeshStandardMaterial({ color: st.accent, emissive: st.accent, emissiveIntensity: 1.6, roughness: 0.4 });
  const wallMat = new THREE.MeshStandardMaterial({ color: st.wall, roughness: 0.35, metalness: 0.35, transparent: true, opacity: 0.88, side: THREE.DoubleSide });

  if (!st.open) {
    // wall segments between the pockets
    const gaps = [...st.pockets].sort((a, b) => a.a - b.a);
    const segs = [];
    if (gaps.length === 0) segs.push([0, Math.PI * 2]);
    for (let i = 0; i < gaps.length; i++) {
      const a1 = gaps[i].a + gaps[i].w / 2;
      const next = gaps[(i + 1) % gaps.length];
      let a2 = next.a - next.w / 2;
      if (a2 <= a1) a2 += Math.PI * 2;
      segs.push([a1, a2]);
    }
    for (const [a1, a2] of segs) {
      // three.js cylinder angle runs from +z toward +x: theta = PI/2 - alpha
      const thetaStart = Math.PI / 2 - a2;
      const len = a2 - a1;
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(st.R + 0.06, st.R + 0.06, st.wallH, 48, 1, true, thetaStart, len), wallMat);
      wall.position.y = rimH + st.wallH / 2;
      wall.castShadow = true;
      group.add(wall);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(st.R + 0.1, st.R + 0.1, 0.06, 48, 1, true, thetaStart, len), accent);
      top.position.y = rimH + st.wallH;
      group.add(top);
    }
    // exits: a glowing mouth and a chute in each pocket
    for (const p of st.pockets) {
      const mouth = new THREE.Mesh(new THREE.RingGeometry(st.R - 0.25, st.R + 0.02, 24, 1, p.a - p.w / 2, p.w),
        new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
      mouth.rotation.x = Math.PI / 2; // ring is in XY; flip so angle a maps to atan2(z, x)
      mouth.position.y = st.h(st.R - 0.12) + 0.02;
      group.add(mouth);
      const chute = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 2 * st.R * Math.sin(p.w / 2)),
        new THREE.MeshStandardMaterial({ color: '#141a2a', roughness: 0.8 }));
      chute.position.set(Math.cos(p.a) * (st.R + 0.8), rimH - 0.25, Math.sin(p.a) * (st.R + 0.8));
      chute.rotation.y = -p.a;
      chute.rotation.z = -0.35;
      group.add(chute);
    }
  } else {
    const edge = new THREE.Mesh(new THREE.TorusGeometry(st.R, 0.035, 8, 128), accent);
    edge.rotation.x = Math.PI / 2; edge.position.y = rimH + 0.01;
    group.add(edge);
  }

  // rails: glowing rings on the floor that mark a ridge or trough
  for (const rr of st.rails ?? []) {
    const rail = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.03, 8, 128), accent);
    rail.rotation.x = Math.PI / 2; rail.position.y = st.h(rr) + 0.02;
    group.add(rail);
  }

  // centre mark
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.24, 48), new THREE.MeshBasicMaterial({ color: st.accent, transparent: true, opacity: 0.5 }));
  mark.rotation.x = -Math.PI / 2; mark.position.y = st.h(0) + 0.005;
  group.add(mark);

  return { group, floor };
}

function floorTexture(st) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  // u (x) runs around the bowl, v (y) runs from centre (0) to rim (1)
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, shade(st.floor, 1.25)); grad.addColorStop(1, shade(st.floor, 0.8));
  g.fillStyle = grad; g.fillRect(0, 0, 1024, 512);
  g.strokeStyle = st.line; g.globalAlpha = 0.8;
  for (let i = 1; i < 6; i++) { g.lineWidth = i % 2 ? 2 : 4; g.beginPath(); g.moveTo(0, i * 512 / 6); g.lineTo(1024, i * 512 / 6); g.stroke(); }
  g.lineWidth = 2;
  for (let i = 0; i < 24; i++) { const x = i * 1024 / 24; g.beginPath(); g.moveTo(x, 512 / 6); g.lineTo(x, 512); g.stroke(); }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function shade(hex, k) {
  const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString();
}

// ---------- tops ----------

const trackH = (mm) => mm * 0.0028;

// The rim outline from shapes.js, so what you see is exactly what the physics hits with.
// u runs the way the rim turns (right spin turns clockwise seen from above), so each
// protrusion's leading face is the one at the end of its segment.
function outline(path, shape, R, n, spin) {
  const steps = 360;
  for (let i = 0; i <= steps; i++) {
    const th = (i / steps) * Math.PI * 2;
    const u = ((th / (Math.PI * 2)) * n) % 1;
    const r = R * profile(shape, u);
    const a = spin > 0 ? -th : th;
    if (i === 0) path.moveTo(Math.cos(a) * r, Math.sin(a) * r); else path.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
}

// where a protrusion's top sits in its segment: the middle of the part near full height
function topU(shape) {
  let max = 0;
  for (let i = 0; i < 200; i++) max = Math.max(max, profile(shape, i / 200));
  let sx = 0, sy = 0;
  for (let i = 0; i < 200; i++) {
    if (profile(shape, i / 200) < max - 0.03) continue;
    sx += Math.cos((i / 200) * Math.PI * 2); sy += Math.sin((i / 200) * Math.PI * 2);
  }
  return ((Math.atan2(sy, sx) / (Math.PI * 2)) % 1 + 1) % 1;
}

const EXTRUDE = { depth: 0.07, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 2, curveSegments: 6 };

function wheelGeometry(shape, R, n, spin, depth = 0.07, holeCount, bevel = 0.018) {
  const s = new THREE.Shape();
  outline(s, shape, R, n, spin);
  const holes = holeCount ?? (shape === 'ring' ? 8 : shape === 'round' ? 6 : Math.min(n * 2, 8));
  for (let k = 0; k < holes; k++) {
    const a = (k / holes) * Math.PI * 2 + 0.3;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, R * (shape === 'ring' ? 0.09 : 0.07), 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { ...EXTRUDE, depth, bevelThickness: bevel, bevelSize: bevel });
  g.rotateX(-Math.PI / 2);
  return g;
}

// A wheel sculpted like the real thing (sculptWheel), from the same outline the physics uses,
// with a slotted screw at the root of each protrusion.
function castWheel(group, shape, R, n, spin, y0, h, { metal, dark }, windows = true) {
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; group.add(m); return m; };
  add(sculptWheel(shape, R, n, spin, h + 0.012, R * 0.3, windows), metal, y0 - 0.006);
  // a slotted screw sunk into the top at the root of each protrusion
  const tu = topU(shape), screw = new THREE.CylinderGeometry(0.016, 0.018, 0.012, 14), slot = new THREE.BoxGeometry(0.026, 0.004, 0.005);
  const { q } = outlineFn(shape, R, n, spin);
  for (let k = 0; k < n && n <= 8; k++) {
    const a = (spin > 0 ? -1 : 1) * ((k + tu - 0.06) / n) * Math.PI * 2;
    const x = Math.cos(a) * R * 0.6, z = -Math.sin(a) * R * 0.6;
    // the top's height there (rho for radius 0.6 R on this outline)
    const rho = (0.6 * R - 0.3 * R) / (R * profile(shape, (((k + tu - 0.06) % 1) + 1) % 1) - 0.3 * R);
    const hy = y0 - 0.006 + (h + 0.012) * (0.72 + 0.26 * q(a) * sm(0.34, 0.8, rho) + 0.1 * q(a) ** 3 * bump(rho, 0.45, 0.97));
    add(screw, dark, 0).position.set(x, hy + 0.002, z);
    const sl = add(slot, metal, 0); sl.position.set(x, hy + 0.009, z); sl.rotation.y = a;
  }
}

// A 4D wheel's metal frame: a band that fits round the core, whose outside is the frame's
// outline. It is centred on its own mid-plane so it can turn over in place.
export const FRAME_IN = 0.6;
function frameGeometry(shape, R, n, spin, depth = 0.05, holeR = R * FRAME_IN) {
  const s = new THREE.Shape();
  outline(s, shape, R, n, spin);
  const hole = new THREE.Path();
  hole.absarc(0, 0, holeR, 0, Math.PI * 2, true);
  s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { ...EXTRUDE, depth });
  g.translate(0, 0, -depth / 2);
  g.rotateX(-Math.PI / 2);
  return g;
}

// ---------- sculpted parts ----------
// A part shaped like the real thing rather than a flat cut-out: traced round its outline (the
// same one the physics uses), with a top and an underside whose heights vary across it.
//   ro(a): the outline's radius at angle a (radians, round the part)
//   rIn: the radius of its inner edge
//   top(rho, a), bottom(rho, a): heights, with rho running 0 at the inner edge to 1 at the outline
// Top, underside and the two side walls are separate surfaces, so the edges between them
// stay crisp while each surface is smoothly shaded.
const RHO_TOP = [0, 0.1, 0.19, 0.21, 0.26, 0.29, 0.32, 0.36, 0.45, 0.55, 0.65, 0.74, 0.82, 0.9, 1];
const RHO_BOTTOM = [0, 0.5, 0.88, 1];
function sculptGeometry({ N = 240, rIn, ro, top, bottom, rhoTop = RHO_TOP, rhoBottom = RHO_BOTTOM, crease = 0.44 }) {
  const A = Array.from({ length: N }, (_, i) => (i / N) * Math.PI * 2);
  const R = A.map(ro);
  const at = (i, rho, y) => { const a = A[i], r = rIn + rho * (R[i] - rIn); return [r * Math.cos(a), y, -r * Math.sin(a)]; };
  // a grid over angle x rows, closed round the angle; flip turns its faces the other way
  const grid = (rows, point, flip) => {
    const pos = [], idx = [], J = rows.length;
    for (let i = 0; i < N; i++) for (let j = 0; j < J; j++) pos.push(...point(i, rows[j], j));
    for (let i = 0; i < N; i++) {
      const i2 = (i + 1) % N;
      for (let j = 0; j < J - 1; j++) {
        const a = i * J + j, b = i2 * J + j, c = i * J + j + 1, d = i2 * J + j + 1;
        if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const topG = grid(rhoTop, (i, rho) => at(i, rho, top(rho, A[i])), false);
  const botG = grid(rhoBottom, (i, rho) => at(i, rho, bottom(rho, A[i])), true);
  const outer = grid([0, 1], (i, k) => at(i, 1, k ? bottom(1, A[i]) : top(1, A[i])), false);
  const inner = grid([0, 1], (i, k) => at(i, 0, k ? bottom(0, A[i]) : top(0, A[i])), true);
  const merged = mergeGeometries([topG, botG, outer, inner]);
  [topG, botG, outer, inner].forEach((x) => x.dispose());
  // machined, not melted: smooth across gentle curves, a crisp edge wherever faces meet at
  // more than about 25 degrees
  const g = toCreasedNormals(merged, crease);
  merged.dispose();
  return g;
}

// how deep an outline's protrusions are, as a share of its radius
function outlineDepth(shape) {
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 200; i++) { const p = profile(shape, i / 200); lo = Math.min(lo, p); hi = Math.max(hi, p); }
  return hi - lo;
}
// The outline as a function of angle, for a piece of n segments, the way the rim runs for
// this spin; and how far each angle stands out (0 at the outline's deepest, 1 at its tips).
function outlineFn(shape, R, n, spin) {
  const prof = (a) => profile(shape, ((((spin > 0 ? -a : a) / (Math.PI * 2)) * n) % 1 + 1) % 1);
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < 360; i++) { const p = prof((i / 360) * Math.PI * 2); lo = Math.min(lo, p); hi = Math.max(hi, p); }
  // (a near-round rim barely stands out anywhere: its ripples stay ripples)
  return { ro: (a) => R * prof(a), q: (a) => (prof(a) - lo) / Math.max(hi - lo, 0.22) };
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lin = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const bump = (x, a, b) => sm(a, (a + b) / 2, x) * (1 - sm((a + b) / 2, b, x));

// A metal fusion wheel (or a 4D core): a raised collar round the middle where the energy ring
// sits, an engraved groove, a top that rises and crowns toward each protrusion's tip (the
// weight is at the rim) with a ridge along its spine, and an edge bevelled top and bottom.
function sculptWheel(shape, R, n, spin, h = 0.07, rIn = R * 0.3, windows = true) {
  const { ro, q } = outlineFn(shape, R, n, spin);
  // windows cut down into the metal between the protrusions (six round a near-round rim);
  // a 4D core goes without, its frame sits over that part
  const deep = outlineDepth(shape) > 0.06;
  const W = deep && n <= 8 ? n : 6, off = deep && n <= 8 ? topU(shape) + 0.5 : 0.25, hw = deep ? 0.2 : 0.3;
  const window = (a, rho) => {
    const u = (((((spin > 0 ? -a : a) / (Math.PI * 2)) * W - off) % 1) + 1) % 1;
    return (1 - lin(hw - 0.025, hw, Math.abs(u - 0.5))) * lin(0.41, 0.44, rho) * (1 - lin(0.74, 0.77, rho)) * (deep ? 1 - lin(0.3, 0.45, q(a)) : 1);
  };
  return sculptGeometry({
    rIn, ro, rhoTop: [0, 0.1, 0.19, 0.21, 0.26, 0.29, 0.32, 0.36, 0.41, 0.44, 0.5, 0.6, 0.68, 0.74, 0.77, 0.82, 0.9, 1],
    top: (rho, a) => {
      const k = Math.min(1, q(a));
      const surface = h * 0.68
        + h * 0.24 * (1 - lin(0.19, 0.21, rho))         // the collar: a crisp step
        - h * 0.1 * bump(rho, 0.26, 0.32)               // an engraved groove
        + h * 0.34 * k * lin(0.36, 0.84, rho)           // a ramp up to each heavy tip
        + h * 0.1 * k ** 2 * bump(rho, 0.5, 0.92)       // a ridge along each protrusion
        - h * 0.28 * lin(0.9, 1, rho);                  // the upper bevel: one flat facet
      const w = windows ? window(a, rho) : 0;
      return surface * (1 - w) + h * 0.16 * w;          // a window's floor
    },
    bottom: (rho) => h * 0.22 * lin(0.88, 1, rho),      // the lower bevel
  });
}
// A 4D frame: a band round the core, crowned toward its protrusions and bevelled both sides,
// centred on its own mid-plane so it can turn over in place.
function sculptFrame(shape, R, n, spin, h = 0.05, rIn = R * FRAME_IN) {
  const { ro, q } = outlineFn(shape, R, n, spin);
  return sculptGeometry({
    rIn, ro,
    top: (rho, a) => h * (0.34 + 0.2 * Math.min(1, q(a)) * lin(0.2, 0.75, rho) - 0.18 * lin(0.86, 1, rho) + 0.08 * (1 - lin(0.1, 0.13, rho))),
    bottom: (rho) => -h * (0.5 - 0.22 * lin(0.86, 1, rho)),
    rhoTop: [0, 0.1, 0.13, 0.2, 0.35, 0.5, 0.65, 0.75, 0.86, 1], rhoBottom: [0, 0.5, 0.86, 1],
  });
}
// A clear energy ring: thick round its hole, thinning out to its lobes, each lobe with a
// raised ridge, and its edge rounded over.
function sculptRing(lobes, R) {
  const ro = (a) => R * (0.86 + 0.14 * Math.cos(a * lobes));
  const q = (a) => 0.5 + 0.5 * Math.cos(a * lobes);
  return sculptGeometry({
    N: 180, rIn: R * 0.38, ro,
    top: (rho, a) => 0.06 - 0.03 * sm(0.1, 1, rho) + 0.014 * q(a) * bump(rho, 0.35, 0.95) - 0.012 * sm(0.9, 1, rho),
    bottom: (rho) => 0.008 * sm(0.85, 1, rho),
  });
}

function ringGeometry(lobes, R) {
  const s = new THREE.Shape();
  for (let i = 0; i <= 180; i++) {
    const th = (i / 180) * Math.PI * 2;
    const r = R * (0.86 + 0.14 * Math.cos(th * lobes));
    if (i === 0) s.moveTo(Math.cos(th) * r, Math.sin(th) * r); else s.lineTo(Math.cos(th) * r, Math.sin(th) * r);
  }
  const hole = new THREE.Path(); hole.absarc(0, 0, R * 0.38, 0, Math.PI * 2, true); s.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.012, bevelSegments: 2 });
  g.rotateX(-Math.PI / 2);
  return g;
}

// The face bolt's badge: a dark disc with a ring, and the bolt's own glyph drawn on it
const glyphCache = new Map();
export function emblemTexture(bolt, color = bolt.color) {
  const key = bolt.id + color;
  if (glyphCache.has(key)) return glyphCache.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#10131c'; g.beginPath(); g.arc(64, 64, 64, 0, Math.PI * 2); g.fill();
  g.strokeStyle = color; g.lineWidth = 6; g.beginPath(); g.arc(64, 64, 56, 0, Math.PI * 2); g.stroke();
  g.fillStyle = color; g.strokeStyle = color; g.lineWidth = 8; g.lineCap = 'round'; g.lineJoin = 'round';
  g.translate(64, 64);
  try { bolt.glyph?.(g); } catch (e) { console.error(`bolt ${bolt.id}: glyph failed`, e); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  glyphCache.set(key, t);
  return t;
}

function blurTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 10, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.15)');
  gr.addColorStop(0.86, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.97, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); return t;
}
let BLUR_TEX;

// A tip from its look: parts drawn from the floor up (see content/tips.js)
function buildTip(look, mats, setting = null) {
  const g = new THREE.Group();
  for (const p of look.parts) {
    if (p.setting && p.setting !== setting) continue; // a dial tip: only the setting in use
    const mat = mats[p.mat ?? 'tip'] ?? mats.tip;
    let m;
    if (p.cyl) { const [rt, rb, h] = p.cyl; m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 24, 1, !!p.open), mat); m.position.y = p.y ?? h / 2; }
    else if (p.cone) { const [r, h] = p.cone; m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 18), mat); m.rotation.x = Math.PI; m.position.y = h / 2; }
    else if (p.ball != null) { m = new THREE.Mesh(new THREE.SphereGeometry(p.ball, 22, 14), mat); m.scale.y = p.sy ?? 1; m.position.y = p.y ?? p.ball; }
    else if (p.disc) { m = new THREE.Mesh(new THREE.RingGeometry(p.disc[0], p.disc[1], 24).rotateX(Math.PI / 2), mat); m.position.y = p.y ?? 0; }
    else if (p.ribs) {
      // n upright ribs round a band of radius r: a grooved grip
      const [r, h, n] = p.ribs;
      m = new THREE.Group();
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(p.w ?? 0.014, h, (2 * Math.PI * r / n) * 0.45), mat);
        rib.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); rib.rotation.y = -a;
        m.add(rib);
      }
      m.position.y = p.y ?? h / 2;
    }
    else if (p.slots) {
      // n kidney-shaped cut-outs in a flat deck: an arc with rounded ends, facing up
      const [ri, ro, n, arc] = p.slots;
      const rm = (ri + ro) / 2, rw = (ro - ri) / 2, len = arc * Math.PI * 2 - (2 * rw) / rm;
      m = new THREE.Group();
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2 + Math.PI / 2;
        const ring = new THREE.Mesh(new THREE.RingGeometry(ri, ro, 20, 1, a0 - len / 2, len).rotateX(-Math.PI / 2), mat);
        m.add(ring);
        for (const a of [a0 - len / 2, a0 + len / 2]) {
          const cap = new THREE.Mesh(new THREE.CircleGeometry(rw, 12).rotateX(-Math.PI / 2), mat);
          cap.position.set(Math.cos(a) * rm, 0, -Math.sin(a) * rm);
          m.add(cap);
        }
      }
      m.position.y = p.y ?? 0;
    }
    else continue;
    if (p.name) m.name = p.name;
    g.add(m);
  }
  return g;
}

// How each kind of track extra is drawn (see content/tracks.js). Each gets the spinning
// group to add to, the extra's entry, and the track height and materials.
export const TRACK_EXTRAS = {
  wings(spinner, ex, { th, plastic }) {
    for (let i = 0; i < ex.n; i++) {
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.1), plastic);
      const a = (i / ex.n) * Math.PI * 2;
      w.position.set(Math.cos(a) * 0.2, TIP_H + th * 0.55, Math.sin(a) * 0.2);
      w.rotation.y = -a; w.rotation.x = 0.4;
      spinner.add(w);
    }
  },
  disc(spinner, ex, { th, plastic }) {
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(ex.r, ex.r, ex.h ?? 0.04, 32), plastic);
    disc.position.y = TIP_H + th * (ex.at ?? 0.35);
    spinner.add(disc);
  },
  boost(spinner, ex, { th, plastic, darkMetal }) {
    // a thick disc with weights set round its edge
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(ex.r, ex.r * 0.91, 0.07, 36), plastic);
    disc.position.y = TIP_H + th * (ex.at ?? 0.3);
    spinner.add(disc);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.075, 0.07), darkMetal);
      w.position.set(Math.cos(a) * ex.r * 0.88, disc.position.y, Math.sin(a) * ex.r * 0.88); w.rotation.y = -a;
      spinner.add(w);
    }
  },
  claws(spinner, ex, { th, plastic }) {
    // claws hang under the wheel's edge, reaching down and out
    for (let i = 0; i < ex.n; i++) {
      const a = (i / ex.n) * Math.PI * 2 + 0.5;
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.08), plastic);
      c.position.set(Math.cos(a) * 0.25, TIP_H + th - 0.1, Math.sin(a) * 0.25);
      c.rotation.y = -a; c.rotation.z = -0.55;
      spinner.add(c);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.07), plastic);
      arm.position.set(Math.cos(a) * 0.17, TIP_H + th - 0.03, Math.sin(a) * 0.17); arm.rotation.y = -a;
      spinner.add(arm);
    }
  },
};

// Wheels modelled in Blender (a wheel's `model` in content/wheels.js): each loads once, at
// startup. Until it has (or if it can't), the wheel is drawn from its outline as usual.
const MODELS = new Map();
export async function loadModels(wheels, onLoad) {
  if (!wheels.some((w) => w.model)) return;
  // the loader comes in its own file, after the game has started
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  for (const w of wheels) {
    if (!w.model || MODELS.has(w.model.url)) continue;
    MODELS.set(w.model.url, null);
    loader.load(w.model.url, (g) => { MODELS.set(w.model.url, g.scene); onLoad?.(w); },
      undefined, () => console.warn(`wheel ${w.id}: its model didn't load, so it's drawn from its outline`));
  }
}
// a named piece of a loaded model, with the top's own materials (by the model's material names)
function modelPiece(src, name, mats) {
  const o = src.getObjectByName(name).clone(true);
  o.traverse((m) => { if (m.isMesh) { m.material = mats[m.material.name] ?? mats.Metal; m.castShadow = true; } });
  return o;
}

// Builds a top from resolved stats. root sits at the tip's contact point; tilt then spin.
export function buildTop(stats) {
  const { parts } = stats;
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  const spinner = new THREE.Group();
  root.add(tilt); tilt.add(spinner);

  // colours: the part's own, unless the build's paint scheme says otherwise
  const paint = parts.paint ?? {};
  const metal = new THREE.MeshStandardMaterial({ color: paint.metal ?? '#d8dde6', metalness: 1, roughness: 0.22 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: shade(paint.metal ?? '#d8dde6', 0.64), metalness: 1, roughness: 0.3 });
  const plastic = new THREE.MeshStandardMaterial({ color: paint.plastic ?? '#2a2f3a', roughness: 0.5, metalness: 0.1 });
  const ringColor = new THREE.Color(paint.ring ?? parts.ring.color);
  const ringMat = new THREE.MeshStandardMaterial({ color: ringColor, roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.85, emissive: ringColor, emissiveIntensity: 0.25 });
  const look = parts.tip.look;
  const tipMat = new THREE.MeshStandardMaterial({ color: paint.tip ?? look.color ?? '#dfe3ea', roughness: look.rough ?? 0.35, metalness: 0.2 });

  // tip, built from its look in content/tips.js
  const tipMesh = buildTip(look, { tip: tipMat, metal, dark: darkMetal }, parts.tip.setting);
  const after = parts.tip.after?.look;
  if (after) {
    const named = (n) => tipMesh.children.filter((o) => o.name === n);
    const home = new Map(tipMesh.children.map((o) => [o, o.position.y]));
    tipMesh.userData.onShift = (shifted) => {
      for (const n of after.hide ?? []) for (const o of named(n)) o.visible = !shifted;
      for (const [n, dy] of Object.entries(after.move ?? {})) for (const o of named(n)) o.position.y = home.get(o) + (shifted ? dy : 0);
    };
  }
  spinner.add(tipMesh);

  // spin track and whatever is mounted on it
  const th = trackH(parts.track.height);
  const track = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, th, 20), plastic);
  track.position.y = TIP_H + th / 2;
  spinner.add(track);
  for (const ex of parts.track.extras ?? []) {
    const make = TRACK_EXTRAS[ex.kind];
    if (make) make(spinner, ex, { th, plastic, darkMetal, metal });
    else console.warn(`track ${parts.track.id}: no drawing for extra "${ex.kind}"`);
  }

  // fusion wheel. A 4D wheel is a core with its own protrusions and a metal frame that sits
  // on it. Modes don't swap parts: the frame is set on the core turned round or turned
  // over, so what you see is the same two pieces arranged another way.
  const y0 = TIP_H + th;
  let frame = null;
  const R = parts.wheel.radius, rim = stats.rim;
  const model = parts.wheel.model && MODELS.get(parts.wheel.model.url);
  if (parts.wheel.is4D) {
    const w = parts.wheel;
    const frameColor = paint.frame ?? '#e9dcc4';
    const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, metalness: 1, roughness: 0.18 });
    if (model) {
      // the Blender model's core, with the top's own metals
      const core = modelPiece(model, w.model.core, { Metal: metal, Dark: darkMetal, Frame: frameMat });
      core.position.y = y0 + (w.model.y ?? 0);
      spinner.add(core);
    } else {
      castWheel(spinner, w.core.shape, R, w.core.n, stats.spin, y0, 0.06, { metal, dark: darkMetal }, false);
    }
    // the coloured centre, and a small inner casting
    // (on a modelled wheel, a smaller one sitting on its raised tier)
    const pc = new THREE.Mesh(wheelGeometry('round', R * (model ? 0.4 : 0.57), 6, stats.spin, 0.07, 0), new THREE.MeshStandardMaterial({ color: paint.hub ?? w.hub ?? '#1f6fe0', roughness: 0.4, metalness: 0.3 }));
    pc.position.y = y0 + (model ? 0.085 : 0.07);
    spinner.add(pc);
    if (!model) {
      const inner = new THREE.Mesh(wheelGeometry('teeth', R * 0.48, w.core.n, stats.spin, 0.04, 0), darkMetal);
      inner.position.y = y0 + 0.1;
      spinner.add(inner);
    }
    // the frame: a warmer metal so it reads as its own piece. `frame` turns on the core and
    // `flipper` inside it turns the frame over.
    frame = new THREE.Group();
    const flipper = new THREE.Group();
    frame.add(flipper);
    const blades = [];
    if (model) {
      // the model's blades: each slides in and out along its own line from the centre
      w.model.blades.forEach((name, k) => {
        const b = modelPiece(model, name, { Metal: metal, Dark: darkMetal, Frame: frameMat });
        const a = ((k + 0.5) / w.frame.n) * Math.PI * 2;
        blades.push({ b, dx: Math.cos(a), dz: -Math.sin(a) });
        flipper.add(b);
      });
    } else if (w.frame.rubber) {
      // rubber pads moulded onto a thin metal ring
      const rubber = new THREE.MeshStandardMaterial({ color: '#25222b', roughness: 0.95, metalness: 0 });
      const pads = new THREE.Mesh(sculptFrame(w.frame.shape, R, w.frame.n, stats.spin, 0.05), rubber);
      pads.castShadow = true; flipper.add(pads);
      const band = new THREE.Mesh(frameGeometry('ring', R * 0.78, 12, stats.spin, 0.072, R * FRAME_IN), frameMat);
      flipper.add(band);
    } else if (w.frame.slide) {
      // blades that slide out of slots in the core's sides: as thick as the core's middle
      const band = new THREE.Mesh(sculptFrame(w.frame.shape, R, w.frame.n, stats.spin, 0.034, R * 0.5), frameMat);
      band.castShadow = true; flipper.add(band);
    } else {
      const band = new THREE.Mesh(sculptFrame(w.frame.shape, R, w.frame.n, stats.spin), frameMat);
      band.castShadow = true; flipper.add(band);
    }
    // a raised stud on top of each of the frame's protrusions: which way up the frame sits
    // is plain to see, since turned over the studs are underneath
    if (!w.frame.slide && !model) {
      const studMat = new THREE.MeshStandardMaterial({ color: shade(frameColor, 0.8), metalness: 1, roughness: 0.3 });
      const studGeo = new THREE.CylinderGeometry(0.028, 0.036, 0.03, 12);
      const tu = topU(w.frame.shape);
      for (let k = 0; k < w.frame.n; k++) {
        const a = (stats.spin > 0 ? -1 : 1) * ((k + tu) / w.frame.n) * Math.PI * 2;
        const stud = new THREE.Mesh(studGeo, studMat);
        stud.position.set(Math.cos(a) * R * 0.86, 0.025 + 0.018 + 0.015, -Math.sin(a) * R * 0.86);
        flipper.add(stud);
      }
    }
    // heavy heads (a core with `heads`): a sunken hexagon on top of each
    if (w.core.heads && !model) {
      const hexMat = new THREE.MeshStandardMaterial({ color: shade(paint.metal ?? '#d8dde6', 0.42), metalness: 1, roughness: 0.35 });
      const hexGeo = new THREE.CylinderGeometry(R * 0.075, R * 0.075, 0.014, 6);
      for (let k = 0; k < w.core.n; k++) {
        const a = (k / w.core.n) * Math.PI * 2;
        const hex = new THREE.Mesh(hexGeo, hexMat);
        hex.position.set(Math.cos(a) * R * w.core.heads, y0 + 0.08, -Math.sin(a) * R * w.core.heads);
        hex.rotation.y = a;
        spinner.add(hex);
      }
    }
    // a sliding frame sits mid-core; a model's blades are placed in the model already
    const frameY = model ? y0 + (w.model.y ?? 0) : w.frame.slide ? y0 + 0.03 : y0 + 0.085;
    frame.userData.pose = (rot, flipAngle, lift = 0) => {
      frame.rotation.y = -stats.spin * rot;
      flipper.rotation.x = flipAngle;
      frame.position.y = frameY + lift;
    };
    frame.userData.pose(rim.rot, rim.flip ? Math.PI : 0);
    frame.userData.slide = !!w.frame.slide;
    if (w.pop) {
      // spring-out pieces: drawn at their tucked-in size until they spring out (k 0..1)
      frame.userData.setOut = model
        ? (k) => { const d = -(1 - k) * (1 - w.pop.tucked) * R; for (const { b, dx, dz } of blades) b.position.set(dx * d, 0, dz * d); }
        : (k) => { const sc = w.pop.tucked + (1 - w.pop.tucked) * k; flipper.scale.set(sc, 1, sc); };
      frame.userData.setOut(0);
    }
    spinner.add(frame);
  } else {
    castWheel(spinner, rim.shape, R, rim.n, stats.spin, y0, 0.07, { metal, dark: darkMetal });
  }

  // energy ring + face bolt
  const ringY = y0 + (parts.wheel.is4D ? 0.16 : 0.12);
  const ring = new THREE.Mesh(sculptRing(parts.ring.lobes, 0.42), ringMat);
  ring.position.y = ringY;
  spinner.add(ring);
  const boltTex = emblemTexture(parts.bolt);
  const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.08, 32), [darkMetal, new THREE.MeshStandardMaterial({ map: boltTex, roughness: 0.3, metalness: 0.4 }), darkMetal]);
  bolt.position.y = ringY + 0.09;
  bolt.castShadow = true;
  spinner.add(bolt);

  // motion blur disc (does not spin)
  BLUR_TEX ??= blurTexture();
  const blur = new THREE.Mesh(new THREE.CircleGeometry(stats.radius * 1.08, 48), new THREE.MeshBasicMaterial({ map: BLUR_TEX, color: ringColor.clone().lerp(new THREE.Color('#ffffff'), 0.5), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  blur.rotation.x = -Math.PI / 2; blur.position.y = y0 + 0.1;
  tilt.add(blur);

  tipMesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { root, tilt, spinner, blur, tipMesh, frame, height: ringY + 0.13, y0 };
}

// Ghost marker for launch placement: ring + aim arrow (the way the launcher moves, and so
// the way the top is thrown) + the ripcord, pulled out behind it the other way.
export function buildMarker(color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 48), mat);
  ring.rotation.x = -Math.PI / 2;
  g.add(ring);
  const arrow = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.12), mat);
  shaft.rotation.x = -Math.PI / 2; shaft.position.x = 0.65 + 0.6;
  const headShape = new THREE.Shape(); headShape.moveTo(0, 0.25); headShape.lineTo(0.45, 0); headShape.lineTo(0, -0.25); headShape.closePath();
  const head = new THREE.Mesh(new THREE.ShapeGeometry(headShape), mat);
  head.rotation.x = -Math.PI / 2; head.position.x = 1.9;
  arrow.add(shaft, head);
  g.add(arrow);
  // drawn over the floor: it trails up the bowl's slope, where the floor rises above the marker
  const cordMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
  const cord = new THREE.Group();
  // a toothed strip trailing back from the launcher, and the pull ring at its end
  for (let i = 0; i < 7; i++) {
    const tooth = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.09), cordMat);
    tooth.rotation.x = -Math.PI / 2; tooth.position.x = -0.72 - i * 0.2;
    cord.add(tooth);
  }
  const pull = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.17, 24), cordMat);
  pull.rotation.x = -Math.PI / 2; pull.position.x = -2.2;
  cord.add(pull);
  cord.renderOrder = 2;
  for (const m of cord.children) m.renderOrder = 2;
  g.add(cord);
  return { group: g, arrow, cord, ring, mat };
}

// ---------- sparks ----------

export function createSparks(scene, max = 600) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3);
  const vel = new Float32Array(max * 3), life = new Float32Array(max), base = new Float32Array(max * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({ size: 0.15, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  scene.add(pts);
  let head = 0;
  const tmp = new THREE.Color();
  return {
    emit(x, y, z, n, color, speed = 4, up = 2) {
      tmp.set(color);
      for (let i = 0; i < n; i++) {
        const k = head; head = (head + 1) % max;
        pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
        const a = Math.random() * Math.PI * 2, sp = speed * (0.3 + Math.random());
        vel[k * 3] = Math.cos(a) * sp; vel[k * 3 + 1] = up * (0.3 + Math.random()); vel[k * 3 + 2] = Math.sin(a) * sp;
        life[k] = 0.25 + Math.random() * 0.45;
        const w = Math.random() * 0.6;
        base[k * 3] = tmp.r + (1 - tmp.r) * w; base[k * 3 + 1] = tmp.g + (1 - tmp.g) * w; base[k * 3 + 2] = tmp.b + (1 - tmp.b) * w;
      }
    },
    update(dt) {
      for (let k = 0; k < max; k++) {
        if (life[k] <= 0) { col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = 0; continue; }
        life[k] -= dt;
        vel[k * 3 + 1] -= 9 * dt;
        pos[k * 3] += vel[k * 3] * dt; pos[k * 3 + 1] += vel[k * 3 + 1] * dt; pos[k * 3 + 2] += vel[k * 3 + 2] * dt;
        const f = Math.max(0, Math.min(1, life[k] * 3));
        col[k * 3] = base[k * 3] * f; col[k * 3 + 1] = base[k * 3 + 1] * f; col[k * 3 + 2] = base[k * 3 + 2] * f;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
  };
}

// ---------- trails, shockwaves and the launch path ----------

// A glowing ribbon left on the floor behind a top. Additive, so fading the colour to black
// fades it out.
export function createTrail(scene, color, N = 48) {
  const pos = new Float32Array(N * 2 * 3), col = new Float32Array(N * 2 * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const idx = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  scene.add(mesh);
  const c = new THREE.Color(color);
  const pts = []; // {x, y, z, w}
  return {
    mesh,
    reset() { pts.length = 0; },
    push(x, y, z, w) {
      pts.unshift({ x, y, z, w });
      if (pts.length > N) pts.length = N;
    },
    update() {
      for (let i = 0; i < N; i++) {
        const p = pts[Math.min(i, pts.length - 1)];
        if (!p) { col.fill(0); break; }
        const L = pts.length - 1, q = pts[Math.min(i + 1, L)], o = pts[Math.min(Math.max(i - 1, 0), L)];
        let dx = o.x - q.x, dz = o.z - q.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
        const f = i < pts.length ? (1 - i / N) : 0;
        const w = p.w * (0.35 + 0.65 * f);
        for (const s of [0, 1]) {
          const k = (i * 2 + s) * 3, sg = s ? 1 : -1;
          pos[k] = p.x - dz * w * sg; pos[k + 1] = p.y; pos[k + 2] = p.z + dx * w * sg;
          const a = 0.75 * f * f * Math.min(1, p.w * 3.5);
          col[k] = c.r * a; col[k + 1] = c.g * a; col[k + 2] = c.b * a;
        }
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
    },
  };
}

// Expanding rings on the floor: launches and big smashes.
export function createShockwaves(scene, max = 8) {
  const pool = [];
  for (let i = 0; i < max; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.visible = false; m.renderOrder = 3;
    scene.add(m);
    pool.push({ m, t: 1, dur: 1, size: 1 });
  }
  let head = 0;
  return {
    emit(x, y, z, color, size = 1.5, dur = 0.45) {
      const p = pool[head]; head = (head + 1) % max;
      p.m.position.set(x, y, z); p.m.material.color.set(color); p.t = 0; p.dur = dur; p.size = size; p.m.visible = true;
    },
    update(dt) {
      for (const p of pool) {
        if (!p.m.visible) continue;
        p.t += dt;
        const k = p.t / p.dur;
        if (k >= 1) { p.m.visible = false; continue; }
        const s = 0.2 + p.size * (1 - (1 - k) ** 3);
        p.m.scale.set(s, s, s);
        p.m.material.opacity = (1 - k) * 0.9;
      }
    },
  };
}

// The predicted launch path: a dotted line on the floor that turns red where it leaves.
function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}
// Dotted path on the floor. opts: color, size, stride (draw every nth point), fade (older
// points dimmer: 'start' dims toward the end, as for a forecast; 'end' dims the start)
export function createPathLine(scene, max = 160, { color = '#36e0ff', size = 0.3, stride = 2, fade = 'start' } = {}) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size, map: dotTexture(), vertexColors: true, transparent: true, depthWrite: false, depthTest: false, sizeAttenuation: true }));
  pts.frustumCulled = false; pts.renderOrder = 4; pts.visible = false;
  scene.add(pts);
  const cOk = new THREE.Color(color), cOut = new THREE.Color('#ff4d4d');
  return {
    obj: pts,
    // path: [[x, z, yIfFlying]], floorH: h(r), out: whether it leaves the stadium
    set(path, floorH, out, R) {
      let n = 0;
      for (let i = stride - 1; i < path.length && n < max; i += stride) {
        const [x, z, yo] = path[i];
        const r = Math.hypot(x, z);
        const y = yo ?? floorH(Math.min(r, R));
        pos[n * 3] = x; pos[n * 3 + 1] = y + 0.06; pos[n * 3 + 2] = z;
        const f = fade === 'end' ? 0.35 + 0.65 * (i / path.length) : 1 - 0.6 * (i / path.length);
        const c = (yo != null || r > R) ? cOut : cOk;
        col[n * 3] = c.r * f; col[n * 3 + 1] = c.g * f; col[n * 3 + 2] = c.b * f;
        n++;
      }
      geo.setDrawRange(0, n);
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      pts.visible = true;
    },
    hide() { pts.visible = false; },
  };
}
