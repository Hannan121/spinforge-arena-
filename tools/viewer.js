// The part viewer (see viewer.html): one build, three views, each its own renderer.
// URL parameters name the parts as a build does (bolt, ring, wheel, mode, track, tip, paint);
// `views` picks which to draw (top, side, three), `size` their size in pixels.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { createTop } from '../src/physics.js';
import { buildTop, loadModels } from '../src/render.js';
import { DEFAULT_BUILD, WHEELS, RINGS } from '../src/parts.js';

const q = new URLSearchParams(location.search);
const build = { ...DEFAULT_BUILD };
for (const k of Object.keys(DEFAULT_BUILD)) if (q.has(k)) build[k] = q.get(k);
const views = (q.get('views') ?? 'top,side,three').split(',');
const size = +(q.get('size') ?? 520);

const grid = document.getElementById('grid');
grid.style.gridTemplateColumns = `repeat(${views.length}, ${size}px)`;
const stats = createTop(build, 0).stats;

let pending = 2; // the studio reflections and any modelled wheel
const done = () => { if (--pending <= 0) { drawAll(); window.viewerReady = true; } };
// once any modelled wheel has loaded, the tops are built again with it
loadModels([...WHEELS, ...RINGS], null).then(() => { for (const p of panels) placeTop(p); done(); }, done);

// the top for a panel: built from the build, spring-out pieces and bare views as asked
function makeTop() {
  const top = buildTop(stats);
  // out=1: a wheel's spring-out pieces drawn out, as they are once its spin has dropped
  if (q.get('out') === '1') top.frame?.userData.setOut?.(1);
  // bare=1: only the track, its extras and the tip (wheel, ring and bolt hidden)
  if (q.get('bare') === '1') for (const o of top.spinner.children) if (o.position.y >= top.y0 - 0.012) o.visible = false;
  top.root.position.y = 0;
  return top;
}
function placeTop(p) {
  if (p.top) p.scene.remove(p.top.root);
  p.top = makeTop();
  p.scene.add(p.top.root);
}

const panels = views.map((v) => {
  const cell = document.createElement('div'); cell.className = 'cell';
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = size * 2;
  const label = document.createElement('b'); label.textContent = { top: 'TOP', side: 'SIDE', three: 'THREE-QUARTER', tip: 'TIP', close: 'CLOSE', track: 'TRACK' }[v] ?? v;
  cell.append(canvas, label); grid.append(cell);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(size * 2, size * 2, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#eef2f7');
  scene.add(new THREE.HemisphereLight('#ffffff', '#8090a0', 0.8));
  const key = new THREE.DirectionalLight('#ffffff', 2.2); key.position.set(5, 14, 6); scene.add(key);
  const fill = new THREE.DirectionalLight('#cfe0ff', 0.8); fill.position.set(-6, 4, -3); scene.add(fill);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.9;
  const top = makeTop();
  scene.add(top.root);
  // the top is about 1.3 across and 0.6 tall: frame it
  const h = top.height;
  let camera;
  if (v === 'three') {
    camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(1.7, 1.55 + h * 0.4, 1.9); camera.lookAt(0, h * 0.55, 0);
  } else if (v === 'close') {
    // a close three-quarter view from higher up, like a photo of a part on a table
    camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    camera.position.set(1.35, 2.7, 1.85); camera.lookAt(0, h * 0.5, 0);
  } else if (v === 'track') {
    // the track and tip close up, from a little above
    camera = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
    camera.position.set(0.95, 0.75 + top.y0 * 0.6, 1.25); camera.lookAt(0, top.y0 * 0.5, 0);
  } else if (v === 'tip') {
    // close up on the tip and the bottom of the track, from the side and a little above
    camera = new THREE.OrthographicCamera(-0.24, 0.24, 0.24, -0.24, 0.1, 50);
    camera.position.set(0, 1.4, 10); camera.lookAt(0, 0.04, 0);
  } else {
    const s = 0.78;
    camera = new THREE.OrthographicCamera(-s, s, s, -s, 0.1, 50);
    if (v === 'top') { camera.position.set(0, 10, 0); camera.up.set(0, 0, -1); camera.lookAt(0, 0, 0); }
    else { camera.position.set(0, h / 2, 10); camera.lookAt(0, h / 2, 0); }
  }
  return { renderer, scene, camera, pmrem, top };
});

function drawAll() { for (const p of panels) p.renderer.render(p.scene, p.camera); }
drawAll();
new HDRLoader().load('assets/hdri/whiteStudio02/white_studio_02_1k.hdr', (hdr) => {
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  for (const p of panels) p.scene.environment = p.pmrem.fromEquirectangular(hdr).texture;
  done();
}, undefined, done);
