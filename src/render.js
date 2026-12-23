import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { profile } from './shapes.js';
import { TIP_H } from './content/tips.js';

// Where a file the game loads at run time lives: its own path, unless the page that hosts the
// game maps it elsewhere (window.SPINFORGE_ASSETS = { 'assets/models/x.glb': 'https://...' }), as
// a host that keeps large binary files apart from the page does.
export const assetUrl = (path) => globalThis.SPINFORGE_ASSETS?.[path] ?? path;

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
  // (a host that can't serve .hdr files can map the studio to a tone-mapped image instead:
  // SPINFORGE_ASSETS['assets/hdri/studio.png'])
  const ldr = globalThis.SPINFORGE_ASSETS?.['assets/hdri/studio.png'];
  const studio = (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    if (ldr) hdr.colorSpace = THREE.SRGBColorSpace;
    const old = scene.environment;
    scene.environment = pmrem.fromEquirectangular(hdr).texture;
    old?.dispose(); hdr.dispose(); pmrem.dispose();
  };
  if (ldr) new THREE.TextureLoader().load(ldr, studio, undefined, () => pmrem.dispose());
  else new HDRLoader().load(assetUrl('assets/hdri/whiteStudio02/white_studio_02_1k.hdr'), studio, undefined, () => pmrem.dispose());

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
// a sculpted part's copy of a material, with its baked shading switched on
const toned = (m) => (m.userData.toned ??= Object.assign(m.clone(), { vertexColors: true }));
function castWheel(group, shape, R, n, spin, y0, h, { metal, dark }, windows = true, curl = 0, seat = false) {
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; group.add(m); return m; };
  add(sculptWheel(shape, R, n, spin, h + 0.012, R * 0.3, windows, curl, seat), toned(metal), y0 - 0.006);
  if (seat) return;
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
const RINGED_H = 0.085; // how tall a ringed wheel's band and fins stand
const WHEEL_H = 0.14; // a plain metal wheel's thickness (a real one is near a fifth of its width)
const CURL = 0.9; // how high (in wheel thicknesses) an upper-attack wheel's tips curl at upper 1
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
//   tone(rho, a): how bright the top is there (1 bare, less in grooves, pockets and windows,
//   where little light reaches): baked into vertex colours, so the material needs vertexColors
function sculptGeometry({ N = 240, rIn, ro, top, bottom, rhoTop = RHO_TOP, rhoBottom = RHO_BOTTOM, crease = 0.44, tone = null }) {
  const A = Array.from({ length: N }, (_, i) => (i / N) * Math.PI * 2);
  const R = A.map(ro);
  // the rows across the part follow the outline smoothed over a few degrees, and only the
  // edge itself follows every notch: small cuts in the rim stay cuts in the rim
  const k = Math.max(1, Math.round(N / 90));
  const Rs = R.map((_, i) => { let acc = 0; for (let j = -k; j <= k; j++) acc += R[(i + j + N) % N]; return acc / (2 * k + 1); });
  const at = (i, rho, y) => {
    const a = A[i], r = rho >= 1 ? R[i] : Math.min(R[i], rIn + rho * (Math.max(R[i], Rs[i]) - rIn));
    return [r * Math.cos(a), y, -r * Math.sin(a)];
  };
  // a grid over angle x rows, closed round the angle; flip turns its faces the other way
  const grid = (rows, point, flip, shade = null) => {
    const pos = [], col = [], idx = [], J = rows.length;
    for (let i = 0; i < N; i++) for (let j = 0; j < J; j++) {
      pos.push(...point(i, rows[j], j));
      const t = shade ? shade(rows[j], A[i]) : 1;
      col.push(t, t, t);
    }
    for (let i = 0; i < N; i++) {
      const i2 = (i + 1) % N;
      for (let j = 0; j < J - 1; j++) {
        const a = i * J + j, b = i2 * J + j, c = i * J + j + 1, d = i2 * J + j + 1;
        if (flip) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const topG = grid(rhoTop, (i, rho) => at(i, rho, top(rho, A[i])), false, tone);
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
  // (a near-round rim barely stands out anywhere: its ripples stay ripples). q follows the
  // outline smoothed over a few degrees, so small notches in an edge stay at the edge
  // instead of grooving the whole top
  const M = 720, sm = new Float32Array(M), k = 8;
  for (let i = 0; i < M; i++) {
    let acc = 0;
    for (let j = -k; j <= k; j++) acc += prof((((i + j) % M + M) % M) / M * Math.PI * 2);
    sm[i] = acc / (2 * k + 1);
  }
  const qs = (a) => sm[((Math.round((a / (Math.PI * 2)) * M) % M) + M) % M];
  return { ro: (a) => R * prof(a), q: (a) => (qs(a) - lo) / Math.max(hi - lo, 0.22) };
}
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lin = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
const bump = (x, a, b) => sm(a, (a + b) / 2, x) * (1 - sm((a + b) / 2, b, x));

// A metal fusion wheel (or a 4D core): a raised collar round the middle where the energy ring
// sits, an engraved groove, a top that rises and crowns toward each protrusion's tip (the
// weight is at the rim) with a ridge along its spine, and an edge bevelled top and bottom.
// curl (a wheel's `upper`): its protrusions curve up toward their tips, top and underside
// together, by as much
// seat: a plain wheel as it is cast, thick, with a recess round its middle that the energy
// ring sits down in, a steep wall rising out of it to a deck that carries the protrusions,
// and a stepped lip under its outer edge
function sculptWheel(shape, R, n, spin, h = 0.07, rIn = R * 0.3, windows = true, curl = 0, seat = false) {
  const { ro, q } = outlineFn(shape, R, n, spin);
  // windows cut down into the metal between the protrusions (six round a near-round rim);
  // a 4D core goes without, its frame sits over that part
  const deep = outlineDepth(shape) > 0.06;
  const W = deep && n <= 8 ? n : 6, off = deep && n <= 8 ? topU(shape) + 0.5 : 0.25, hw = deep ? 0.2 : 0.3;
  const window = (a, rho) => {
    const u = (((((spin > 0 ? -a : a) / (Math.PI * 2)) * W - off) % 1) + 1) % 1;
    const [w0, w1] = seat ? [0.64, 0.84] : [0.41, 0.77];
    return (1 - lin(hw - 0.025, hw, Math.abs(u - 0.5))) * lin(w0, w0 + 0.03, rho) * (1 - lin(w1 - 0.03, w1, rho)) * (deep ? 1 - lin(0.3, 0.45, q(a)) : 1);
  };
  // the upward curl: nothing at the root, rising ever faster toward each protrusion's tip
  const lift = (rho, a) => curl ? h * CURL * curl * Math.max(0, Math.min(1, q(a))) ** 1.3 * lin(0.45, 1, rho) ** 2 : 0;
  // a panel line engraved round each protrusion, following its outline in from the edge
  const line = (rho, a) => lin(0.2, 0.32, Math.min(1, q(a))) * bump(rho, 0.8, 0.86);
  if (seat) return sculptGeometry({
    N: 600, rIn, ro, rhoTop: [0, 0.1, 0.13, 0.2, 0.4, 0.5, 0.53, 0.58, 0.61, 0.64, 0.67, 0.72, 0.78, 0.81, 0.84, 0.87, 0.9, 0.95, 1],
    top: (rho, a) => {
      const k = Math.min(1, q(a));
      const surface = h * 0.42                           // the seat the energy ring sits in
        + h * 0.14 * (1 - lin(0.1, 0.13, rho))           // a raised hub round the shaft
        + h * 0.44 * lin(0.5, 0.56, rho)                 // the steep inner wall
        + h * 0.22 * k * lin(0.58, 0.88, rho)            // the deck climbing onto each protrusion
        + h * 0.08 * k ** 2 * bump(rho, 0.66, 0.94)      // a ridge along it
        - h * 0.1 * line(rho, a)                         // the panel line
        - h * 0.3 * lin(0.92, 1, rho);                   // the upper bevel
      const w = windows ? window(a, rho) : 0;
      return surface * (1 - w) + h * 0.2 * w + lift(rho, a);
    },
    tone: (rho, a) => 1 - 0.5 * (windows ? window(a, rho) : 0) - 0.45 * line(rho, a) - 0.25 * bump(rho, 0.5, 0.58),
    rhoBottom: [0, 0.5, 0.7, 0.74, 0.9, 1],
    bottom: (rho, a) => h * 0.16 * lin(0.7, 0.74, rho) + h * 0.22 * lin(0.9, 1, rho) + lift(rho, a), // the stepped lip, the lower bevel
  });
  return sculptGeometry({
    N: 600, rIn, ro, rhoTop: [0, 0.1, 0.19, 0.21, 0.26, 0.29, 0.32, 0.36, 0.41, 0.44, 0.5, 0.6, 0.68, 0.74, 0.77, 0.8, 0.83, 0.86, 0.9, 1],
    top: (rho, a) => {
      const k = Math.min(1, q(a));
      const surface = h * 0.68
        + h * 0.24 * (1 - lin(0.19, 0.21, rho))         // the collar: a crisp step
        - h * 0.1 * bump(rho, 0.26, 0.32)               // an engraved groove
        + h * 0.34 * k * lin(0.36, 0.84, rho)           // a ramp up to each heavy tip
        + h * 0.1 * k ** 2 * bump(rho, 0.5, 0.92)       // a ridge along each protrusion
        - h * 0.12 * line(rho, a)                       // the panel line
        - h * 0.28 * lin(0.9, 1, rho);                  // the upper bevel: one flat facet
      const w = windows ? window(a, rho) : 0;
      return surface * (1 - w) + h * 0.16 * w + lift(rho, a);  // (a window's floor)
    },
    tone: (rho, a) => 1 - 0.5 * (windows ? window(a, rho) : 0) - 0.45 * line(rho, a) - 0.35 * bump(rho, 0.26, 0.32),
    bottom: (rho, a) => h * 0.22 * lin(0.88, 1, rho) + lift(rho, a), // the lower bevel
  });
}
// Fins standing out from a ring (a ringed wheel, see buildRingedCore): each one crowned along
// its length, with a ridge down its middle and a groove either side of it, chamfered at the
// tip edge. Between fins the piece is just a sliver at the ring's edge, as low as `floor`.
function sculptFins(shape, R, n, spin, h, floor) {
  const { ro } = outlineFn(shape, R, n, spin);
  const rIn = R * 0.712;
  const on = (a) => lin(0.73, 0.76, ro(a) / R); // 1 on a fin, 0 between them
  return sculptGeometry({
    N: 720, rIn, ro,
    rhoTop: [0, 0.15, 0.3, 0.38, 0.45, 0.52, 0.6, 0.68, 0.8, 0.9, 1],
    top: (rho, a) => {
      const f = on(a);
      // a rounded, puffed cross-section: full in the middle, curling over to a thin edge
      const crown = Math.sqrt(Math.max(0, 1 - ((rho - 0.42) / 0.62) ** 2));
      const fin = h * (0.62 + 0.5 * crown)
        + h * 0.06 * bump(rho, 0.34, 0.5)                     // the ridge
        - h * 0.06 * bump(rho, 0.5, 0.62);                    // a groove beside it
      return floor + (fin - floor) * f;
    },
    tone: (rho, a) => 1 - on(a) * (0.35 * bump(rho, 0.5, 0.62) + 0.25 * lin(0.85, 1, rho)),
    bottom: (rho, a) => on(a) * h * 0.45 * lin(0.55, 1, rho) ** 1.6,   // curling up underneath too
  });
}
// A ringed core: a hub on three spokes, an outer band with a step cut into its top where the
// frame's ring nests, and fins standing out from the band. y = 0 is its underside.
function buildRingedCore(w, R, spin, h, { metal, dark }) {
  const g = new THREE.Group();
  const floor = h * 0.3;
  g.add(turned([[R * 0.17, 0], [R * 0.3, 0], [R * 0.3, h * 0.7], [R * 0.28, h * 0.78], [R * 0.17, h * 0.78]], metal, 48)); // hub
  const spoke = new THREE.BoxGeometry(R * 0.3, h * 0.55, R * 0.1);
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 3;
    const m = new THREE.Mesh(spoke, metal); m.castShadow = true;
    m.position.set(Math.cos(a) * R * 0.44, h * 0.3, -Math.sin(a) * R * 0.44); m.rotation.y = a; g.add(m);
  }
  // the band: full height inside, the step for the frame's ring outside
  g.add(turned([[R * 0.56, 0], [R * 0.72, 0], [R * 0.72, floor], [R * 0.655, floor], [R * 0.655, h * 0.92], [R * 0.64, h], [R * 0.575, h], [R * 0.56, h * 0.9]], metal, 96));
  const fins = new THREE.Mesh(sculptFins(w.core.shape, R, w.core.n, spin, h, floor), toned(metal));
  fins.castShadow = true; g.add(fins);
  return g;
}
// ...and its frame: a ring that fills that step, with fins of its own at the same height
function buildRingedFrame(w, R, spin, h, mat) {
  const g = new THREE.Group();
  const floor = h * 0.3;
  g.add(turned([[R * 0.66, floor], [R * 0.718, floor], [R * 0.718, h * 0.88], [R * 0.705, h], [R * 0.672, h], [R * 0.66, h * 0.92]], mat, 96));
  const fins = new THREE.Mesh(sculptFins(w.frame.shape, R, w.frame.n, spin, h, floor), toned(mat));
  fins.castShadow = true; g.add(fins);
  return g;
}

// A 4D frame: a band round the core, crowned toward its protrusions and bevelled both sides,
// centred on its own mid-plane so it can turn over in place.
// Each protrusion carries a raised crest out to its tip and, where it is broad, a pocket
// moulded into its deck to save weight, as a cast frame has.
function sculptFrame(shape, R, n, spin, h = 0.05, rIn = R * FRAME_IN) {
  const { ro, q } = outlineFn(shape, R, n, spin);
  return sculptGeometry({
    N: 360, rIn, ro,
    top: (rho, a) => {
      const k = Math.min(1, q(a));
      const surface = h * (0.34 + 0.2 * k * lin(0.2, 0.75, rho) - 0.18 * lin(0.86, 1, rho) + 0.08 * (1 - lin(0.1, 0.13, rho))
        + 0.22 * k ** 3 * bump(rho, 0.5, 0.96));                                    // the crest
      // a pocket in the broad part of each protrusion
      const pocket = lin(0.3, 0.38, k) * (1 - lin(0.62, 0.7, k)) * lin(0.3, 0.36, rho) * (1 - lin(0.66, 0.72, rho));
      return surface * (1 - pocket) + h * 0.12 * pocket;
    },
    tone: (rho, a) => { const k = Math.min(1, q(a)); return 1 - 0.45 * lin(0.3, 0.38, k) * (1 - lin(0.62, 0.7, k)) * lin(0.3, 0.36, rho) * (1 - lin(0.66, 0.72, rho)); },
    bottom: (rho) => -h * (0.5 - 0.22 * lin(0.86, 1, rho)),
    rhoTop: [0, 0.1, 0.13, 0.2, 0.3, 0.36, 0.45, 0.5, 0.58, 0.66, 0.72, 0.8, 0.86, 0.92, 0.96, 1], rhoBottom: [0, 0.5, 0.86, 1],
  });
}
// A clear energy ring, moulded like the real thing: a raised seat round its hole where the
// face bolt clamps it, a flat band, then swept lobes (a ramp out to a crisp tip, as the
// wheel's blades are), each with a rib down its spine and a window moulded through it on
// either side, and a chamfered edge all round. Fewer lobes stand out further.
function ringLobe(lobes) {
  const d = 0.24 * Math.min(1, Math.sqrt(4 / lobes));
  // u runs round one lobe: a long ramp out to the tip, then a short fall
  const r = (u) => 1 - d + d * (u < 0.72 ? Math.sin((u / 0.72) * Math.PI / 2) ** 1.3 : 1 - sm(0.72, 0.92, u));
  // how far round its lobe an angle is, and how far out that lobe stands there (0..1)
  // (mirrored, as the wheels' outlines are: the long sweep leads into the spin, the tip trails)
  return { r, d, u: (a, spin) => 1 - ((((spin > 0 ? -a : a) / (Math.PI * 2)) * lobes) % 1 + 1) % 1 };
}
function sculptRing(lobes, R, spin = 1) {
  const L = ringLobe(lobes);
  const ro = (a) => R * L.r(L.u(a, spin));
  const k = (a) => (L.r(L.u(a, spin)) - (1 - L.d)) / L.d; // 0 between lobes, 1 at a tip
  const H = 0.06;
  return sculptGeometry({
    N: 288, rIn: R * 0.36, ro,
    rhoTop: [0, 0.12, 0.15, 0.2, 0.3, 0.33, 0.36, 0.4, 0.5, 0.6, 0.7, 0.76, 0.8, 0.88, 0.93, 1],
    top: (rho, a) => {
      const q = k(a), u = L.u(a, spin);
      // windows: on the lobe, either side of its spine, a slot through to a thin floor
      const side = Math.abs(u - 0.5);
      const win = q > 0.35 ? lin(0.33, 0.36, rho) * (1 - lin(0.73, 0.76, rho)) * lin(0.07, 0.1, side) * (1 - lin(0.24, 0.27, side)) * lin(0.35, 0.5, q) : 0;
      const surface = H
        + 0.016 * (1 - lin(0.12, 0.15, rho))                  // the bolt's seat
        - 0.012 * lin(0.3, 0.5, rho)                          // falling away to the lobes
        + 0.012 * q * Math.max(0, 1 - side / 0.07) * lin(0.33, 0.6, rho) * (1 - lin(0.85, 0.95, rho)) // the rib
        - 0.02 * lin(0.88, 1, rho);                           // the chamfer
      return surface * (1 - win) + 0.012 * win;
    },
    bottom: (rho) => 0.008 * lin(0.9, 1, rho),
  });
}

// A face bolt: a hexagonal head with chamfered edges on a round flange, its emblem set in a
// recess ringed by a raised lip. Sits with its underside at y = 0.
function buildBolt(tex, { metal, dark }) {
  const g = new THREE.Group();
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = true; g.add(m); return m; };
  // the flange that clamps the energy ring
  add(new THREE.CylinderGeometry(0.17, 0.178, 0.018, 40), dark, 0.009);
  // the head: a hexagon with rounded corners, chamfered top and bottom, a round hole for
  // the recess
  const hex = new THREE.Shape();
  const Rh = 0.162, cr = 0.03;
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2 + Math.PI / 6, a1 = ((i + 1) / 6) * Math.PI * 2 + Math.PI / 6;
    const p0 = [Math.cos(a0) * Rh, Math.sin(a0) * Rh], p1 = [Math.cos(a1) * Rh, Math.sin(a1) * Rh];
    const t = cr / (Rh * 1.0);
    const s0 = [p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t], e0 = [p1[0] - (p1[0] - p0[0]) * t, p1[1] - (p1[1] - p0[1]) * t];
    if (i === 0) hex.moveTo(...s0); else hex.quadraticCurveTo(p0[0], p0[1], ...s0);
    hex.lineTo(...e0);
    if (i === 5) { const a2 = Math.PI / 6, p2 = [Math.cos(a2) * Rh, Math.sin(a2) * Rh], n0 = [p1[0] + (Math.cos(Math.PI / 3 + Math.PI / 6) * Rh - p1[0]) * t, p1[1] + (Math.sin(Math.PI / 3 + Math.PI / 6) * Rh - p1[1]) * t]; hex.quadraticCurveTo(p2[0], p2[1], ...n0); }
  }
  const hole = new THREE.Path(); hole.absarc(0, 0, 0.112, 0, Math.PI * 2, true); hex.holes.push(hole);
  const head = new THREE.ExtrudeGeometry(hex, { depth: 0.046, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 4 });
  head.rotateX(-Math.PI / 2);
  add(head, metal, 0.03);
  // the recess: its floor carries the emblem, a little below the head's top
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.112, 0.06, 40, 1, false), [dark, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35, metalness: 0.3 }), dark]);
  floor.position.y = 0.048; g.add(floor);
  return g;
}

// A spin track, as the real part is moulded. From the bottom up:
//  - a bayonet socket the tip locks into: a sleeve over the top of the tip with an L-shaped
//    slot, the tip's lug showing in it
//  - a body that depends on its height: a low chamfered collar (85), a stepped collar
//    (100-110), a fluted pillar (120-135), a six-ribbed column (140-150) or a truss tower
//    (the tallest), so the height is plain to see
//  - a chamfered grip collar with eight ribs, and two locking tabs that key into the wheel
// y = 0 is the top of the tip (TIP_H), th the top of the track.
function buildTrack(th, height, plastic, dark, tipMat, vh = false) {
  const g = new THREE.Group();
  const add = (m) => { m.castShadow = true; g.add(m); return m; };
  const box = (w, h, d, mat, x, y, z, ry = 0) => { const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat)); m.position.set(x, y, z); m.rotation.y = ry; return m; };
  // the bayonet socket, reaching down over the tip
  const S = 0.034;
  add(turned([[0.118, -S], [0.136, -S], [0.142, -S + 0.006], [0.142, 0.03], [0.128, 0.042], [0.118, 0.042]], plastic, 48));
  for (let k = 0; k < 2; k++) {
    const a = k * Math.PI + 0.6;
    const cx = Math.cos(a) * 0.141, cz = -Math.sin(a) * 0.141;
    box(0.012, 0.026, 0.014, dark, cx, -S + 0.016, cz, a);                                // the slot's upright
    box(0.012, 0.01, 0.05, dark, Math.cos(a - 0.12) * 0.141, -S + 0.027, -Math.sin(a - 0.12) * 0.141, a - 0.12); // and its turn
    box(0.014, 0.008, 0.02, tipMat, Math.cos(a - 0.2) * 0.143, -S + 0.027, -Math.sin(a - 0.2) * 0.143, a - 0.2); // the tip's lug, locked in
  }
  // the body
  const top = th - 0.05; // where the grip collar starts
  const body = vh ? 'risers' : height <= 90 ? 'collar' : height <= 112 ? 'stepped' : height <= 136 ? 'fluted' : height <= 160 ? 'column' : 'truss';
  if (body === 'risers') {
    // VH: a base track 100 high with risers (20 each) stacked between it and the grip collar,
    // as its blueprint is: each a chamfered ring with grip grooves, keyed onto the one below
    const base = trackH(100) - 0.05, rh = trackH(20);
    add(turned([[0.001, 0.042], [0.128, 0.042], [0.128, base * 0.55], [0.15, base * 0.55 + 0.012], [0.15, base], [0.001, base]], plastic, 48));
    const n = Math.round((top - base) / rh);
    const groove = new THREE.BoxGeometry(0.012, rh * 0.5, 0.02);
    for (let i = 0; i < n; i++) {
      const y0 = base + i * rh;
      add(turned([[0.001, y0], [0.15, y0], [0.162, y0 + rh * 0.2], [0.162, y0 + rh * 0.8], [0.15, y0 + rh], [0.001, y0 + rh]], plastic, 48));
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * Math.PI * 2;
        const m = add(new THREE.Mesh(groove, dark)); m.position.set(Math.cos(a) * 0.16, y0 + rh / 2, -Math.sin(a) * 0.16); m.rotation.y = a;
      }
    }
  } else if (body === 'collar' || body === 'stepped') {
    const mid = body === 'stepped' ? [[0.128, 0.042], [0.128, top * 0.55], [0.15, top * 0.55 + 0.012], [0.15, top]] : [[0.13, 0.042], [0.13, top]];
    add(turned([[0.001, 0.042], ...mid, [0.001, top]], plastic, 48));
  } else if (body === 'fluted' || body === 'column') {
    const r = body === 'column' ? 0.124 : 0.12, n = body === 'column' ? 6 : 12;
    add(turned([[0.001, 0.042], [0.13, 0.042], [r, 0.055], [r, top - 0.012], [0.14, top], [0.001, top]], plastic, 48));
    const rib = new THREE.BoxGeometry(body === 'column' ? 0.026 : 0.012, top - 0.07, body === 'column' ? 0.03 : 0.014);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const m = add(new THREE.Mesh(rib, plastic)); m.position.set(Math.cos(a) * r, 0.042 + (top - 0.042) / 2, -Math.sin(a) * r); m.rotation.y = a;
    }
  } else {
    // a truss tower: a waisted core inside eight struts that cross between two rings
    add(turned([[0.001, 0.042], [0.13, 0.042], [0.08, top * 0.5], [0.13, top], [0.001, top]], plastic, 48));
    add(turned([[0.122, top * 0.48], [0.14, top * 0.48], [0.14, top * 0.52], [0.122, top * 0.52]], plastic, 48));
    const len = Math.hypot(top - 0.05, 0.08);
    const strut = new THREE.BoxGeometry(0.016, len, 0.016);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, lean = (k % 2 ? 1 : -1) * Math.atan2(0.08, top - 0.05);
      const holder = new THREE.Group(); holder.rotation.y = a; g.add(holder);
      const m = new THREE.Mesh(strut, plastic); m.castShadow = true;
      m.position.set(0.132, 0.042 + (top - 0.042) / 2, 0); m.rotation.x = lean; holder.add(m);
    }
  }
  // the grip collar: chamfered top and bottom, eight ribs round it
  add(turned([[0.001, top], [0.15, top], [0.162, top + 0.01], [0.162, th - 0.012], [0.15, th], [0.001, th]], plastic, 48));
  const rib = new THREE.BoxGeometry(0.016, 0.03, 0.024);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    const m = add(new THREE.Mesh(rib, plastic)); m.position.set(Math.cos(a) * 0.166, top + 0.025, -Math.sin(a) * 0.166); m.rotation.y = a;
  }
  // two locking tabs, keyed into the wheel above
  for (let k = 0; k < 2; k++) {
    const a = k * Math.PI + Math.PI / 2;
    box(0.04, 0.026, 0.024, plastic, Math.cos(a) * 0.12, th + 0.006, -Math.sin(a) * 0.12, a);
  }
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
    else if (p.swirl) {
      // n ridges round a band, each leaning round it: they curve the way the tip spins
      const [r, h, n, twist] = p.swirl;
      m = new THREE.Group();
      const geo = new THREE.BoxGeometry(0.012, h / Math.cos(twist), 0.018);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const holder = new THREE.Group(); holder.rotation.y = -a;
        const rib = new THREE.Mesh(geo, mat); rib.position.x = r; rib.rotation.x = twist; holder.add(rib);
        m.add(holder);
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
// A part turned on a lathe from (radius, height) points, with crisp edges where its outline
// turns sharply.
function turned(pts, mat, seg = 48) {
  const lathe = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const m = new THREE.Mesh(toCreasedNormals(lathe, 0.5), mat); lathe.dispose();
  m.castShadow = true;
  return m;
}
// n arc-shaped slots (kidney cut-outs) as dark recesses lying on a surface at height y
function slotRing(ri, ro, n, arc, y, mat, a0 = 0) {
  const g = new THREE.Group();
  const rm = (ri + ro) / 2, rw = (ro - ri) / 2, len = arc * Math.PI * 2 - (2 * rw) / rm;
  for (let i = 0; i < n; i++) {
    const c = (i / n) * Math.PI * 2 + a0;
    const s = new THREE.Shape();
    s.absarc(0, 0, ro, c - len / 2, c + len / 2, false);
    s.absarc(Math.cos(c + len / 2) * rm, Math.sin(c + len / 2) * rm, rw, c + len / 2, c + len / 2 + Math.PI, false);
    s.absarc(0, 0, ri, c + len / 2, c - len / 2, true);
    s.absarc(Math.cos(c - len / 2) * rm, Math.sin(c - len / 2) * rm, rw, c - len / 2 + Math.PI, c - len / 2 + Math.PI * 2, false);
    const geo = new THREE.ShapeGeometry(s, 8).rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m);
  }
  return g;
}

// How each kind of track extra is drawn (see content/tracks.js). Each gets the spinning
// group to add to, the extra's entry, and the track height and materials.
// holes and slots through a part: matte and dark, so they read as openings
const HOLE = new THREE.MeshStandardMaterial({ color: '#0d1016', roughness: 0.95, metalness: 0 });
const RUBBER = new THREE.MeshStandardMaterial({ color: '#1c1c1f', roughness: 0.92, metalness: 0 });
const POM = new THREE.MeshStandardMaterial({ color: '#e8e4da', roughness: 0.55, metalness: 0 });

export const TRACK_EXTRAS = {
  wings(spinner, ex, { th, plastic, darkMetal }) {
    // flat, swept fins radiating from a ring high on the track, each with a triangular
    // window, their tips turned down a little
    const fin = new THREE.Shape();
    fin.moveTo(0.12, -0.085); fin.lineTo(0.29, -0.04); fin.quadraticCurveTo(0.325, -0.03, 0.31, 0.0); fin.lineTo(0.2, 0.075); fin.lineTo(0.12, 0.085); fin.closePath();
    const hole = new THREE.Path();
    hole.moveTo(0.165, -0.05); hole.lineTo(0.265, -0.026); hole.lineTo(0.19, 0.045); hole.closePath();
    fin.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(fin, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 });
    geo.rotateX(-Math.PI / 2); geo.translate(0, -0.015, 0);
    const y = TIP_H + th - 0.075;
    spinner.add(turned([[0.13, y - 0.02], [0.15, y - 0.02], [0.15, y + 0.02], [0.13, y + 0.02]], plastic, 40));
    for (let i = 0; i < ex.n; i++) {
      const holder = new THREE.Group(); holder.rotation.y = (i / ex.n) * Math.PI * 2; holder.position.y = y;
      const w = new THREE.Mesh(geo, plastic); w.castShadow = true; w.rotation.z = -0.08; holder.add(w);
      spinner.add(holder);
    }
  },
  disc(spinner, ex, { th, plastic, darkMetal }) {
    // a defense saucer: a hub, a flat deck with a ring of slots, and a rim bevelled at 25
    // degrees underneath
    const r = ex.r, h = ex.h ?? 0.04;
    const d = turned([[0.14, -h * 0.5], [r - 0.07, -h * 0.5], [r - 0.01, -h * 0.05], [r, h * 0.2], [r - 0.012, h * 0.5],
      [0.2, h * 0.5], [0.19, h * 0.75], [0.15, h * 0.75], [0.14, h * 0.5]], plastic, 72);
    d.position.y = TIP_H + th * 0.62;
    spinner.add(d);
    spinner.add(slotRing(0.21, r - 0.04, 6, 0.1, d.position.y + h * 0.51, HOLE));
  },
  boost(spinner, ex, { th, plastic, darkMetal }) {
    // a flywheel: a thick outer rim (the weight) joined to the hub by six spokes, with
    // windows between them
    const r = ex.r * 1.12, y = TIP_H + th * 0.5;
    for (const pts of [[[r * 0.78, -0.045], [r, -0.04], [r, 0.035], [r * 0.97, 0.045], [r * 0.8, 0.045], [r * 0.78, 0.035]], [[0.13, -0.03], [0.19, -0.03], [0.19, 0.03], [0.13, 0.03]]]) {
      const m = turned(pts, plastic, 72); m.position.y = y; spinner.add(m);
    }
    const spoke = new THREE.BoxGeometry(r * 0.62, 0.05, 0.04);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const m = new THREE.Mesh(spoke, plastic); m.castShadow = true;
      m.position.set(Math.cos(a) * r * 0.48, y, -Math.sin(a) * r * 0.48); m.rotation.y = a;
      spinner.add(m);
      const wgt = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 14), darkMetal);
      wgt.position.set(Math.cos(a + Math.PI / 6) * r * 0.89, y + 0.05, -Math.sin(a + Math.PI / 6) * r * 0.89);
      spinner.add(wgt);
    }
  },
  band(spinner, ex, { th, plastic }) {
    // a rubber band, rounded on the outside, in a groove round a plastic carrier ring
    const y = TIP_H + th * 0.59, r = ex.r;
    spinner.add(turned([[0.13, y - 0.028], [r * 0.83, y - 0.028], [r * 0.83, y + 0.028], [0.13, y + 0.028]], plastic, 48));
    spinner.add(turned([[r * 0.76, y - 0.03], [r * 0.9, y - 0.038], [r, y - 0.02], [r, y + 0.02], [r * 0.9, y + 0.038], [r * 0.76, y + 0.03]], RUBBER, 64));
  },
  race(spinner, ex, { th, plastic, metal }) {
    // a closed ring housing round the track, four steel balls showing through sight windows
    const y = TIP_H + th * 0.59, r = ex.r, ro = r * 1.26;
    spinner.add(turned([[0.13, y - 0.042], [ro * 0.96, y - 0.042], [ro, y - 0.03], [ro, y + 0.03], [ro * 0.96, y + 0.042], [0.13, y + 0.042]], plastic, 64));
    spinner.add(slotRing(r * 0.9, r * 1.1, 4, 0.1, y + 0.043, HOLE));
    const ball = new THREE.SphereGeometry(r * 0.13, 16, 10);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4 + 0.125) * Math.PI * 2 + 0.05 * Math.PI * 2;
      const m = new THREE.Mesh(ball, metal); m.position.set(Math.cos(a) * r, y + 0.03, -Math.sin(a) * r); spinner.add(m);
    }
  },
  skid(spinner, ex, { th, plastic }) {
    // a ring or disc low on the track: a free ring in off-white POM on a thin hub, or a fixed
    // disc moulded with the track, its rim rounded where it scrapes the floor
    const y = TIP_H + th * ex.at, r = ex.r;
    if (ex.free) {
      const d = turned([[0.13, -0.016], [0.16, -0.02], [r * 0.82, -0.02], [r, -0.006], [r, 0.008], [r * 0.95, 0.018], [0.13, 0.018]], POM, 72);
      d.position.y = y; spinner.add(d);
      spinner.add(slotRing(r * 0.6, r * 0.78, 4, 0.12, y + 0.019, HOLE));
    } else {
      const d = turned([[0.13, -0.022], [r * 0.7, -0.022], [r - 0.012, -0.014], [r, 0.0], [r - 0.01, 0.016], [0.13, 0.02]], plastic, 72);
      d.position.y = y; spinner.add(d);
      spinner.add(slotRing(r * 0.55, r * 0.72, 6, 0.1, y + 0.021, HOLE));
    }
  },
  freedisc(spinner, ex, { th }) {
    // a wide off-white disc with three slots, a free fit on the track (it turns on its own)
    const y = TIP_H + th * 0.56, r = ex.r;
    const d = turned([[0.14, -0.026], [r * 0.64, -0.026], [r, -0.004], [r, 0.012], [r * 0.95, 0.024], [0.14, 0.024]], POM, 72);
    d.position.y = y;
    spinner.add(d);
    spinner.add(slotRing(r * 0.67, r * 0.78, 3, 0.11, y + 0.025, HOLE));
  },
  armor(spinner, ex, { th, plastic, darkMetal }) {
    // armour: a thick skirt just under the wheel, n heavy plates hung from it, each sloping down
    // and out (so a ramp from below meets a down-slope), bolted on, with a dark gap between them
    const y = TIP_H + th * ex.at, r = ex.r;
    spinner.add(turned([[0.13, y - 0.03], [r * 0.6, y - 0.03], [r * 0.66, y], [r * 0.6, y + 0.03], [0.13, y + 0.03]], plastic, 72));
    const n = ex.n, gap = 0.05, span = (Math.PI * 2) / n - gap;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + gap / 2;
      // one plate: a sloped band from (r * 0.58, top) down to (r, lower), turned through its arc
      const plate = new THREE.LatheGeometry([[r * 0.56, y + 0.028], [r * 0.62, y + 0.03], [r * 0.98, y - 0.03], [r, y - 0.05], [r * 0.95, y - 0.058], [r * 0.58, y - 0.012]].map(([x, z]) => new THREE.Vector2(x, z)), 10, a0, span);
      const m = new THREE.Mesh(toCreasedNormals(plate, 0.5), plastic); m.castShadow = true; spinner.add(m);
      // two bolt heads on each plate
      for (const f of [0.3, 0.7]) {
        const ba = a0 + span * f, br = r * 0.78;
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 10), darkMetal);
        b.position.set(Math.sin(ba) * br, y + 0.012, Math.cos(ba) * br); spinner.add(b);
      }
    }
  },
  claws(spinner, ex, { th, plastic, darkMetal }) {
    // counter-claws: three chunky blocks standing out round a ring high on the track,
    // chamfered all round, each with a hole through it
    const y = TIP_H + th - 0.09;
    spinner.add(turned([[0.12, y - 0.05], [0.18, y - 0.05], [0.18, y + 0.05], [0.12, y + 0.05]], plastic, 48));
    const blk = new THREE.Shape();
    blk.moveTo(-0.045, 0); blk.lineTo(0.045, 0); blk.lineTo(0.045, 0.11); blk.lineTo(-0.045, 0.11); blk.closePath();
    const geo = new THREE.ExtrudeGeometry(blk, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 1 });
    geo.translate(0, -0.055, -0.035);
    const hole = new THREE.CylinderGeometry(0.018, 0.018, 0.1, 16);
    for (let i = 0; i < ex.n; i++) {
      const holder = new THREE.Group(); holder.rotation.y = (i / ex.n) * Math.PI * 2 + 0.5; holder.position.y = y;
      const c = new THREE.Mesh(geo, plastic); c.castShadow = true; c.rotation.y = Math.PI / 2; c.position.x = 0.27; holder.add(c);
      const h = new THREE.Mesh(hole, HOLE); h.rotation.z = Math.PI / 2; h.position.set(0.27, -0.01, 0); h.scale.set(1, 0.9, 1); holder.add(h);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.07, 0.06), plastic); arm.position.set(0.19, 0, 0); holder.add(arm);
      spinner.add(holder);
    }
  },
};

// Wheels and energy rings modelled in Blender (a part's `model` in content/): each loads once, at
// startup. Until it has (or if it can't), the wheel is drawn from its outline as usual.
const MODELS = new Map();
// a modelled energy ring's boss (1.6 mm, the depth it drops into the wheel's bore) in world units
const RING_BOSS = 1.6 * (0.58 / 25) * 0.4;
export async function loadModels(wheels, onLoad) {
  if (!wheels.some((w) => w.model)) return;
  // the loader comes in its own file, after the game has started
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([
    import('three/examples/jsm/loaders/GLTFLoader.js'), import('three/examples/jsm/libs/meshopt_decoder.module.js')]);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // (resolves once every model has loaded or failed; the game doesn't wait for it, the part viewer does)
  const pending = [];
  for (const w of wheels) {
    if (!w.model || MODELS.has(w.model.url)) continue;
    MODELS.set(w.model.url, null);
    pending.push(new Promise((done) => loader.load(assetUrl(w.model.url), (g) => { MODELS.set(w.model.url, g.scene); onLoad?.(w); done(); },
      undefined, () => { console.warn(`wheel ${w.id}: its model didn't load, so it's drawn from its outline`); done(); })));
  }
  await Promise.all(pending);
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
  // clear coloured plastic, with a glossy coat
  const ringMat = new THREE.MeshPhysicalMaterial({ color: ringColor, roughness: 0.3, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, opacity: 0.82, emissive: ringColor, emissiveIntensity: 0.12 });
  const look = parts.tip.look;
  const tipMat = new THREE.MeshStandardMaterial({ color: paint.tip ?? look.color ?? '#dfe3ea', roughness: look.rough ?? 0.35, metalness: 0.2 });

  // tip, built from its look in content/tips.js
  // a second colour, for a part set into the tip in another material (a rubber insert)
  const accent = look.accent ? new THREE.MeshStandardMaterial({ color: look.accent, roughness: look.accentRough ?? 0.85, metalness: 0 }) : tipMat;
  const tipMesh = buildTip(look, { tip: tipMat, metal, dark: darkMetal, accent }, parts.tip.setting);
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
  // smoky, see-through moulded plastic, as real tracks are
  const trackMat = new THREE.MeshPhysicalMaterial({ color: paint.plastic ?? '#3a4150', roughness: 0.35, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.25, transparent: true, opacity: 0.9 });
  const track = buildTrack(th, parts.track.height, trackMat, darkMetal, tipMat, !!parts.track.vh);
  track.position.y = TIP_H;
  spinner.add(track);
  for (const ex of parts.track.extras ?? []) {
    const make = TRACK_EXTRAS[ex.kind];
    if (make) make(spinner, ex, { th, plastic: trackMat, darkMetal, metal });
    else console.warn(`track ${parts.track.id}: no drawing for extra "${ex.kind}"`);
  }

  // fusion wheel. A 4D wheel is a core with its own protrusions and a metal frame that sits
  // on it. Modes don't swap parts: the frame is set on the core turned round or turned
  // over, so what you see is the same two pieces arranged another way.
  const y0 = TIP_H + th;
  let frame = null;
  const R = parts.wheel.radius, rim = stats.rim;
  const model = parts.wheel.model && MODELS.get(parts.wheel.model.url);
  // a model's own materials, by name: the top's metals, a frame's colour, rubber, plastic
  const rubberMat = new THREE.MeshStandardMaterial({ color: '#25222b', roughness: 0.95, metalness: 0 });
  const plasticMat = new THREE.MeshPhysicalMaterial({ color: parts.wheel.frame?.color ?? '#f0b429', roughness: 0.35, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.2 });
  if (parts.wheel.is4D) {
    const w = parts.wheel;
    // the frame in a warmer metal so it reads as its own piece (on a ringed wheel, only just)
    const frameColor = paint.frame ?? (parts.wheel.ringed ? '#dcd6ca' : '#e9dcc4');
    const frameMat = new THREE.MeshStandardMaterial({ color: frameColor, metalness: 1, roughness: 0.18 });
    if (model) {
      // the Blender model's core, with the top's own metals (one object, or several: a base and its rubber)
      const core = new THREE.Group();
      for (const name of [].concat(w.model.core)) core.add(modelPiece(model, name, { Metal: metal, Dark: darkMetal, Frame: frameMat, Rubber: rubberMat, Plastic: plasticMat }));
      core.position.y = y0 + (w.model.y ?? 0);
      spinner.add(core);
    } else if (w.ringed) {
      const core = buildRingedCore(w, R, stats.spin, RINGED_H, { metal, dark: darkMetal });
      core.position.y = y0 - 0.006;
      spinner.add(core);
    } else {
      castWheel(spinner, w.core.shape, R, w.core.n, stats.spin, y0, w.core.h ?? 0.06, { metal, dark: darkMetal }, !!w.core.windows);
    }
    // the coloured centre, and a small inner casting
    // (on a modelled wheel, a smaller one sitting on its raised tier)
    // a turned hub in the wheel's colour, stepped and chamfered, under the energy ring
    const hr = R * (model ? 0.4 : w.ringed ? 0.36 : 0.52);
    const pc = model ? new THREE.Group() : turned([[0.1, 0], [hr - 0.012, 0], [hr, 0.012], [hr, 0.05], [hr - 0.014, 0.064], [hr * 0.8, 0.064], [hr * 0.78, 0.075], [0.1, 0.075]],
      new THREE.MeshStandardMaterial({ color: paint.hub ?? w.hub ?? '#1f6fe0', roughness: 0.35, metalness: 0.4 }), 64);
    pc.position.y = y0 + (model ? 0.085 : w.ringed ? 0.0 : w.frame.inline ? 0.035 : 0.07);
    spinner.add(pc);
    if (!model && !w.ringed) {
      const inner = new THREE.Mesh(wheelGeometry('teeth', R * 0.48, w.core.n, stats.spin, 0.04, 0), darkMetal);
      inner.position.y = y0 + (w.frame.inline ? 0.065 : 0.1);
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
      // (a plastic frame keeps its own colour: the model's Plastic material)
      // a frame that turns and turns over (no spring-out pieces): its pieces, centred on the
      // frame's mid-height, go in the flipper whole
      for (const name of w.model.frame ?? []) flipper.add(modelPiece(model, name, { Metal: metal, Dark: darkMetal, Frame: frameMat, Rubber: rubberMat, Plastic: plasticMat }));
      (w.model.blades ?? []).forEach((name, k) => {
        const b = modelPiece(model, name, { Metal: metal, Dark: darkMetal, Frame: frameMat, Plastic: plasticMat, Rubber: rubberMat });
        const a = w.model.dirs ? (w.model.dirs[k] * Math.PI) / 180 : ((k + 0.5) / w.frame.n) * Math.PI * 2;
        blades.push({ b, dx: Math.cos(a), dz: -Math.sin(a) });
        flipper.add(b);
      });
    } else if (w.ringed) {
      flipper.add(buildRingedFrame(w, R, stats.spin, RINGED_H, frameMat));
    } else if (w.frame.rubber) {
      // rubber pads moulded onto a thin metal ring
      const rubber = new THREE.MeshStandardMaterial({ color: '#25222b', roughness: 0.95, metalness: 0 });
      const pads = new THREE.Mesh(sculptFrame(w.frame.shape, R, w.frame.n, stats.spin, 0.05), toned(rubber));
      pads.castShadow = true; flipper.add(pads);
      const band = new THREE.Mesh(frameGeometry('ring', R * 0.78, 12, stats.spin, 0.072, R * FRAME_IN), frameMat);
      flipper.add(band);
    } else if (w.frame.slide) {
      // pieces that slide out of slots in the core's sides: as thick as the core's middle,
      // in metal or in coloured plastic
      const mat = w.frame.plastic ? new THREE.MeshPhysicalMaterial({ color: w.frame.color ?? '#f0b429', roughness: 0.35, metalness: 0, clearcoat: 0.8, clearcoatRoughness: 0.2 }) : frameMat;
      const band = new THREE.Mesh(sculptFrame(w.frame.shape, R, w.frame.n, stats.spin, (w.core.h ?? 0.06) * 0.55, R * 0.5), toned(mat));
      band.castShadow = true; flipper.add(band);
    } else {
      // an inline frame is as thick as the core's band it sits in
      const band = new THREE.Mesh(sculptFrame(w.frame.shape, R, w.frame.n, stats.spin, w.frame.inline ? 0.064 : 0.05), toned(frameMat));
      band.castShadow = true; flipper.add(band);
    }
    // a raised stud on top of each of the frame's protrusions: which way up the frame sits
    // is plain to see, since turned over the studs are underneath
    if (!w.frame.slide && !w.frame.inline && !model) {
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
    // an inline frame sits in the core's own plane, its blades in one row with the core's
    const frameY = model ? y0 + (parts.mode?.frameY ?? w.model.y ?? 0) : w.ringed ? y0 - 0.006 : w.frame.slide ? y0 + (w.core.h ?? 0.06) * 0.5 : w.frame.inline ? y0 + 0.03 : y0 + 0.085;
    frame.userData.pose = (rot, flipAngle, lift = 0) => {
      frame.rotation.y = -stats.spin * rot;
      flipper.rotation.x = flipAngle;
      frame.position.y = frameY + lift;
    };
    frame.userData.pose(rim.rot, rim.flip ? Math.PI : 0);
    frame.userData.slide = !!w.frame.slide;
    if (w.pop) {
      // spring-out pieces: drawn at their tucked-in size until they spring out (k 0..1)
      // (a reverse pop starts out and draws in: k counts the other way)
      const kk = w.pop.reverse ? (k) => 1 - k : (k) => k;
      frame.userData.setOut = model
        ? (k) => { const d = -(1 - kk(k)) * (w.model.slide ?? (1 - w.pop.tucked) * R); for (const { b, dx, dz } of blades) b.position.set(dx * d, 0, dz * d); }
        : (k) => { const sc = w.pop.tucked + (1 - w.pop.tucked) * kk(k); flipper.scale.set(sc, 1, sc); };
      frame.userData.setOut(0);
    }
    spinner.add(frame);
  } else {
    if (model) {
      // a single wheel modelled in Blender from its blueprint
      const wheel = modelPiece(model, parts.wheel.model.core, { Metal: metal, Dark: darkMetal, Rubber: rubberMat, Plastic: plasticMat });
      wheel.position.y = y0;
      spinner.add(wheel);
    } else {
      castWheel(spinner, rim.shape, R, rim.n, stats.spin, y0, WHEEL_H, { metal, dark: darkMetal }, true, stats.upper ?? 0, true);
    }
  }

  // energy ring + face bolt
  // (a 4D wheel's frame on top of its core lifts the ring; one set in the core's plane doesn't)
  // (on a modelled wheel the energy ring sits down into its hub, a little below the top of the stack)
  const modelTop = model ? (parts.mode?.top ?? parts.wheel.model.top) : null;
  // a wheel drawn with its ring nested (a thin deck in a cup wall) says where the ring's body rests:
  // its `seat` (per mode on a 4D wheel). A modelled ring's boss hangs RING_BOSS below its body, into the bore.
  const seat = model ? (parts.mode?.seat ?? parts.wheel.model.seat) : null;
  const ringSeated = seat != null && parts.ring.model && !parts.wheel.ringed;
  const ringY = y0 + (seat != null ? (parts.wheel.is4D ? parts.wheel.model.y ?? 0 : 0) + seat - (ringSeated ? RING_BOSS : 0) : modelTop != null ? modelTop * 0.7 : parts.wheel.ringed ? 0.07 : parts.wheel.is4D && !parts.wheel.frame.inline ? 0.16 : parts.wheel.is4D ? 0.125 : (WHEEL_H + 0.012) * 0.42 - 0.006);
  // (a ringed wheel's energy ring sits inside its band, leaving the metal ring to show)
  // an energy ring modelled in Blender from its blueprint (its `model`), once loaded; else sculpted
  const ringModel = parts.ring.model && !parts.wheel.ringed ? MODELS.get(parts.ring.model.url) : null;
  const ring = ringModel
    ? modelPiece(ringModel, parts.ring.model.object ?? 'Ring', { Ring: toned(ringMat), Metal: toned(ringMat) })
    : new THREE.Mesh(sculptRing(parts.ring.lobes, parts.wheel.ringed ? parts.wheel.radius * 0.6 : 0.42, stats.spin), toned(ringMat));
  // a ring's inlay: its second colour, set flush into its face (content/rings.js `inlay`)
  const inlay = parts.ring.inlay && ringModel?.getObjectByName('Inlay');
  if (inlay) {
    const ic = new THREE.Color(parts.ring.inlay);
    const inlayMat = new THREE.MeshPhysicalMaterial({ color: ic, roughness: 0.25, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08, emissive: ic, emissiveIntensity: 0.1 });
    ring.add(modelPiece(ringModel, 'Inlay', { Inlay: toned(inlayMat) }));
  }
  // (modelled for its own spin direction: mirrored onto a top that spins the other way)
  if (ringModel && (parts.ring.spin ?? 1) !== stats.spin) ring.scale.z = -1;
  ring.position.y = ringY;
  spinner.add(ring);
  const boltTex = emblemTexture(parts.bolt);
  const bolt = buildBolt(boltTex, { metal, dark: darkMetal });
  bolt.position.y = ringY + 0.072;
  spinner.add(bolt);

  // motion blur disc (does not spin)
  BLUR_TEX ??= blurTexture();
  const blur = new THREE.Mesh(new THREE.CircleGeometry(stats.radius * 1.08, 48), new THREE.MeshBasicMaterial({ map: BLUR_TEX, color: ringColor.clone().lerp(new THREE.Color('#ffffff'), 0.5), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  blur.rotation.x = -Math.PI / 2; blur.position.y = y0 + 0.1;
  tilt.add(blur);

  tipMesh.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { root, tilt, spinner, blur, tipMesh, frame, height: ringY + 0.16, y0 };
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
