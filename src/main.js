import './style.css';
import * as THREE from 'three';
import { BOLTS, RINGS, WHEELS, TRACKS, TIPS, RIVALS, DEFAULT_BUILD, resolveBuild, byId } from './parts.js';
import { STADIUMS } from './stadiums.js';
import { createTop, createWorld, launch, step, judge, predictPath, MAX_BANK } from './physics.js';
import { aiLaunch, DIFFICULTY, styleFor } from './ai.js';
import { createView, buildStadium, buildTop, buildMarker, createSparks, createTrail, createShockwaves, createPathLine } from './render.js';
import { sound, unlockAudio, createHum, playMusic, setVolume, audioSettings } from './audio.js';
import { createInput } from './input.js';

const $ = (id) => document.getElementById(id);
const view = createView($('c'));
const { scene, camera, renderer } = view;
let audioReady = false;
const input = createInput($('c'), () => {
  unlockAudio();
  if (!audioReady) { audioReady = true; playMusic(screen === 'battle' ? 'battle' : 'menu'); }
});
const sparks = createSparks(scene);
const waves = createShockwaves(scene);
const pathLine = createPathLine(scene);
const raycaster = new THREE.Raycaster();

// ---------- persistent choices ----------
const SAVE_KEY = 'spinforge.save';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}'); } catch {}
let build = { ...DEFAULT_BUILD, ...(saved.build || {}) };
{
  // a saved 4D mode from an older version that this wheel no longer has: use its first
  const w = byId(WHEELS, build.wheel);
  build.mode = w.is4D ? (w.modes.find((m) => m.id === build.mode) ?? w.modes[0]).id : null;
}
const opts = { rival: 'random', diff: 'pro', stadium: 'classic', ...(saved.opts || {}) };
const persist = () => localStorage.setItem(SAVE_KEY, JSON.stringify({ build, opts }));

// ---------- scene state ----------
let screen = 'title';
let paused = false;
let stadium = byId(STADIUMS, opts.stadium);
let stadiumObj = null;
function setStadium(st) {
  if (stadiumObj && stadium === st) return;
  if (stadiumObj) scene.remove(stadiumObj.group);
  stadium = st;
  stadiumObj = buildStadium(st);
  scene.add(stadiumObj.group);
}

const camState = { pos: new THREE.Vector3(0, 9, 10), look: new THREE.Vector3(), shake: 0 };
function camTo(px, py, pz, lx, ly, lz, k) {
  camState.pos.lerp(new THREE.Vector3(px, py, pz), k);
  camState.look.lerp(new THREE.Vector3(lx, ly, lz), k);
}

// ---------- match / round state ----------
let match = null;
let world = null;
let actors = []; // { top, mesh, hum, drop, vphi, visTilt, side }
let timeScale = 1, slowT = 0, roundOverT = 0, roundResult = null;
let demo = false;

function clearActors() {
  for (const a of actors) { scene.remove(a.mesh.root); a.hum?.stop(); if (a.trail) scene.remove(a.trail.mesh); }
  actors = [];
}

function makeActor(b, side) {
  const top = createTop(b, side);
  const mesh = buildTop(top.stats);
  scene.add(mesh.root);
  const trail = createTrail(scene, side === 0 ? '#36e0ff' : '#ff4d6d');
  return { top, mesh, trail, hum: null, drop: 0, vphi: Math.random() * 6, visTilt: 0, side };
}

// ---------- UI helpers ----------
const screens = ['title', 'how', 'garage', 'hud', 'launch', 'roundEnd', 'matchEnd', 'pause'];
function show(...ids) { for (const s of screens) $(s).hidden = !ids.includes(s); refocus(); }
let focusIdx = 0;
function navItems() {
  const top = !$('pause').hidden ? $('pause') : [...document.querySelectorAll('#ui section:not([hidden])')].pop();
  return top ? [...top.querySelectorAll('[data-nav]')].filter((e) => !e.hidden && e.offsetParent !== null) : [];
}
function refocus() { focusIdx = 0; paintFocus(); }
function paintFocus() {
  const items = navItems();
  document.querySelectorAll('.focus').forEach((e) => e.classList.remove('focus'));
  if (input.state.device === 'pad' || input.state.device === 'keyboard') items[focusIdx]?.classList.add('focus');
}
function bannerShow(html, ms = 1400) {
  const b = $('banner'); b.innerHTML = html; b.classList.add('show');
  clearTimeout(bannerShow.t); if (ms) bannerShow.t = setTimeout(() => b.classList.remove('show'), ms);
}
function toast(text, ms = 900) {
  const t = $('toast'); t.textContent = text; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), ms);
}
const pad = () => input.state.device === 'pad';
const touch = () => input.state.device === 'touch';
// prompt text for whatever was used last: keys and mouse, controller, or touch
const K = (kb, gp, tc = kb) => (pad() ? gp : touch() ? tc : kb);

// menu navigation with keys / pad
function menuNav() {
  const items = navItems();
  if (!items.length) return;
  if (input.pressed('down')) { focusIdx = (focusIdx + 1) % items.length; sound.move(); paintFocus(); }
  if (input.pressed('up')) { focusIdx = (focusIdx - 1 + items.length) % items.length; sound.move(); paintFocus(); }
  const it = items[focusIdx];
  if (!it) return;
  if (input.pressed('left') || input.pressed('right')) {
    const d = input.pressed('left') ? -1 : 1;
    if (it.dataset.row) { cycleRow(it.dataset.row, d); }
    else if (it.dataset.slider) { const r = it.querySelector('input'); r.value = Math.max(0, Math.min(1, +r.value + d * 0.1)); r.dispatchEvent(new Event('input')); sound.move(); }
  }
  if (input.pressed('confirm') && !it.dataset.row && !it.dataset.slider) { it.click(); }
}
document.addEventListener('mouseover', (e) => {
  const el = e.target.closest?.('[data-nav]');
  if (!el) return;
  const items = navItems(); const i = items.indexOf(el);
  if (i >= 0) { focusIdx = i; paintFocus(); }
});
document.addEventListener('click', (e) => { if (e.target.closest('button')) { unlockAudio(); sound.click(); } });

// ---------- title ----------
$('btnPlay').onclick = () => goGarage();
$('btnHow').onclick = () => show('how');
$('btnHowBack').onclick = () => show('title');

function goTitle() {
  match = null; paused = false;
  screen = 'title';
  show('title');
  playMusic('menu');
  startDemo();
}

// attract mode: two rivals battle behind the title
function startDemo() {
  demo = true;
  setStadium(STADIUMS[Math.floor(Math.random() * STADIUMS.length)]);
  clearActors();
  const [r0, r1] = shuffle(RIVALS.slice()).slice(0, 2);
  actors = [makeActor(r0.build, 0), makeActor(r1.build, 1)];
  for (const a of actors) {
    const style = RIVALS.find((r) => r.build === a.top.build)?.style ?? styleFor(a.top.stats);
    launch(a.top, aiLaunch(a.top.stats, stadium, style, DIFFICULTY.champion));
  }
  world = createWorld(stadium, actors[0].top, actors[1].top);
  roundResult = null; roundOverT = 0; timeScale = 1;
}

// ---------- garage ----------
const PART_ROWS = [
  { key: 'bolt', label: 'Face Bolt', list: BOLTS },
  { key: 'ring', label: 'Energy Ring', list: RINGS },
  { key: 'wheel', label: 'Fusion Wheel', list: WHEELS },
  { key: 'mode', label: '4D Mode', list: null },
  { key: 'track', label: 'Spin Track', list: TRACKS },
  { key: 'tip', label: 'Tip', list: TIPS },
];
const BATTLE_ROWS = [
  { key: 'rival', label: 'Rival' },
  { key: 'diff', label: 'Skill' },
  { key: 'stadium', label: 'Stadium' },
];
function rowHtml(key, label) {
  return `<div class="row" data-nav data-row="${key}"><span class="lbl">${label}</span><button data-d="-1">◀</button><span class="val" id="v_${key}"></span><button data-d="1">▶</button></div>`;
}
$('partRows').innerHTML = PART_ROWS.map((r) => rowHtml(r.key, r.label)).join('');
$('battleRows').innerHTML = BATTLE_ROWS.map((r) => rowHtml(r.key, r.label)).join('');
document.querySelectorAll('.row').forEach((row) => {
  row.querySelectorAll('button').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); cycleRow(row.dataset.row, +b.dataset.d); }));
});
const RIVAL_OPTS = ['random', ...RIVALS.map((r) => r.id)];

function cycle(list, id, d) {
  const i = list.findIndex((p) => p.id === id);
  return list[(i + d + list.length) % list.length].id;
}
function cycleRow(key, d) {
  sound.move();
  if (key === 'mode') {
    const w = byId(WHEELS, build.wheel);
    if (!w.is4D) return;
    modeFrom = resolveBuild(build).rim;
    build.mode = cycle(w.modes, build.mode ?? w.modes[0].id, d);
    sound.flip();
  } else if (key === 'rival') opts.rival = RIVAL_OPTS[(RIVAL_OPTS.indexOf(opts.rival) + d + RIVAL_OPTS.length) % RIVAL_OPTS.length];
  else if (key === 'diff') { const ks = Object.keys(DIFFICULTY); opts.diff = ks[(ks.indexOf(opts.diff) + d + ks.length) % ks.length]; }
  else if (key === 'stadium') { opts.stadium = cycle(STADIUMS, opts.stadium, d); setStadium(byId(STADIUMS, opts.stadium)); }
  else {
    const row = PART_ROWS.find((r) => r.key === key);
    build[key] = cycle(row.list, build[key], d);
    if (key === 'wheel') { const w = byId(WHEELS, build.wheel); build.mode = w.is4D ? w.modes[0].id : null; }
  }
  lastRow = key;
  persist();
  refreshGarage();
}
let lastRow = 'wheel';
let modeFrom = null; // the frame's place on the core before a mode change, to animate from
const TYPE_COLOR = { Attack: '#ff5d5d', Defense: '#ffb000', Stamina: '#36e0ff', Balance: '#a46bff' };

function refreshGarage() {
  const s = resolveBuild(build);
  const p = s.parts;
  $('v_bolt').textContent = p.bolt.name;
  $('v_ring').textContent = p.ring.name;
  $('v_wheel').innerHTML = `${p.wheel.name}${p.wheel.spin < 0 ? '<small>LEFT</small>' : ''}`;
  $('v_mode').textContent = p.mode ? p.mode.name : '—';
  document.querySelector('[data-row="mode"]').style.opacity = p.mode ? 1 : 0.35;
  $('v_track').textContent = p.track.name;
  $('v_tip').innerHTML = `${p.tip.name}${p.tip.is4D ? '<small>4D</small>' : ''}`;
  const descs = { bolt: 'Your emblem. Purely for style.', ring: p.ring.desc, wheel: p.wheel.desc, mode: p.mode ? `${p.mode.name}: ${modeBlurb(p.mode)}` : 'Only 4D wheels have modes.', track: p.track.desc, tip: p.tip.desc };
  $('partDesc').textContent = descs[lastRow] ?? p.wheel.desc;
  const bar = (label, v, color, txt, tip = '') => `<div class="st" title="${tip}"><span>${label}</span><span class="b"><i style="width:${Math.round(Math.max(0.03, Math.min(1, v)) * 100)}%;background:${color}"></i></span><span class="v">${txt}</span></div>`;
  const pct = (v) => Math.round(v * 100);
  $('stats').innerHTML =
    `<div><span class="badge" style="background:${TYPE_COLOR[s.type]};color:#081018">${s.type.toUpperCase()}</span><span class="badge" style="border:1px solid var(--edge)">${s.spin > 0 ? 'RIGHT SPIN' : 'LEFT SPIN'}</span></div>` +
    bar('Attack', s.atk, '#ff5d5d', pct(s.atk)) +
    bar('Defense', s.def, '#ffb000', pct(s.def)) +
    bar('Stamina', s.sta, '#36e0ff', pct(s.sta)) +
    bar('Weight', (s.weight - 40) / 18, '#c9d4f2', s.weight.toFixed(1) + 'g', 'Heavier: knocked back less, and more weight behind every hit') +
    bar('Height', (s.height - 70) / 80, '#a46bff', s.height + '') +
    `<div class="sub">How it fights</div><div class="grid2">` +
    bar('Smash', s.smash, '#ff7a45', pct(s.smash), 'Deep, sheer protrusions: big hits that send tops flying') +
    bar('Barrage', s.barrage, '#ffd23f', pct(s.barrage), 'Many protrusions: rapid small hits that grind spin away') +
    bar('Deflect', s.smooth, '#7cf0c8', pct(s.smooth), 'A smooth rim: smash attacks slide off it') +
    bar('Push', s.mass * (0.35 + s.atk) / 1.9, '#c9d4f2', '×' + (s.mass * (0.35 + s.atk)).toFixed(2), 'Weight behind each hit') +
    bar('Grip', s.tip.mu, '#ff5d5d', pct(s.tip.mu), 'Flat, grippy tips race around and attack') +
    bar('Balance', s.tip.stab, '#36e0ff', pct(s.tip.stab), 'Sharp tips stand straight and shrug off wobble') +
    `</div>`;

  const rival = opts.rival === 'random' ? null : byId(RIVALS, opts.rival);
  $('v_rival').textContent = rival ? rival.name : 'Random';
  $('v_diff').textContent = DIFFICULTY[opts.diff].name;
  $('v_stadium').textContent = byId(STADIUMS, opts.stadium).name;
  let bd = byId(STADIUMS, opts.stadium).desc;
  if (rival) { const rs = resolveBuild(rival.build); bd = `<b>${rival.name} ${rival.title}</b>: ${rs.type}, ${rs.parts.wheel.name}${rs.parts.mode ? ' ' + rs.parts.mode.name : ''} ${rs.parts.track.name} ${rs.parts.tip.short}.<br>${bd}`; }
  $('battleDesc').innerHTML = bd;
  if (match) $('btnStart').textContent = 'Continue match'; else $('btnStart').textContent = 'Battle!';

  // preview
  clearActors();
  const a = makeActor(build, 0);
  a.preview = true;
  a.trail.mesh.visible = false;
  // a 4D mode change: the frame lifts off the core, turns round or over, and drops back on
  if (modeFrom && a.mesh.frame) a.modeAnim = { from: modeFrom, k: 0 };
  modeFrom = null;
  actors = [a];
}
function modeBlurb(m) {
  return m.blurb;
}

function goGarage() {
  screen = 'garage'; paused = false; demo = false;
  setStadium(byId(STADIUMS, opts.stadium));
  world = null;
  show('garage');
  playMusic('menu');
  refreshGarage();
}
$('btnGarageBack').onclick = () => (match ? goTitle() : goTitle());
$('btnStart').onclick = () => {
  if (match) { match.playerBuild = { ...build }; if (match.stadium !== opts.stadium) match.stadium = opts.stadium; startRound(); }
  else startMatch();
};

// ---------- match flow ----------
function startMatch(keepRival) {
  const rival = keepRival ?? (opts.rival === 'random' ? RIVALS[Math.floor(Math.random() * RIVALS.length)] : byId(RIVALS, opts.rival));
  match = { rival, score: [0, 0], round: 0, target: 3, playerBuild: { ...build }, stadium: opts.stadium, diff: DIFFICULTY[opts.diff] };
  startRound();
}

let lstep = 'place';
let lockedAt = 0;
const pl = { x: 0, z: 2.5, aim: -Math.PI / 2, bank: 0.4, power: 0.8, perfect: false };
let meterT = 0, countdownT = 0, aiPlan = null;
let pathKey = '', powerPreview = 0.5;
let markerP = null, markerO = null;

function startRound() {
  match.round++;
  demo = false; paused = false;
  setStadium(byId(STADIUMS, match.stadium));
  clearActors();
  actors = [makeActor(match.playerBuild, 0), makeActor(match.rival.build, 1)];
  world = null; roundResult = null; roundOverT = 0; timeScale = 1;
  for (const a of actors) { a.mesh.root.visible = false; }
  screen = 'launch'; lstep = 'place';
  const R = stadium.R;
  pl.x = 0; pl.z = R * 0.45; pl.aim = Math.PI; pl.perfect = false;
  if (!markerP) { markerP = buildMarker('#36e0ff'); markerO = buildMarker('#ff4d6d'); scene.add(markerP.group, markerO.group); }
  markerP.group.visible = true; markerO.group.visible = false;
  show('hud', 'launch');
  updateHudStatic();
  setLaunchStep('place');
  playMusic('battle');
  input.flush();
}

function setLaunchStep(s) {
  lstep = s; meterT = 0;
  document.querySelectorAll('#launch .steps span').forEach((e) => {
    const order = ['place', 'aim', 'angle', 'power'];
    e.classList.toggle('on', e.dataset.s === s);
    e.classList.toggle('done', order.indexOf(e.dataset.s) < order.indexOf(s));
  });
  $('angleMeter').hidden = s !== 'angle';
  $('powerMeter').hidden = s !== 'power';
  $('launch').hidden = s === 'countdown';
  const back = K('Backspace', 'right button');
  const txt = {
    place: K('<b>Click</b> a spot in the stadium to stand there. (Or move with the arrow keys and press <b>Space</b>.)', 'Move with the <b>left stick</b>, press the <b>bottom button</b> to stand there.', '<b>Drag</b> to where you stand, then tap <b>Lock</b>.'),
    aim: K(`Point where it heads off, <b>click</b> to lock. (Q/E or arrows turn, Space locks.) ${back} goes back.`, `Aim with the <b>left stick</b>, <b>bottom button</b> to lock. Right button goes back.`, '<b>Drag</b> toward where it heads off, then tap <b>Lock</b>.'),
    angle: K('Stop the needle: <b>flat</b> keeps spin and stays calm, <b>banked</b> races off aggressively. <b>Click</b> or <b>Space</b>.', 'Stop the needle with the <b>bottom button</b>: flat keeps spin, banked attacks.', '<b>Tap</b> to stop the needle: <b>flat</b> keeps spin, <b>banked</b> attacks.'),
    power: K('Rip it! Stop in the <b>gold</b> for a perfect launch. Red means your grip slips. <b>Click</b> or <b>Space</b>.', 'Rip it! Stop in the <b>gold</b> with the <b>bottom button</b>. Red means your grip slips.', '<b>Tap</b> to rip! Stop in the <b>gold</b> for a perfect launch.'),
  }[s];
  if (txt) $('launchText').innerHTML = txt;
  refreshTouchButtons();
}
function refreshTouchButtons() {
  const t = touch();
  $('btnLock').hidden = !(t && (lstep === 'place' || lstep === 'aim'));
  $('btnLBack').hidden = !(t && ['aim', 'angle', 'power'].includes(lstep));
}
let lockReq = false;
$('btnLock').addEventListener('click', (e) => { e.stopPropagation(); lockReq = true; });
$('btnLBack').addEventListener('click', (e) => { e.stopPropagation(); backReq = true; });
let backReq = false;
$('btnPause').addEventListener('click', (e) => { e.stopPropagation(); setPaused(!paused); });

function surfacePointFromMouse() {
  raycaster.setFromCamera(new THREE.Vector2(input.mouse.nx, input.mouse.ny), camera);
  const hit = raycaster.intersectObject(stadiumObj.floor, false)[0];
  if (hit) return hit.point;
  // fall back to a plane at mid height
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -stadium.h(stadium.R * 0.5));
  const p = new THREE.Vector3();
  return raycaster.ray.intersectPlane(plane, p) ? p : null;
}

function clampLaunch() {
  const maxR = stadium.R - (stadium.open ? 1.3 : 0.9);
  const r = Math.hypot(pl.x, pl.z);
  if (r > maxR) { pl.x *= maxR / r; pl.z *= maxR / r; }
}

function updateLaunch(dt) {
  const st = stadium;
  const R = st.R;
  const clicked = input.takeClick();
  const isTouch = touch();
  // touch: taps and drags move the marker, the Lock button confirms
  const confirm = input.pressed('confirm') || lockReq || (clicked && (!isTouch || lstep === 'angle' || lstep === 'power'));
  lockReq = false;
  const mouseMoved = input.mouse.moved || clicked; input.mouse.moved = false;
  const stick = input.state.stick;
  if (input.pressed('back') || backReq) {
    backReq = false;
    const order = ['place', 'aim', 'angle', 'power'];
    const i = order.indexOf(lstep);
    if (i > 0) { setLaunchStep(order[i - 1]); sound.move(); }
  }
  // camera: overhead, slightly tilted
  camTo(0, 12.5, 6.5, 0, 0, 0.6, 1 - Math.exp(-dt * 4));

  const ghost = actors[0];
  if (lstep === 'place') {
    if (mouseMoved) { const p = surfacePointFromMouse(); if (p) { pl.x = p.x; pl.z = p.z; } }
    const mv = 4 * dt;
    pl.x += (stick.x + (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0)) * mv;
    pl.z += (stick.y + (input.held('down') ? 1 : 0) - (input.held('up') ? 1 : 0)) * mv;
    clampLaunch();
    if (confirm) { sound.lock(); setLaunchStep('aim'); pl.aim = Math.atan2(-pl.z, -pl.x); input.mouse.moved = false; lockedAt = performance.now(); }
  } else if (lstep === 'aim') {
    // ignore the tap that just locked the spot, so it doesn't also set the aim
    if (mouseMoved && performance.now() - lockedAt > 150) { const p = surfacePointFromMouse(); if (p && Math.hypot(p.x - pl.x, p.z - pl.z) > 0.3) pl.aim = Math.atan2(p.z - pl.z, p.x - pl.x); }
    if (Math.hypot(stick.x, stick.y) > 0.5) pl.aim = Math.atan2(stick.y, stick.x);
    const turn = (input.held('rotR') || input.held('right') ? 1 : 0) - (input.held('rotL') || input.held('left') ? 1 : 0);
    pl.aim += turn * 2.2 * dt;
    if (confirm) { sound.lock(); setLaunchStep('angle'); }
  } else if (lstep === 'angle') {
    meterT += dt;
    pl.bank = 0.5 - 0.5 * Math.cos(meterT * Math.PI * 2 / 1.5);
    drawAngleMeter(pl.bank);
    if (confirm) { sound.lock(); setLaunchStep('power'); toast(pl.bank < 0.25 ? 'FLAT' : pl.bank > 0.7 ? 'BANKED' : 'TILTED'); }
  } else if (lstep === 'power') {
    meterT += dt;
    const ph = (meterT / 0.95) % 2;
    const p = ph < 1 ? ph : 2 - ph;
    $('powerFill').style.left = (p * 100).toFixed(1) + '%';
    powerPreview = p >= 0.96 ? 0.72 : p >= 0.88 ? 1 : p / 0.88 * 0.95;
    if (confirm) {
      if (p >= 0.88 && p < 0.96) { pl.power = 1; pl.perfect = true; sound.perfect(); toast('PERFECT RIP!', 1100); input.rumble(0.3, 0.6, 150); }
      else if (p >= 0.96) { pl.power = 0.72; pl.perfect = false; sound.lock(); toast('GRIP SLIPPED'); }
      else { pl.power = Math.max(0.25, p / 0.88 * 0.95); pl.perfect = false; sound.lock(); toast(Math.round(pl.power * 100) + '% POWER'); }
      beginCountdown();
    }
  } else if (lstep === 'countdown') {
    const prev = countdownT;
    countdownT += dt;
    const beats = [0.0, 0.6, 1.2, 1.8];
    for (let i = 0; i < 4; i++) {
      if (prev < beats[i] + 0.25 && countdownT >= beats[i] + 0.25) {
        if (i < 3) { bannerShow(String(3 - i), 500); sound.beep(false); }
        else { bannerShow('LAUNCH!', 700); sound.beep(true); doLaunch(); return; }
      }
    }
  }

  // where it will go: the path for this spot, aim and angle (and power, once it's set)
  if (lstep === 'aim' || lstep === 'angle' || lstep === 'power') {
    const power = lstep === 'power' ? Math.max(0.25, Math.min(1, powerPreview)) : 0.85;
    const key = [pl.x, pl.z, pl.aim, pl.bank, power].map((v) => v.toFixed(3)).join();
    if (key !== pathKey) {
      pathKey = key;
      const res = predictPath(match.playerBuild, st, { x: pl.x, z: pl.z, aim: pl.aim, bank: pl.bank, power }, 1.5);
      pathLine.set(res.pts, st.h, res.out, st.R);
      $('launchWarn').hidden = !res.out;
    }
  } else if (lstep !== 'countdown') { pathLine.hide(); pathKey = ''; $('launchWarn').hidden = true; }

  // markers and hovering tops
  const sx = pl.x, sz = pl.z;
  markerP.group.position.set(sx, st.h(Math.hypot(sx, sz)) + 0.03, sz);
  markerP.group.rotation.y = -pl.aim;
  markerP.arrow.visible = lstep !== 'place';
  markerP.mat.opacity = 0.65 + 0.25 * Math.sin(performance.now() / 150);
  ghost.mesh.root.visible = true;
  hoverTop(ghost, sx, sz, pl.aim, lstep === 'place' || lstep === 'aim' ? 0.15 : pl.bank, dt);
  if (lstep === 'countdown') {
    const o = aiPlan;
    markerO.group.visible = true;
    markerO.group.position.set(o.x, st.h(Math.hypot(o.x, o.z)) + 0.03, o.z);
    markerO.group.rotation.y = -o.aim;
    actors[1].mesh.root.visible = true;
    hoverTop(actors[1], o.x, o.z, o.aim, o.bank, dt);
  }
}

function hoverTop(a, x, z, aim, bank, dt) {
  const y = stadium.h(Math.hypot(x, z)) + 0.9 + Math.sin(performance.now() / 300) * 0.05;
  a.mesh.root.position.set(x, y, z);
  // bank: the launcher leans the top sideways, so its spinning edge drives it along the aim
  // (the same lean the physics launches it with)
  const sig = a.top.stats.spin, dx = Math.cos(aim), dz = Math.sin(aim);
  const ex = sig > 0 ? -dz : dz, ez = sig > 0 ? dx : -dx, th = bank * MAX_BANK;
  _axis.set(Math.sin(th) * ex, Math.cos(th), Math.sin(th) * ez);
  a.mesh.tilt.quaternion.setFromUnitVectors(_up, _axis);
  a.mesh.spinner.rotation.y -= dt * 1.5 * a.top.stats.spin;
  a.mesh.blur.material.opacity = 0;
}

function beginCountdown() {
  const rs = actors[1].top.stats;
  aiPlan = aiLaunch(rs, stadium, match.rival.style ?? styleFor(rs), match.diff);
  // don't stand on the player's spot
  for (let i = 0; i < 20 && Math.hypot(aiPlan.x - pl.x, aiPlan.z - pl.z) < 1.4; i++) aiPlan = aiLaunch(rs, stadium, match.rival.style, match.diff);
  setLaunchStep('countdown');
  countdownT = 0;
}

function doLaunch() {
  launch(actors[0].top, { ...pl });
  launch(actors[1].top, aiPlan);
  world = createWorld(stadium, actors[0].top, actors[1].top);
  for (const a of actors) {
    a.drop = 1; a.mesh.root.visible = true; a.hum = audioReady ? createHum() : null;
    a.trail.reset();
    // the rip: a ring of air and sparks thrown out along the launch direction
    const t = a.top, y = stadium.h(Math.hypot(t.x, t.z)) + 0.05;
    const c = a.side === 0 ? '#36e0ff' : '#ff4d6d';
    const sp = Math.hypot(t.vx, t.vz);
    waves.emit(t.x, y, t.z, c, 1.2 + sp * 0.25, 0.5);
    sparks.emit(t.x, y + 0.2, t.z, 18 + Math.round(sp * 4), c, 2 + sp * 0.6, 1.2);
  }
  markerP.group.visible = false; markerO.group.visible = false;
  pathLine.hide(); $('launchWarn').hidden = true;
  sound.launch();
  input.rumble(0.8, 0.4, 200);
  screen = 'battle';
  $('launch').hidden = true;
}

function drawAngleMeter(v) {
  const c = $('angleCanvas'); const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  const cx = 130, cy = 138, r = 118;
  // arc from flat (left, 180deg) to banked (top-right, 45deg tilt shown as 90deg sweep)
  const a0 = Math.PI, a1 = Math.PI * 1.75;
  g.lineWidth = 18; g.lineCap = 'round';
  const grad = g.createLinearGradient(cx - r, cy, cx + r * 0.7, cy - r);
  grad.addColorStop(0, '#36e0ff'); grad.addColorStop(1, '#ff4d6d');
  g.strokeStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.arc(cx, cy, r, a0, a1); g.stroke();
  g.strokeStyle = grad; g.beginPath(); g.arc(cx, cy, r, a0, a0 + (a1 - a0) * v); g.stroke();
  const a = a0 + (a1 - a0) * v;
  g.strokeStyle = '#fff'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (r + 6), cy + Math.sin(a) * (r + 6)); g.stroke();
  g.fillStyle = '#fff'; g.font = '700 22px Rajdhani, sans-serif'; g.textAlign = 'center';
  g.fillText(Math.round(v * MAX_BANK * 180 / Math.PI) + '°', cx + 20, cy - 30);
}

// ---------- battle ----------
const DT = 1 / 240;
let acc = 0;

function updateBattle(dt) {
  if (!world) return;
  if (slowT > 0) { slowT -= dt; timeScale = 0.3; } else timeScale = 1;
  acc += dt * timeScale;
  let n = 0;
  while (acc >= DT && n < 40) { step(world, DT); acc -= DT; n++; }
  if (n >= 40) acc = 0;
  for (const e of world.events) handleEvent(e);
  world.events.length = 0;

  if (!roundResult) {
    const res = judge(world);
    if (res) {
      if (demo) { roundResult = res; roundOverT = 0; }
      else endRound(res);
    }
  } else {
    roundOverT += dt;
    if (demo && roundOverT > 2.5) startDemo();
  }

  // camera follows the action
  const live = actors.filter((a) => a.top.state !== 'out');
  let mx = 0, mz = 0;
  for (const a of live) { mx += a.top.x; mz += a.top.z; }
  if (live.length) { mx /= live.length; mz /= live.length; }
  const tdemo = performance.now() / 9000;
  if (demo) camTo(Math.sin(tdemo) * 11, 6.5, Math.cos(tdemo) * 11, 0, 0, 0, 1 - Math.exp(-dt * 2));
  else camTo(mx * 0.4, 7.0, 7.4 + mz * 0.35, mx * 0.55, 0.2, mz * 0.5, 1 - Math.exp(-dt * 3));
}

let lastCallout = 0;
function handleEvent(e) {
  const st = stadium;
  if (e.type === 'clash') {
    const y = st.h(Math.hypot(e.x, e.z)) + 0.35;
    if (e.kind === 'smash') {
      // a protrusion caught the other rim: a big burst, a shockwave and a jolt
      sparks.emit(e.x, y, e.z, Math.min(70, 20 + e.strength * 4), e.stole ? '#b06bff' : '#ffe08a', 3 + e.strength * 0.45, 2.2);
      sparks.emit(e.x, y, e.z, 12, '#ffffff', 5 + e.strength * 0.3, 1);
      waves.emit(e.x, y - 0.25, e.z, '#ffb347', 0.8 + e.strength * 0.09, 0.35);
      sound.smash(e.strength, e.stole);
      camState.shake = Math.min(0.45, camState.shake + e.strength * 0.035);
      if (!demo) input.rumble(Math.min(1, e.strength / 7), 0.5, 130);
      if (e.strength > 7 && !demo) slowT = 0.22;
      if (!demo && e.strength > 6 && performance.now() - lastCallout > 1400) { lastCallout = performance.now(); toast('SMASH!', 600); }
    } else if (e.kind === 'barrage') {
      // many protrusions: quick little chips
      sparks.emit(e.x, y, e.z, 5 + Math.round(e.strength), e.stole ? '#b06bff' : '#ff9a3c', 1.6 + e.strength * 0.25, 0.9);
      sound.barrage(e.strength);
      camState.shake = Math.min(0.2, camState.shake + 0.02);
      if (!demo) input.rumble(0.25, 0.15, 40);
    } else {
      // glancing off a smooth rim
      sparks.emit(e.x, y, e.z, Math.min(30, 4 + e.strength * 2.5), e.stole ? '#b06bff' : '#bfe6ff', 1.8 + e.strength * 0.35, 1.2);
      sound.clash(e.strength * 0.8, e.stole);
      camState.shake = Math.min(0.3, camState.shake + e.strength * 0.018);
      if (!demo) input.rumble(Math.min(1, e.strength / 10), 0.25, 70);
    }
  } else if (e.type === 'wall') {
    sparks.emit(e.x, st.h(st.R) + 0.3, e.z, 10, st.accent, 1.5, 1);
    sound.wall(e.strength);
  } else if (e.type === 'out') {
    sound.out();
    sparks.emit(e.top.x, e.top.y + 0.3, e.top.z, 40, '#ffffff', 4, 3);
    if (!demo) { slowT = 0.7; bannerShow(e.how === 'over' ? 'OVER THE WALL!' : 'RING OUT!', 900); input.rumble(1, 0.8, 300); }
  } else if (e.type === 'sleep') {
    sound.sleep();
  } else if (e.type === 'shift') {
    sound.shift();
    if (!demo) toast(`${e.top.side === 0 ? 'YOUR' : match.rival.name.toUpperCase() + "'S"} TIP SHIFTS: 4D SHARP MODE`, 1500);
  }
}

function endRound(res) {
  roundResult = res;
  const pw = res.winner ? res.winner.side : -1;
  if (pw >= 0) match.score[pw] += res.points;
  updateHudStatic();
  const names = ['You', match.rival.name];
  const finishName = { ringout: 'RING OUT', outspin: 'OUTSPIN', decision: 'DECISION', draw: 'DRAW' }[res.finish];
  setTimeout(() => {
    bannerShow(`${finishName}<small>${pw < 0 ? 'NO POINTS' : `${names[pw].toUpperCase()} +${res.points}`}</small>`, 1800);
    if (pw === 0) sound.point(); else if (pw === 1) sound.lose();
  }, res.finish === 'ringout' ? 500 : 250);
  setTimeout(() => {
    if (screen !== 'battle' || !match) return;
    for (const a of actors) a.hum?.stop(), (a.hum = null);
    const [p, o] = match.score;
    if (p >= match.target || o >= match.target) {
      screen = 'matchEnd';
      const won = p > o;
      $('meTitle').textContent = won ? 'VICTORY' : 'DEFEAT';
      $('meTitle').style.color = won ? 'var(--c0)' : 'var(--c1)';
      $('meText').innerHTML = `${p} - ${o} against <b>${match.rival.name} ${match.rival.title}</b>.<br>${won ? 'Your top held the arena.' : 'Rebuild, re-aim, and rip again.'}`;
      won ? sound.win() : sound.lose();
      show('hud', 'matchEnd');
      playMusic('menu');
    } else {
      screen = 'roundEnd';
      $('reTitle').textContent = `Round ${match.round}`;
      const why = {
        ringout: pw === 0 ? `You knocked ${match.rival.name} out of the stadium.` : 'Your top was knocked out of the stadium.',
        outspin: pw === 0 ? `${match.rival.name}'s top stopped spinning first.` : 'Your top stopped spinning first.',
        decision: pw === 0 ? 'Time ran out; you had more spin left.' : 'Time ran out; your rival had more spin left.',
        draw: 'Both stopped together. No points.',
      }[res.finish];
      $('reText').innerHTML = `${why}<br><br>Score: <b style="color:var(--c0)">${p}</b> - <b style="color:var(--c1)">${o}</b> &nbsp;(first to ${match.target})`;
      show('hud', 'roundEnd');
    }
    input.flush();
  }, 2800);
}
$('btnNext').onclick = () => startRound();
$('btnSwap').onclick = () => { build = { ...match.playerBuild }; goGarage(); };
$('btnRematch').onclick = () => startMatch(match.rival);
$('btnToGarage').onclick = () => { match = null; goGarage(); };
$('btnToTitle').onclick = () => goTitle();

function updateHudStatic() {
  if (!match) return;
  const ps = resolveBuild(match.playerBuild), rs = resolveBuild(match.rival.build);
  $('n0').innerHTML = `YOU <small>${ps.parts.wheel.name} ${ps.parts.track.name}${ps.parts.tip.short}</small>`;
  $('n1').innerHTML = `<small>${rs.parts.wheel.name} ${rs.parts.track.name}${rs.parts.tip.short}</small> ${match.rival.name.toUpperCase()}`;
  for (const i of [0, 1]) $('pp' + i).innerHTML = Array.from({ length: match.target }, (_, k) => `<b class="${k < match.score[i] ? 'on' : ''}"></b>`).join('');
  $('round').textContent = `ROUND ${match.round}`;
}
function updateHud() {
  if (!match || !actors.length) return;
  for (const i of [0, 1]) {
    const t = actors[i].top;
    const el = $('s' + i);
    // the bar empties where the top can no longer hold itself up, not at zero spin
    const k = t.state === 'spinning' ? (t.s - t.sCrit) / (1.05 - t.sCrit) : 0;
    el.style.width = Math.max(0, Math.min(100, k * 100)).toFixed(1) + '%';
    el.classList.toggle('low', k < 0.2 && t.state === 'spinning');
  }
  $('timer').textContent = world ? Math.max(0, Math.ceil(90 - world.t)) : '90';
}

// ---------- pause ----------
function setPaused(p) {
  if (p === paused) return;
  paused = p;
  $('pause').hidden = !p;
  $('pauseHint').textContent = K('Esc resumes. Arrows and Enter work here too.', 'Start resumes. Left and right change a slider.', '');
  if (p) { $('volMaster').value = audioSettings().master; $('volMusic').value = audioSettings().music; for (const a of actors) a.hum?.set(0, 0); }
  refocus();
  input.flush();
}
$('btnResume').onclick = () => setPaused(false);
$('btnRestart').onclick = () => { setPaused(false); match.round--; startRound(); };
$('btnQuit').onclick = () => { setPaused(false); goTitle(); };
$('volMaster').oninput = (e) => setVolume('master', +e.target.value);
$('volMusic').oninput = (e) => setVolume('music', +e.target.value);
addEventListener('blur', () => { if (screen === 'battle' || screen === 'launch') setPaused(true); });

// ---------- per-frame visuals for tops ----------
const _axis = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function updateActors(dt) {
  for (const a of actors) {
    const t = a.top, m = a.mesh;
    if (a.preview) {
      m.root.position.set(0, stadium.h(0) + 0.02, 0);
      m.root.rotation.y += dt * 0.4;
      m.spinner.rotation.y -= dt * 2 * t.stats.spin;
      m.tilt.quaternion.identity();
      m.blur.material.opacity = 0;
      if (a.modeAnim && m.frame) {
        // lift off, turn round and/or over to the new setting, drop back on
        const an = a.modeAnim, to = t.stats.rim, from = an.from;
        an.k = Math.min(1, an.k + dt / 0.8);
        const k = an.k, u = Math.min(1, Math.max(0, (k - 0.22) / 0.56));
        const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
        const f0 = from.flip ? Math.PI : 0, f1 = to.flip ? Math.PI : 0;
        // high enough to turn over clear of the core
        const lift = Math.min(1, k / 0.22, (1 - k) / 0.22) * (f0 !== f1 ? 0.66 : 0.32);
        m.frame.userData.pose(from.rot + (to.rot - from.rot) * e, f0 + (f1 - f0) * e, lift);
        if (k >= 1) a.modeAnim = null;
      }
      continue;
    }
    if (screen === 'launch' && !world) continue;
    if (!world) continue;
    a.drop = Math.max(0, a.drop - dt * 6);
    // straight from the rigid body: the tip's base, the axis, the spin angle
    m.root.position.set(t.x - t.ax * t.l, t.y - t.ay * t.l + a.drop * a.drop * 0.9, t.z - t.az * t.l);
    _axis.set(t.ax, t.ay, t.az);
    m.tilt.quaternion.setFromUnitVectors(_up, _axis);
    m.spinner.rotation.y = t.spinAngle;
    const y = t.y - t.l;
    m.blur.material.opacity = Math.max(0, Math.min(0.7, (t.s - 0.12) * 0.85));
    // the trail: brighter and wider the faster it's moving
    const sp = Math.hypot(t.vx, t.vz);
    const bx = t.x - t.ax * t.l, bz = t.z - t.az * t.l;
    if (t.state === 'spinning') a.trail.push(bx, stadium.h(Math.min(Math.hypot(bx, bz), stadium.R)) + 0.03, bz, Math.min(0.26, 0.03 + sp * 0.04));
    else a.trail.push(bx, y + 0.03, bz, 0);
    a.trail.update();
    m.tipMesh.userData.onShift?.(t.shifted);
    a.hum?.set(t.state === 'spinning' ? t.s : 0, Math.min(1, t.tilt * 2 + (t.onRim ? 0.6 : 0)));
  }
}

// ---------- main loop ----------
let last = performance.now();
const _fitPos = new THREE.Vector3();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  input.poll();

  const inGame = screen === 'launch' || screen === 'battle';
  $('btnPause').hidden = !inGame || paused;
  if (screen === 'launch' && touch() !== refreshTouchButtons.was) { refreshTouchButtons.was = touch(); setLaunchStep(lstep); }
  if (input.pressed('pause') && inGame) setPaused(!paused);

  if (paused) { menuNav(); }
  else {
    if (screen === 'title' || screen === 'garage' || screen === 'roundEnd' || screen === 'matchEnd' || screen === 'how') {
      menuNav();
      if (screen === 'title' && input.pressed('confirm') && !navItems()[focusIdx]) goGarage();
    }
    if (screen === 'launch') updateLaunch(dt);
    if (screen === 'battle' || screen === 'roundEnd' || screen === 'matchEnd' || (screen === 'title' && demo)) updateBattle(dt);
    if (screen === 'garage') {
      // portrait: the parts panel covers the bottom, so frame the top in the upper third
      if (camera.aspect < 0.8) camTo(0, 2.6, 5.0, 0, -0.9, 0, 1 - Math.exp(-dt * 3));
      else camTo(0, 1.55, 2.6, 0, 0.32, 0, 1 - Math.exp(-dt * 3));
    }
    if (screen === 'how') camTo(0, 10, 11, 0, 0, 0, 1 - Math.exp(-dt * 2));
    updateActors(dt);
    sparks.update(dt);
    waves.update(dt);
    if (match && (screen === 'battle' || screen === 'launch' || screen === 'roundEnd')) updateHud();
  }

  // camera with shake
  camState.shake *= Math.exp(-dt * 7);
  const sh = camState.shake;
  // narrow (portrait phone) screens: pull back so the whole stadium fits across
  const fit = screen === 'garage' ? 1 : Math.max(1, Math.pow(1.3 / camera.aspect, 0.85));
  _fitPos.copy(camState.pos).sub(camState.look).multiplyScalar(fit).add(camState.look);
  camera.position.copy(_fitPos).add(new THREE.Vector3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh));
  camera.lookAt(camState.look);
  const fix = window.__game?.fixCam; // test hook: hold the camera at a set place
  if (fix) { camera.position.set(...fix.pos); camera.lookAt(...fix.look); }
  renderer.render(scene, camera);
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ?patch-shot=1: title art only, for cover stills (no buttons or hints)
if (new URLSearchParams(location.search).has('patch-shot')) document.body.classList.add('shot');

// boot: compile shaders with everything visible once before showing the title
$('titleHint').textContent = matchMedia('(pointer: coarse)').matches ? 'Tap Battle to start' : 'Press any key, click, or press a controller button';
goTitle();
renderer.compile(scene, camera);
requestAnimationFrame(frame);
window.__game = {
  get screen() { return screen; }, get world() { return world; }, get match() { return match; }, pl,
  // test hook: run the battle forward by `sec` seconds of game time
  advance(sec) { if (!world) return; for (let i = 0; i < sec * 240; i++) { step(world, 1 / 240); for (const e of world.events) if (e.type === 'sleep' || e.type === 'out') this.lastEnd = world.t; world.events.length = 0; } },
};
