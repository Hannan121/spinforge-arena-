import './style.css';
import * as THREE from 'three';
import { BOLTS, RINGS, WHEELS, TRACKS, TIPS, PAINTS, RIVALS, DEFAULT_BUILD, DRAFTS, resolveBuild, byId, cleanBuild, buildName } from './parts.js';
import { profile } from './shapes.js';
import { WHEEL_SLIDERS, WHEEL_DEFAULTS, TIP_SLIDERS, TIP_DEFAULTS, TIP_KINDS, makeWheel, makeTip, registerCustom, customSave, cleanWheelParams, cleanTipParams, cleanName, newId, rEffRange } from './workshop.js';
import { STADIUMS } from './stadiums.js';
import { CONTENT_PROBLEMS } from './content/index.js';
import { createTop, createWorld, launch, step, judge, predictPath, gauge, leanDir } from './physics.js';
import { aiLaunch, DIFFICULTY, styleFor } from './ai.js';
import { createView, buildStadium, buildTop, buildMarker, createSparks, createTrail, createShockwaves, createPathLine, loadModels } from './render.js';
import { sound, unlockAudio, createHum, playMusic, setVolume, audioSettings } from './audio.js';
import { createInput } from './input.js';
import { P, MATCH_BACKSTOP } from './tuning.js';
import { devTap, initDevtools } from './devtools.js';

if (CONTENT_PROBLEMS.length) console.error('Problems in src/content (run npm run check):\n' + CONTENT_PROBLEMS.join('\n'));

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const view = createView($('c'));
// wheels modelled in Blender: once one has loaded, show it if it's on screen in the garage
loadModels([...WHEELS, ...RINGS], (w) => { const p = screen === 'garage' && resolveBuild(editing()).parts; if (p && (p.wheel.id === w.id || p.ring.id === w.id)) refreshGarage(); });
const { scene, camera, renderer } = view;
let audioReady = false;
const input = createInput($('c'), () => {
  unlockAudio();
  if (!audioReady) { audioReady = true; playMusic(screen === 'battle' ? 'battle' : 'menu'); }
});
const sparks = createSparks(scene);
const waves = createShockwaves(scene);
const pathLine = createPathLine(scene);
// practice: the whole path of the run, as dots that brighten toward the latest
const runTrace = createPathLine(scene, 1400, { color: '#7cf0c8', size: 0.16, stride: 1, fade: 'end' });
const raycaster = new THREE.Raycaster();

// ---------- what's saved between visits ----------
// build: your top (the garage's). oppBuild: the custom opponent. builds: the saved-builds
// library. camp: campaign progress and the two setups you bring. opts: menu choices.
const SAVE_KEY = 'spinforge.save';
let saved = {};
try { saved = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch {}
// parts made in the workshop join the part lists before any build is read
registerCustom(saved.custom, WHEELS, TIPS);
let build = cleanBuild({ ...DEFAULT_BUILD, ...(saved.build || {}) });
let oppBuild = cleanBuild(saved.oppBuild ?? RIVALS[0].build);
const library = (Array.isArray(saved.builds) ? saved.builds : [])
  .filter((b) => b && b.id && b.name)
  .map((b) => ({ id: String(b.id), name: String(b.name).slice(0, 24), build: cleanBuild(b.build) }));
const opts = { opp: 'random', diff: 'pro', stadium: 'classic', target: 3, you: 'garage', pYou: 'garage', pOpp: 'none', pDiff: 'pro', pStadium: 'classic', ...(saved.opts || {}) };
if (opts.rival) { opts.opp = opts.rival === 'random' ? 'random' : 'rival:' + opts.rival; delete opts.rival; } // older saves
for (const k of ['diff', 'pDiff']) if (!DIFFICULTY[opts[k]]) opts[k] = 'pro';
for (const k of ['stadium', 'pStadium']) opts[k] = byId(STADIUMS, opts[k]).id;
const camp = { beaten: 0, ...(saved.camp || {}) };
camp.deck = { a: 'garage', b: null, ...(saved.camp?.deck || {}) };
camp.beaten = Math.max(0, Math.min(RIVALS.length, camp.beaten | 0));
const persist = () => {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ build, oppBuild, opts, camp, builds: library, custom: customSave(WHEELS, TIPS) })); } catch {}
};

const PART_KEYS = ['bolt', 'ring', 'wheel', 'mode', 'track', 'trackSet', 'tip', 'tipSet', 'paint'];
const sameBuild = (a, b) => PART_KEYS.every((k) => (a[k] ?? null) === (b[k] ?? null));
const modeShort = (m) => m.name.replace(/ Mode$/, '');
// "Talon T85RF", plus the 4D mode and the tip's setting if it has them
function buildLabel(b) {
  const s = resolveBuild(b);
  return buildName(b) + (s.parts.mode ? ' ' + modeShort(s.parts.mode) : '') + (s.parts.setting ? ' ' + s.parts.setting.name : '');
}

// your top, or one of your saved builds
function youChoices() {
  return [{ id: 'garage', name: 'Your top', build }, ...library.map((s) => ({ id: 'saved:' + s.id, name: s.name, build: s.build }))];
}
const pickYou = (id) => youChoices().find((c) => c.id === id) ?? youChoices()[0];
// who you can fight: a rival, one of your saved builds, or the custom opponent
function oppChoices(withNone) {
  return [
    ...(withNone ? [{ id: 'none', name: 'No opponent', none: true }] : []),
    { id: 'random', name: 'Random rival', random: true },
    ...RIVALS.map((r) => ({ id: 'rival:' + r.id, name: r.name, title: r.title, build: r.build, style: r.style })),
    ...library.map((s) => ({ id: 'saved:' + s.id, name: s.name, title: '(saved build)', build: s.build })),
    { id: 'custom', name: 'Custom opponent', title: '(built in the garage)', build: oppBuild, custom: true },
  ];
}
const pickOpp = (list, id) => list.find((c) => c.id === id) ?? list[0];
const rivalOpp = (r) => ({ name: r.name, title: r.title, build: cleanBuild(r.build), style: r.style });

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
let actors = []; // { top, mesh, trail, hum, drop, side, preview?, dummy? }
let timeScale = 1, slowT = 0, roundOverT = 0, roundResult = null;
let demo = false;
let fast = false; // practice: fast-forward
let runStats = null; // practice: what the current run has done so far

function disposeActor(a) {
  scene.remove(a.mesh.root); a.hum?.stop();
  scene.remove(a.trail.mesh); a.trail.mesh.geometry.dispose();
  a.mesh.root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const m of [].concat(o.material)) m.dispose();
  });
}
function clearActors() {
  for (const a of actors) disposeActor(a);
  actors = [];
  if (markerP) { markerP.group.visible = false; markerO.group.visible = false; }
  pathLine.hide(); runTrace.hide(); $('launchWarn').hidden = true;
}

function makeActor(b, side, trailN = 48) {
  const top = createTop(b, side);
  const mesh = buildTop(top.stats);
  scene.add(mesh.root);
  const trail = createTrail(scene, side === 0 ? '#36e0ff' : '#ff4d6d', trailN);
  return { top, mesh, trail, hum: null, drop: 0, side };
}
// practice alone: a stand-in for the second top, parked far away where nothing meets it
function makeDummy(b) {
  const a = makeActor(b, 1);
  a.dummy = true;
  a.mesh.root.visible = false; a.trail.mesh.visible = false;
  Object.assign(a.top, { state: 'asleep', parked: true, x: 999, z: 999 });
  return a;
}
// tops sitting still in the stadium for the menus: at = [x, z]
function showPreview(list) {
  clearActors();
  actors = list.map((p, i) => {
    const a = makeActor(p.build, i);
    a.preview = true; a.at = p.at ?? [0, 0];
    a.trail.mesh.visible = false;
    return a;
  });
  return actors;
}

// ---------- UI helpers ----------
const screens = ['title', 'how', 'garage', 'workshop', 'campaign', 'custom', 'practice', 'hud', 'launch', 'tele', 'roundEnd', 'matchEnd', 'practiceEnd', 'pause'];
const MENU_SCREENS = ['title', 'how', 'garage', 'workshop', 'campaign', 'custom', 'practice', 'roundEnd', 'matchEnd', 'practiceEnd'];
const PREVIEW_SCREENS = ['garage', 'workshop', 'campaign', 'custom', 'practice'];
// the screens with one top up close, to turn round and zoom into
const BENCH = ['garage', 'workshop'];
const onBench = () => BENCH.includes(screen);
function show(...ids) {
  for (const s of screens) $(s).hidden = !ids.includes(s);
  $('inspectBar').hidden = !ids.some((s) => BENCH.includes(s));
  refocus();
}
let focusIdx = 0;
function navItems() {
  const top = !$('pause').hidden ? $('pause') : [...document.querySelectorAll('#ui section:not([hidden])')].filter((s) => s.querySelector('[data-nav]')).pop();
  return top ? [...top.querySelectorAll('[data-nav]')].filter((e) => !e.hidden && e.offsetParent !== null) : [];
}
function refocus() { focusIdx = 0; paintFocus(); }
function paintFocus() {
  const items = navItems();
  focusIdx = Math.min(focusIdx, Math.max(0, items.length - 1));
  document.querySelectorAll('.focus').forEach((e) => e.classList.remove('focus'));
  if (input.state.device === 'pad' || input.state.device === 'keyboard') {
    const it = items[focusIdx];
    it?.classList.add('focus');
    if (input.state.navigated) it?.scrollIntoView?.({ block: 'nearest' });
  }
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
// a button that needs a second press within 3 s (for deleting and resetting)
const armedAt = {};
function armed(key, el, text) {
  const now = performance.now();
  if (armedAt[key] && now - armedAt[key] < 3000) { armedAt[key] = 0; return true; }
  armedAt[key] = now;
  const was = el.textContent; el.textContent = text;
  setTimeout(() => { if (el.textContent === text) el.textContent = was; }, 3000);
  return false;
}

// menu navigation with keys / pad
function menuNav() {
  const items = navItems();
  if (input.pressed('back') && $('pause').hidden) {
    const sec = [...document.querySelectorAll('#ui section:not([hidden])')].pop();
    const b = sec?.querySelector('[data-back]');
    if (b && !b.hidden) { b.click(); return; }
  }
  if (!items.length) return;
  const moveFocus = (d) => { focusIdx = (focusIdx + d + items.length) % items.length; sound.move(); input.state.navigated = true; paintFocus(); };
  if (input.pressed('down')) moveFocus(1);
  if (input.pressed('up')) moveFocus(-1);
  const it = items[focusIdx];
  if (!it) return;
  if (input.pressed('left') || input.pressed('right')) {
    const d = input.pressed('left') ? -1 : 1;
    if (it.dataset.row) { cycleRow(it.dataset.row, d); }
    else if (it.dataset.slider) {
      const r = it.querySelector('input'), lo = +r.min || 0, hi = r.max === '' ? 1 : +r.max;
      r.value = Math.max(lo, Math.min(hi, +r.value + d * Math.max(+r.step || 0, (hi - lo) / 20)));
      r.dispatchEvent(new Event('input')); sound.move();
    }
  }
  if (input.pressed('confirm') && !it.dataset.row && !it.dataset.slider) { it.click(); }
}
document.addEventListener('mouseover', (e) => {
  const el = e.target.closest?.('[data-nav]');
  if (!el) return;
  const items = navItems(); const i = items.indexOf(el);
  if (i >= 0) { focusIdx = i; input.state.navigated = false; paintFocus(); }
});
document.addEventListener('click', (e) => { if (e.target.closest('button')) { unlockAudio(); sound.click(); } });

// ---------- option rows ----------
// Every ◀ value ▶ row in the menus. Each has a label and what a step left or right does.
const ROWS = {};
const defRow = (key, label, cycleFn) => (ROWS[key] = { label, cycle: cycleFn });
function cycle(list, id, d) {
  const i = list.findIndex((p) => p.id === id);
  return list[(i + d + list.length) % list.length].id;
}
function cycleKey(obj, key, d) { const ks = Object.keys(obj); return ks[(ks.indexOf(key) + d + ks.length) % ks.length]; }
function fillRows(el, keys) {
  $(el).innerHTML = keys.map((key) => `<div class="row" data-nav data-row="${key}"><span class="lbl">${ROWS[key].label}</span><button data-d="-1" aria-label="previous">◀</button><span class="val" id="v_${key}"></span><button data-d="1" aria-label="next">▶</button></div>`).join('');
  $(el).querySelectorAll('.row').forEach((row) => {
    row.querySelectorAll('button').forEach((b) => (b.onclick = (e) => { e.stopPropagation(); cycleRow(row.dataset.row, +b.dataset.d); }));
  });
}
function cycleRow(key, d) {
  sound.move();
  ROWS[key].cycle(d);
  lastRow = key;
  persist();
  refreshScreen();
}
function refreshScreen() {
  if (screen === 'garage') refreshGarage();
  else if (screen === 'workshop') refreshWorkshop();
  else if (screen === 'campaign') refreshCampaign();
  else if (screen === 'custom') refreshCustom();
  else if (screen === 'practice') refreshPractice();
}
const dim = (key, on) => { const r = document.querySelector(`[data-row="${key}"]`); if (r) r.style.opacity = on ? 1 : 0.35; };

// ---------- title ----------
$('btnCampaign').onclick = () => goCampaign();
$('btnCustom').onclick = () => goCustom();
$('btnPractice').onclick = () => goPractice();
$('btnGarage').onclick = () => goGarage({ target: 'me', done: goTitle, label: 'Done' });
$('btnHow').onclick = () => { screen = 'how'; show('how'); };
$('btnHowBack').onclick = () => goTitle();
$('btnHowBack').dataset.back = '';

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
  launch(actors[0].top, aiLaunch(actors[0].top.stats, stadium, r0.style, DIFFICULTY.champion));
  launch(actors[1].top, aiLaunch(actors[1].top.stats, stadium, r1.style, DIFFICULTY.champion));
  world = createWorld(stadium, actors[0].top, actors[1].top);
  roundResult = null; roundOverT = 0; timeScale = 1; fast = false;
}

// ---------- garage ----------
// The garage edits one build: your top, or the custom opponent (gctx.target). Done goes
// back to wherever it was opened from.
const PART_LISTS = { bolt: BOLTS, ring: RINGS, wheel: WHEELS, track: TRACKS, tip: TIPS, paint: PAINTS };
const PART_LABELS = { bolt: 'Face Bolt', ring: 'Energy Ring', wheel: 'Fusion Wheel', mode: '4D Mode', track: 'Spin Track', trackSet: 'Track Height', tip: 'Tip', tipSet: 'Tip Setting', paint: 'Colours' };
let gctx = { target: 'me', done: goTitle, label: 'Done' };
const editing = () => (gctx.target === 'opp' ? oppBuild : build);
function setEditing(b) { if (gctx.target === 'opp') oppBuild = b; else build = b; }
let lastRow = 'wheel';
let modeFrom = null; // the frame's place on the core before a mode change, to animate from

for (const key of PART_KEYS) {
  defRow(key, PART_LABELS[key], (d) => {
    const b = editing();
    if (key === 'mode') {
      const w = byId(WHEELS, b.wheel);
      if (!w.is4D) return;
      modeFrom = resolveBuild(b).rim;
      b.mode = cycle(w.modes, b.mode ?? w.modes[0].id, d);
      sound.flip();
      return;
    }
    if (key === 'trackSet') {
      const tr = byId(TRACKS, b.track);
      if (!tr.settings) return;
      b.trackSet = cycle(tr.settings, b.trackSet ?? tr.settings[0].id, d);
      sound.flip();
      return;
    }
    if (key === 'tipSet') {
      const t = byId(TIPS, b.tip);
      if (!t.settings) return;
      b.tipSet = cycle(t.settings, b.tipSet ?? t.settings[0].id, d);
      sound.flip();
      return;
    }
    b[key] = cycle(PART_LISTS[key], b[key], d);
    if (key === 'wheel') { const w = byId(WHEELS, b.wheel); b.mode = w.is4D ? w.modes[0].id : null; }
    if (key === 'tip') { const t = byId(TIPS, b.tip); b.tipSet = t.settings ? t.settings[0].id : null; }
    if (key === 'track') { const tr = byId(TRACKS, b.track); b.trackSet = tr.settings ? tr.settings[0].id : null; }
  });
}
fillRows('partRows', PART_KEYS);
const TYPE_COLOR = { Attack: '#ff5d5d', Defense: '#ffb000', Stamina: '#36e0ff', Balance: '#a46bff' };
const swatch = (c) => `<span class="sw" style="background:${c}"></span>`;

function goGarage(ctx, row = 'wheel') {
  gctx = ctx;
  screen = 'garage'; paused = false; demo = false;
  world = null;
  document.querySelector('#garage .left h2').textContent = ctx.target === 'opp' ? 'Custom opponent' : 'Your top';
  $('btnGarageDone').textContent = ctx.label;
  $('buildName').value = '';
  $('savedNote').textContent = '';
  lastRow = row;
  garageTab('parts');
  resetView(); setInspect(false);
  show('garage');
  playMusic('menu');
  refreshGarage();
}
$('btnGarageDone').onclick = () => { persist(); gctx.done(); };
// the garage's tabs (shown on portrait phones): parts, stats, saved builds
function garageTab(tab) {
  $('garage').dataset.tab = tab;
  document.querySelectorAll('#garage .gTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
}
document.querySelectorAll('#garage .gTabs button').forEach((b) => (b.onclick = () => garageTab(b.dataset.tab)));
$('btnGarageDone').dataset.back = '';

function refreshGarage() {
  const b = editing();
  const s = resolveBuild(b);
  const p = s.parts;
  $('v_bolt').textContent = p.bolt.name;
  $('v_ring').textContent = p.ring.name;
  $('v_wheel').innerHTML = `${esc(p.wheel.name)}${s.spin < 0 ? '<small>LEFT</small>' : ''}${p.wheel.custom ? '<small>MINE</small>' : ''}`;
  $('v_mode').textContent = p.mode ? p.mode.name : '—';
  dim('mode', !!p.mode);
  $('v_track').textContent = byId(TRACKS, b.track).name;
  $('v_trackSet').textContent = p.track.setting ? p.track.name : '—';
  dim('trackSet', !!p.track.setting);
  $('v_tip').innerHTML = `${esc(p.tip.name)}${p.tip.is4D ? '<small>4D</small>' : ''}${p.tip.custom ? '<small>MINE</small>' : ''}`;
  $('v_tipSet').textContent = p.setting ? p.setting.name : '—';
  dim('tipSet', !!p.setting);
  $('v_paint').innerHTML = swatch(p.paint.ring ?? p.ring.color) + p.paint.name;
  const descs = {
    bolt: 'Your emblem. Purely for style.', ring: p.ring.desc, wheel: p.wheel.desc,
    mode: p.mode ? `${p.mode.name}: ${p.mode.blurb} You can also switch modes before each launch.` : 'Only 4D wheels have modes.',
    track: p.track.desc, tip: p.tip.desc,
    trackSet: p.track.setting ? `${p.track.name}: ${p.track.blurb}` : 'Only a track you can set (VH) has heights.',
    tipSet: p.setting ? `${p.setting.name}: ${p.setting.blurb}. You can also turn the dial before each launch.` : 'Only dial tips have settings.',
    paint: `${p.paint.name}: a colour scheme for the whole top. Looks only; it changes nothing in battle.`,
  };
  // the part's tier (rookie, pro or champion: docs/part-tiers.md) leads its description
  const rowPart = { bolt: p.bolt, ring: p.ring, wheel: p.wheel, mode: p.wheel, track: byId(TRACKS, b.track), trackSet: byId(TRACKS, b.track), tip: p.tip, tipSet: p.tip }[lastRow ?? 'wheel'];
  const tier = rowPart?.tier ? `${rowPart.tier[0].toUpperCase()}${rowPart.tier.slice(1)} part. ` : '';
  $('partDesc').textContent = tier + (descs[lastRow] ?? p.wheel.desc);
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
  $('buildName').placeholder = `Name it (${buildName(b)})`;
  refreshSaved();

  // preview
  const [a] = showPreview([{ build: b }]);
  // a 4D mode change: the frame lifts off the core, turns round or over, and drops back on
  if (modeFrom && a.mesh.frame) a.modeAnim = { from: modeFrom, k: 0 };
  modeFrom = null;
  paintFocus();
}

// the saved-builds library
const MAX_SAVED = 30;
function refreshSaved() {
  const cur = editing();
  $('savedList').innerHTML = library.length
    ? library.map((s) => {
      const st = resolveBuild(s.build);
      return `<div class="saved${sameBuild(s.build, cur) ? ' on' : ''}" data-nav data-id="${s.id}"><span class="nm">${swatch(st.parts.paint.ring ?? st.parts.ring.color)}${esc(s.name)}<small>${buildLabel(s.build)} · ${st.type}</small></span><button class="del" aria-label="Delete ${esc(s.name)}">✕</button></div>`;
    }).join('')
    : '<div class="empty">No saved builds yet. Name this one and save it.</div>';
  $('savedList').querySelectorAll('.saved').forEach((el) => {
    el.onclick = () => {
      const s = library.find((x) => x.id === el.dataset.id);
      if (!s) return;
      const was = resolveBuild(editing());
      setEditing(cleanBuild(s.build));
      if (was.parts.wheel.id === s.build.wheel && was.parts.mode && was.parts.mode.id !== s.build.mode) modeFrom = was.rim;
      $('buildName').value = s.name;
      $('savedNote').textContent = `Loaded ${s.name}.`;
      sound.lock();
      persist();
      refreshGarage();
    };
    el.querySelector('.del').onclick = (e) => {
      e.stopPropagation();
      if (!armed('del' + el.dataset.id, e.currentTarget, 'Delete?')) return;
      const i = library.findIndex((x) => x.id === el.dataset.id);
      if (i < 0) return;
      const [gone] = library.splice(i, 1);
      $('savedNote').textContent = `Deleted ${gone.name}.`;
      persist();
      refreshSaved();
      paintFocus();
    };
  });
}
function saveBuild() {
  const b = editing();
  const name = ($('buildName').value.trim() || buildName(b)).slice(0, 24);
  const same = library.find((s) => s.name.toLowerCase() === name.toLowerCase());
  if (same) { same.build = cleanBuild(b); same.name = name; $('savedNote').textContent = `Updated ${name}.`; }
  else if (library.length >= MAX_SAVED) { $('savedNote').textContent = `You can keep ${MAX_SAVED} builds: delete one to save another.`; return; }
  else {
    library.push({ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, build: cleanBuild(b) });
    $('savedNote').textContent = `Saved ${name}. Pick it for battles, practice and your campaign setups.`;
  }
  $('buildName').value = name;
  $('buildName').blur();
  persist();
  sound.perfect();
  toast('BUILD SAVED');
  refreshSaved();
  paintFocus();
}
$('btnSaveBuild').onclick = saveBuild;
$('buildName').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); saveBuild(); }
  if (e.key === 'Escape') $('buildName').blur();
});

// ---------- workshop: design your own fusion wheels and tips ----------
// A design is a handful of settings (workshop.js turns them into a part). While you work on
// it the part is a draft, shown on your top; saving puts it in the part lists for good.
const WS_IDS = { wheel: '__wsWheel', tip: '__wsTip' };
// starting points for a wheel: the outlines of the stock wheels, roughly
const WHEEL_PRESETS = [
  { id: 'blade', name: 'Blades', p: { n: 3, depth: 0.3, width: 0.62, front: 0.04, back: 0.85 } },
  { id: 'hook', name: 'Hooks', p: { n: 3, depth: 0.24, width: 0.6, front: 0.4, back: 0.55 } },
  { id: 'heads', name: 'Heads', p: { n: 3, depth: 0.22, width: 0.3, front: 0.04, back: 0.04 } },
  { id: 'teeth', name: 'Teeth', p: { n: 6, depth: 0.16, width: 0.48, front: 0.04, back: 0.04 } },
  { id: 'spikes', name: 'Spikes', p: { n: 12, depth: 0.1, width: 0.85, front: 0.5, back: 0.5 } },
  { id: 'scallops', name: 'Scallops', p: { n: 8, depth: 0.06, width: 0.9, front: 1, back: 1 } },
  { id: 'wall', name: 'Wall', p: { n: 12, depth: 0.04, width: 0.9, front: 1, back: 1 } },
];
const ws = {
  kind: 'wheel', // or 'tip'
  editId: { wheel: null, tip: null }, // the saved part being changed (null: a new one)
  wheel: { ...WHEEL_DEFAULTS }, tip: { ...TIP_DEFAULTS }, preset: 'blade', rev: 0, ctx: null,
};
const wsList = () => (ws.kind === 'wheel' ? WHEELS : TIPS);
const wsParams = () => ws[ws.kind];
const wsDefaultName = () => `My ${ws.kind} ${wsList().filter((p) => p.custom).length + 1}`;
const wsName = () => cleanName($('wsName').value, ws.editId[ws.kind] ? byId(wsList(), ws.editId[ws.kind]).name : wsDefaultName());

defRow('wsKind', 'Make a', (d) => { ws.kind = ws.kind === 'wheel' ? 'tip' : 'wheel'; wsSyncName(); wsBuildControls(); });
defRow('wsBase', 'Start from', (d) => {
  ws.preset = cycle(WHEEL_PRESETS, ws.preset, d);
  Object.assign(ws.wheel, WHEEL_PRESETS.find((x) => x.id === ws.preset).p);
});
defRow('wsSpin', 'Spin', () => { ws.wheel.spin = -ws.wheel.spin; });
defRow('wsTipKind', 'Shape', (d) => { ws.tip.kind = cycle(TIP_KINDS, ws.tip.kind, d); });

// the controls for what's being made: rows, then a slider for each setting
function wsBuildControls() {
  fillRows('wsRows', ws.kind === 'wheel' ? ['wsKind', 'wsBase', 'wsSpin'] : ['wsKind', 'wsTipKind']);
  const sliders = ws.kind === 'wheel' ? WHEEL_SLIDERS : TIP_SLIDERS, p = wsParams();
  $('wsSliders').innerHTML = sliders.map((x) => `<label class="wsl" data-nav data-slider="${x.key}"><span class="lbl">${x.label}</span><input type="range" min="${x.min}" max="${x.max}" step="${x.step}" value="${p[x.key]}" aria-label="${x.label}" /><span class="v"></span></label>`).join('');
  $('wsSliders').querySelectorAll('input').forEach((r) => {
    r.oninput = () => { wsParams()[r.parentNode.dataset.slider] = +r.value; refreshWorkshop(); };
    // (arrow keys go to the menu, which steps the slider itself)
    r.addEventListener('keydown', (e) => { if (e.key.startsWith('Arrow')) e.preventDefault(); });
  });
  refreshWorkshop();
}

function wsSyncName() {
  const id = ws.editId[ws.kind];
  $('wsName').value = id ? byId(wsList(), id).name : '';
  $('wsName').placeholder = `Name it (${wsDefaultName()})`;
}

// the draft part for the current settings, and your top with it on
function wsDraft() {
  const id = WS_IDS[ws.kind], name = wsName();
  const part = ws.kind === 'wheel' ? makeWheel(cleanWheelParams(ws.wheel), { id, name, rev: ++ws.rev }) : makeTip(cleanTipParams(ws.tip), { id, name, rev: ++ws.rev });
  DRAFTS.set(id, part);
  return part;
}
function wsPreviewBuild() {
  const b = { ...editing() };
  if (ws.kind === 'wheel') { b.wheel = WS_IDS.wheel; b.mode = null; } else { b.tip = WS_IDS.tip; b.tipSet = null; }
  return b;
}

// rebuilding the 3D top is the slow part: at most a few times a second while a slider moves
let wsPrevAt = 0, wsPrevTimer = 0;
function wsPreview() {
  const now = performance.now(), wait = 140 - (now - wsPrevAt);
  if (wait > 0) { if (!wsPrevTimer) wsPrevTimer = setTimeout(() => { wsPrevTimer = 0; wsPreview(); }, wait); return; }
  wsPrevAt = now;
  if (screen === 'workshop') showPreview([{ build: wsPreviewBuild() }]);
}

function refreshWorkshop() {
  const part = wsDraft(), p = wsParams();
  const s = resolveBuild(wsPreviewBuild());
  // rows
  $('v_wsKind').textContent = ws.kind === 'wheel' ? 'Fusion wheel' : 'Tip';
  if (ws.kind === 'wheel') {
    $('v_wsBase').textContent = WHEEL_PRESETS.find((x) => x.id === ws.preset)?.name ?? '';
    $('v_wsSpin').textContent = p.spin < 0 ? 'Left' : 'Right';
  } else $('v_wsTipKind').textContent = TIP_KINDS.find((k) => k.id === p.kind).name;
  // slider readouts (weight at the rim: how far out that actually puts it)
  const sliders = ws.kind === 'wheel' ? WHEEL_SLIDERS : TIP_SLIDERS;
  $('wsSliders').querySelectorAll('.wsl').forEach((el) => {
    const x = sliders.find((q) => q.key === el.dataset.slider);
    const r = el.querySelector('input');
    if (+r.value !== p[x.key]) r.value = p[x.key];
    el.querySelector('.v').textContent = x.key === 'rim' ? `×${part.rEff.toFixed(2)}` : x.fmt(p[x.key]);
  });
  $('wsDesc').textContent = ws.kind === 'wheel'
    ? `${part.type}. ${wsWheelWords(s)} Its weight at the rim can reach ×${rEffRange(p.weight)[1].toFixed(2)} at ${p.weight}g: lighter wheels can push more of theirs out.`
    : wsTipWords(part);
  wsDrawCanvas(part);
  // ratings: the part, then the whole top with it on
  const bar = (label, v, color, txt, tip = '') => `<div class="st" title="${tip}"><span>${label}</span><span class="b"><i style="width:${Math.round(Math.max(0.03, Math.min(1, v)) * 100)}%;background:${color}"></i></span><span class="v">${txt}</span></div>`;
  const pct = (v) => Math.round(v * 100);
  const partBars = ws.kind === 'wheel'
    ? bar('Smash', s.smash, '#ff7a45', pct(s.smash), 'Deep, sheer protrusions with room in front: big hits that send tops flying') +
      bar('Barrage', s.barrage, '#ffd23f', pct(s.barrage), 'Many protrusions: rapid small hits that grind spin away') +
      bar('Deflect', s.smooth, '#7cf0c8', pct(s.smooth), 'A smooth rim: smash attacks slide off it') +
      bar('Weight', (p.weight - 34) / 14, '#c9d4f2', p.weight.toFixed(1) + 'g', 'Heavier: knocked back less, and more weight behind every hit') +
      bar('At rim', (part.rEff - 0.88) / 0.32, '#36e0ff', '×' + part.rEff.toFixed(2), 'Weight out at the rim: more spin, so more stamina')
    : bar('Grip', part.mu, '#ff5d5d', pct(part.mu), 'Grippy tips race around and attack') +
      bar('Balance', part.stab, '#36e0ff', pct(part.stab), 'Stands straight and shrugs off wobble') +
      bar('Spin cost', part.contact.spinDrag / 0.0045, '#ffb000', (part.contact.spinDrag * 1000).toFixed(1), 'How fast the floor eats its spin: lower spins longer') +
      bar('Hold', (part.kb + part.def + 0.1) / 0.4, '#c9d4f2', pct(Math.max(0, (part.kb + part.def + 0.1) / 0.4)), 'How hard it is to push off its spot');
  $('wsStats').innerHTML =
    `<div class="sub">The ${ws.kind === 'wheel' ? 'wheel' : 'tip'}</div><div class="grid2">${partBars}</div>` +
    `<div class="sub">On ${gctx.target === 'opp' ? 'the opponent' : 'your top'}</div>` +
    `<div><span class="badge" style="background:${TYPE_COLOR[s.type]};color:#081018">${s.type.toUpperCase()}</span><span class="badge" style="border:1px solid var(--edge)">${s.spin > 0 ? 'RIGHT SPIN' : 'LEFT SPIN'}</span></div>` +
    bar('Attack', s.atk, '#ff5d5d', pct(s.atk)) + bar('Defense', s.def, '#ffb000', pct(s.def)) + bar('Stamina', s.sta, '#36e0ff', pct(s.sta)) +
    `<p class="note">${esc(buildName(wsPreviewBuild()))}. Ratings are measured from the shape, so it fights the way it looks.</p>`;
  $('btnWsUse').textContent = gctx.target === 'opp' ? 'Put on opponent' : 'Put on my top';
  $('btnWsTest').hidden = gctx.target === 'opp';
  wsRefreshList();
  wsPreview();
  paintFocus();
}

function wsWheelWords(s) {
  if (s.smash > 0.6) return 'Deep, sheer faces: big smash hits.';
  if (s.barrage > 0.45) return 'Lots of protrusions: a barrage of rapid hits.';
  if (s.smooth > 0.75) return 'A smooth rim: smash attacks slide off it.';
  if (s.smash > 0.3) return 'Some bite, and some room to catch the other top.';
  return 'Ramped faces glance off rather than catch.';
}
function wsTipWords(t) {
  const k = t.params.kind;
  return k === 'flat' ? `Races round in flower patterns${t.params.grip > 0.6 ? ', rubber-fast but it burns spin' : ''}. Wider: bigger loops, less balance.`
    : k === 'ball' ? 'Rolls with hits in slow orbits and stays upright. Wider: harder to push, more grip.'
      : 'Stands still in the centre and spins long. Wider: a stout cone that is harder to push, for a little spin.';
}

// the outline from above (a wheel), or the tip from the side
function wsDrawCanvas(part) {
  const c = $('wsCanvas'), g = c.getContext('2d'), W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  if (ws.kind === 'wheel') {
    const cx = W / 2, cy = H / 2, R = W * 0.44, n = part.contacts, spin = part.spin;
    const at = (a) => { const u = ((((spin > 0 ? -a : a) / (Math.PI * 2)) * n) % 1 + 1) % 1; return profile(part.shape, u); };
    g.beginPath();
    for (let i = 0; i <= 720; i++) { const a = (i / 720) * Math.PI * 2, r = R * at(a); g.lineTo(cx + Math.cos(a) * r, cy - Math.sin(a) * r); }
    const gr = g.createRadialGradient(cx, cy, R * 0.2, cx, cy, R);
    gr.addColorStop(0, '#5d6b8c'); gr.addColorStop(1, '#c9d4f2');
    g.fillStyle = gr; g.fill();
    g.lineWidth = 2; g.strokeStyle = '#e8eeff'; g.stroke();
    // leading faces in orange: where the rim drops away the way it spins
    g.lineWidth = 4; g.strokeStyle = '#ff7a45'; g.lineCap = 'round';
    const N = 720;
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2;
      const r0 = at(a0), r1 = at(a1);
      const leading = spin > 0 ? r1 - r0 > 0.004 : r0 - r1 > 0.004; // the face the rim meets the other top with
      if (!leading) continue;
      g.beginPath(); g.moveTo(cx + Math.cos(a0) * R * r0, cy - Math.sin(a0) * R * r0); g.lineTo(cx + Math.cos(a1) * R * r1, cy - Math.sin(a1) * R * r1); g.stroke();
    }
    // hub, and an arrow for the spin
    g.fillStyle = '#1a2340'; g.beginPath(); g.arc(cx, cy, R * 0.3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#36e0ff'; g.lineWidth = 3;
    const a0 = Math.PI * 0.25, a1 = Math.PI * 1.15, rr = R * 0.18;
    g.beginPath(); g.arc(cx, cy, rr, -a1, -a0, spin < 0); g.stroke();
    const tip = spin > 0 ? -a0 : -a1, dir = spin > 0 ? 1 : -1;
    const tx = cx + Math.cos(tip) * rr, ty = cy + Math.sin(tip) * rr;
    const tg = tip + dir * Math.PI / 2;
    g.fillStyle = '#36e0ff'; g.beginPath();
    g.moveTo(tx + Math.cos(tg) * 9, ty + Math.sin(tg) * 9);
    g.lineTo(tx + Math.cos(tg + 2.4) * 8, ty + Math.sin(tg + 2.4) * 8);
    g.lineTo(tx + Math.cos(tg - 2.4) * 8, ty + Math.sin(tg - 2.4) * 8);
    g.fill();
    return;
  }
  // a tip from the side: its look's parts, floor at the bottom
  const S = Math.min((H * 0.7) / 0.16, (W * 0.44) / 0.15), fy = H * 0.84, cx = W / 2;
  const col = part.look.color ?? '#e8eeff';
  g.fillStyle = 'rgba(54,224,255,0.35)'; g.fillRect(8, fy, W - 16, 2);
  g.fillStyle = col; g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.5;
  const Y = (y) => fy - y * S;
  for (const q of part.look.parts) {
    g.beginPath();
    if (q.cone) { const [r, h] = q.cone; g.moveTo(cx, Y(0)); g.lineTo(cx + r * S, Y(h)); g.lineTo(cx - r * S, Y(h)); }
    else if (q.cyl) { const [rt, rb, h] = q.cyl, y = q.y ?? h / 2; g.moveTo(cx - rb * S, Y(y - h / 2)); g.lineTo(cx + rb * S, Y(y - h / 2)); g.lineTo(cx + rt * S, Y(y + h / 2)); g.lineTo(cx - rt * S, Y(y + h / 2)); }
    else if (q.ball != null) { g.ellipse(cx, Y(q.y ?? q.ball), q.ball * S, q.ball * (q.sy ?? 1) * S, 0, 0, Math.PI * 2); }
    else if (q.ribs) {
      const [r, h, k] = q.ribs, y = q.y ?? h / 2;
      g.fillStyle = 'rgba(0,0,0,0.25)';
      for (let i = 0; i < k; i++) { const x = Math.cos((i / k) * Math.PI * 2) * r; if (Math.sin((i / k) * Math.PI * 2) > 0) g.fillRect(cx + x * S - 1, Y(y + h / 2), 2, h * S); }
      g.fillStyle = col; continue;
    } else continue;
    g.closePath(); g.fill(); g.stroke();
  }
  // the track it sits under, coming down from above
  const tg = g.createLinearGradient(0, 0, 0, Y(0.12));
  tg.addColorStop(0, 'rgba(58,68,102,0)'); tg.addColorStop(1, 'rgba(58,68,102,1)');
  g.fillStyle = tg; g.fillRect(cx - 0.14 * S, 0, 0.28 * S, Y(0.12));
}

// the parts you've made: tap one to change it
function wsRefreshList() {
  const mine = [...WHEELS.filter((w) => w.custom), ...TIPS.filter((t) => t.custom)];
  $('wsList').innerHTML = mine.length
    ? mine.map((p) => {
      const kind = WHEELS.includes(p) ? 'wheel' : 'tip';
      const what = kind === 'wheel' ? `Wheel · ${p.type}${p.spin < 0 ? ' · left spin' : ''} · ${p.weight}g` : `Tip · ${TIP_KINDS.find((k) => k.id === p.params.kind).name}`;
      return `<div class="saved${ws.editId[kind] === p.id && ws.kind === kind ? ' editing' : ''}" data-nav data-id="${p.id}" data-kind="${kind}"><span class="nm">${esc(p.name)}<small>${what}</small></span><button class="del" aria-label="Delete ${esc(p.name)}">✕</button></div>`;
    }).join('')
    : '<div class="empty">Nothing yet. Name your design and save it: it joins your parts in the garage.</div>';
  $('wsList').querySelectorAll('.saved').forEach((el) => {
    el.onclick = () => {
      const kind = el.dataset.kind, part = byId(kind === 'wheel' ? WHEELS : TIPS, el.dataset.id);
      if (!part.custom) return;
      ws.kind = kind; ws.editId[kind] = part.id; ws[kind] = { ...part.params };
      wsSyncName();
      $('wsNote').textContent = `Changing ${part.name}. Save to keep the changes.`;
      sound.lock();
      wsBuildControls();
    };
    el.querySelector('.del').onclick = (e) => {
      e.stopPropagation();
      if (!armed('wsdel' + el.dataset.id, e.currentTarget, 'Delete?')) return;
      const list = el.dataset.kind === 'wheel' ? WHEELS : TIPS;
      const i = list.findIndex((p) => p.id === el.dataset.id && p.custom);
      if (i < 0) return;
      const [gone] = list.splice(i, 1);
      if (ws.editId[el.dataset.kind] === gone.id) { ws.editId[el.dataset.kind] = null; wsSyncName(); }
      // tops that used it go back to a stock part
      build = cleanBuild(build); oppBuild = cleanBuild(oppBuild);
      $('wsNote').textContent = `Deleted ${gone.name}. Builds that used it have the first stock ${el.dataset.kind} instead.`;
      persist();
      refreshWorkshop();
    };
  });
}

// keep the design as a part: a new one, or the one being changed
function wsSave() {
  const kind = ws.kind, list = wsList(), name = wsName();
  const same = list.find((p) => p.custom && p.name.toLowerCase() === name.toLowerCase() && p.id !== ws.editId[kind]);
  if (same) { $('wsNote').textContent = `You already have a ${kind} called ${same.name}: pick another name, or tap it in the list to change it.`; return null; }
  const old = ws.editId[kind] ? list.find((p) => p.id === ws.editId[kind]) : null;
  if (!old && list.filter((p) => p.custom).length >= 20) { $('wsNote').textContent = `You can keep 20 of your own ${kind}s: delete one to save another.`; return null; }
  const id = old ? old.id : newId(kind), rev = old ? old.rev + 1 : 0;
  const part = kind === 'wheel' ? makeWheel(cleanWheelParams(ws.wheel), { id, name, rev }) : makeTip(cleanTipParams(ws.tip), { id, name, rev });
  if (old) list[list.indexOf(old)] = part; else list.push(part);
  ws.editId[kind] = id;
  $('wsName').value = name;
  $('wsName').blur();
  $('wsNote').textContent = old ? `Updated ${name}.` : `Saved ${name}. It's in the garage's ${kind === 'wheel' ? 'Fusion Wheel' : 'Tip'} list now.`;
  persist();
  sound.perfect();
  toast(old ? 'PART UPDATED' : 'PART SAVED');
  refreshWorkshop();
  return part;
}
// save it and put it on the top being built in the garage
function wsUse() {
  const part = wsSave();
  if (!part) return null;
  const b = { ...editing() };
  if (ws.kind === 'wheel') { b.wheel = part.id; b.mode = null; } else { b.tip = part.id; b.tipSet = null; }
  setEditing(cleanBuild(b));
  lastRow = ws.kind;
  persist();
  return part;
}
function wsLeave() { DRAFTS.clear(); clearTimeout(wsPrevTimer); wsPrevTimer = 0; }

function goWorkshop() {
  ws.ctx = gctx;
  // start on what the garage was looking at: a part you made is opened to change
  ws.kind = lastRow === 'tip' || lastRow === 'tipSet' ? 'tip' : 'wheel';
  const p = resolveBuild(editing()).parts, cur = ws.kind === 'wheel' ? p.wheel : p.tip;
  if (cur.custom) { ws.editId[ws.kind] = cur.id; ws[ws.kind] = { ...cur.params }; }
  screen = 'workshop'; paused = false; demo = false; world = null;
  $('workshop').dataset.tab = 'design';
  wsTab('design');
  $('wsNote').textContent = cur.custom ? `Changing ${cur.name}. Save to keep the changes.` : '';
  Object.assign(insp, { yaw: 0, zoom: 1, touched: false }); focusRow = null;
  setInspect(false);
  show('workshop');
  wsSyncName();
  wsBuildControls();
}
function wsTab(tab) {
  $('workshop').dataset.tab = tab;
  document.querySelectorAll('#workshop .gTabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
}
document.querySelectorAll('#workshop .gTabs button').forEach((b) => (b.onclick = () => wsTab(b.dataset.tab)));
$('btnWorkshop').onclick = () => { persist(); goWorkshop(); };
$('btnWsSave').onclick = () => wsSave();
$('wsName').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); wsSave(); }
  if (e.key === 'Escape') $('wsName').blur();
});
$('wsName').addEventListener('input', () => { if (ws.kind === 'tip') refreshWorkshop(); }); // (a tip's short name comes from its name)
$('btnWsNew').onclick = () => {
  ws.editId[ws.kind] = null;
  ws[ws.kind] = ws.kind === 'wheel' ? { ...WHEEL_DEFAULTS } : { ...TIP_DEFAULTS };
  ws.preset = 'blade';
  wsSyncName();
  $('wsNote').textContent = `A new ${ws.kind}.`;
  wsBuildControls();
};
$('btnWsUse').onclick = () => { if (wsUse()) { wsLeave(); goGarage(ws.ctx, ws.kind); } };
$('btnWsTest').onclick = () => {
  if (!wsUse()) return;
  wsLeave();
  opts.pYou = 'garage'; persist();
  startMatch({ kind: 'practice' });
};
$('btnWsBack').onclick = () => { wsLeave(); goGarage(ws.ctx, ws.kind); };
$('btnWsBack').dataset.back = '';

// ---------- campaign ----------
// Fight every rival in order, each in their home stadium at their skill. You bring up to
// two setups, picked from your top and your saved builds, and can switch before any round.
let campPick = null; // the rival picked on the ladder (any beaten one, or the next)
defRow('deckA', 'Setup A', (d) => { camp.deck.a = cycle(youChoices(), camp.deck.a, d); });
defRow('deckB', 'Setup B', (d) => { camp.deck.b = cycle([{ id: null }, ...youChoices()], camp.deck.b, d); });
fillRows('deckRows', ['deckA', 'deckB']);
function deckSetups() {
  const a = pickYou(camp.deck.a);
  const out = [{ name: a.name, build: cleanBuild(a.build), slot: 'A' }];
  const b = camp.deck.b && youChoices().find((c) => c.id === camp.deck.b);
  if (b) out.push({ name: b.name, build: cleanBuild(b.build), slot: 'B' });
  return out;
}
function goCampaign() {
  match = null; paused = false; demo = false; world = null;
  screen = 'campaign';
  if (campPick == null || campPick > camp.beaten || campPick >= RIVALS.length) campPick = Math.min(camp.beaten, RIVALS.length - 1);
  setStadium(byId(STADIUMS, RIVALS[campPick].home));
  show('campaign');
  playMusic('menu');
  refreshCampaign();
}
function refreshCampaign() {
  const champ = camp.beaten >= RIVALS.length;
  $('ladder').innerHTML = (champ ? '<div class="champ">CHAMPION: you beat every blader</div>' : '') + RIVALS.map((r, i) => {
    const s = resolveBuild(r.build);
    const state = i < camp.beaten ? 'done' : i === camp.beaten ? 'next' : 'locked';
    const open = i <= camp.beaten;
    return `<div class="rung ${state}${i === campPick ? ' pick' : ''}"${open ? ` data-nav data-i="${i}"` : ''}><span class="n">${i + 1}</span><span class="who"><b>${r.name}</b> ${r.title}<small>${s.type} · ${byId(STADIUMS, r.home).name} · ${DIFFICULTY[r.skill].name}</small></span><span class="st">${{ done: 'BEATEN', next: 'NEXT', locked: 'LOCKED' }[state]}</span></div>`;
  }).join('');
  // keep the picked rival in view when the ladder has to scroll (short screens)
  const L = $('ladder'), pk = L.querySelector('.pick');
  if (pk && L.scrollHeight > L.clientHeight + 2) L.scrollTop += pk.getBoundingClientRect().top - L.getBoundingClientRect().top - (L.clientHeight - pk.offsetHeight) / 2;
  $('ladder').querySelectorAll('.rung[data-i]').forEach((el) => (el.onclick = () => {
    campPick = +el.dataset.i; sound.move();
    setStadium(byId(STADIUMS, RIVALS[campPick].home));
    refreshCampaign();
  }));
  const setups = deckSetups();
  const a = pickYou(camp.deck.a);
  $('v_deckA').innerHTML = `${esc(a.name)}<small>${buildName(a.build)}</small>`;
  const b = setups[1];
  $('v_deckB').innerHTML = b ? `${esc(b.name)}<small>${buildName(b.build)}</small>` : 'None';
  const r = RIVALS[campPick];
  const rs = resolveBuild(r.build);
  $('deckDesc').innerHTML =
    `<b>${r.name} ${r.title}</b>: ${rs.type}, ${buildLabel(r.build)}, in the ${byId(STADIUMS, r.home).name}. First to 3.` +
    `<span class="tip"><br>${library.length ? 'Pick your two setups from your top and your saved builds.' : 'Save builds in the garage to bring two different setups.'}` +
    ' Switch setup (and 4D mode) before each launch.</span>';
  $('btnCampFight').textContent = `Fight ${r.name}`;
  showPreview([{ build: setups[0].build, at: [-0.85, 0] }, { build: r.build, at: [0.85, 0] }]);
  paintFocus();
}
$('btnCampFight').onclick = () => startMatch({ kind: 'campaign', rivalIdx: campPick });
$('btnCampGarage').onclick = () => goGarage({ target: 'me', done: goCampaign, label: 'Back to campaign' });
$('btnCampReset').onclick = (e) => {
  if (!armed('reset', e.currentTarget, 'Press again to start over')) return;
  camp.beaten = 0; campPick = 0; persist();
  setStadium(byId(STADIUMS, RIVALS[0].home));
  toast('CAMPAIGN RESET'); refreshCampaign();
};
$('btnCampBack').onclick = () => goTitle();
$('btnCampBack').dataset.back = '';

// ---------- custom battle ----------
defRow('c_you', 'You', (d) => { opts.you = cycle(youChoices(), opts.you, d); });
defRow('c_opp', 'Opponent', (d) => { opts.opp = cycle(oppChoices(false), opts.opp, d); });
defRow('c_diff', 'Skill', (d) => { opts.diff = cycleKey(DIFFICULTY, opts.diff, d); });
defRow('c_stadium', 'Stadium', (d) => { opts.stadium = cycle(STADIUMS, opts.stadium, d); setStadium(byId(STADIUMS, opts.stadium)); });
const TARGETS = [1, 2, 3, 5, 7];
defRow('c_target', 'First to', (d) => { opts.target = TARGETS[(TARGETS.indexOf(opts.target) + d + TARGETS.length) % TARGETS.length]; });
fillRows('customRows', ['c_you', 'c_opp', 'c_diff', 'c_stadium', 'c_target']);

function oppDesc(c) {
  if (c.none) return 'Your top spins alone, so you can watch exactly how each launch plays out.';
  if (c.random) return 'A different rival each match.';
  const s = resolveBuild(c.build);
  return `<b>${esc(c.name)}</b> ${esc(c.title ?? '')}: ${s.type}, ${buildLabel(c.build)}.`;
}
function goCustom() {
  match = null; paused = false; demo = false; world = null;
  screen = 'custom';
  setStadium(byId(STADIUMS, opts.stadium));
  show('custom');
  playMusic('menu');
  refreshCustom();
}
function refreshCustom() {
  const you = pickYou(opts.you), opp = pickOpp(oppChoices(false), opts.opp);
  opts.you = you.id; opts.opp = opp.id;
  $('v_c_you').innerHTML = `${esc(you.name)}<small>${buildName(you.build)}</small>`;
  $('v_c_opp').textContent = opp.name;
  $('v_c_diff').textContent = DIFFICULTY[opts.diff].name;
  $('v_c_stadium').textContent = byId(STADIUMS, opts.stadium).name;
  $('v_c_target').textContent = `${opts.target} point${opts.target > 1 ? 's' : ''}`;
  $('customDesc').innerHTML = `${oppDesc(opp)}<span class="tip"><br>${byId(STADIUMS, opts.stadium).desc}<br>Ring out: 2 points. Outspin: 1.</span>`;
  $('btnCustomEditOpp').hidden = !opp.custom;
  showPreview([{ build: you.build, at: [-0.85, 0] }, ...(opp.build ? [{ build: opp.build, at: [0.85, 0] }] : [])]);
  paintFocus();
}
$('btnCustomGo').onclick = () => startMatch({ kind: 'custom' });
$('btnCustomEditMe').onclick = () => { opts.you = 'garage'; goGarage({ target: 'me', done: goCustom, label: 'Back to battle setup' }); };
$('btnCustomEditOpp').onclick = () => goGarage({ target: 'opp', done: goCustom, label: 'Back to battle setup' });
$('btnCustomBack').onclick = () => goTitle();
$('btnCustomBack').dataset.back = '';

// ---------- practice ----------
defRow('p_you', 'You', (d) => { opts.pYou = cycle(youChoices(), opts.pYou, d); });
defRow('p_opp', 'Opponent', (d) => { opts.pOpp = cycle(oppChoices(true), opts.pOpp, d); });
defRow('p_diff', 'Skill', (d) => { opts.pDiff = cycleKey(DIFFICULTY, opts.pDiff, d); });
defRow('p_stadium', 'Stadium', (d) => { opts.pStadium = cycle(STADIUMS, opts.pStadium, d); setStadium(byId(STADIUMS, opts.pStadium)); });
fillRows('practiceRows', ['p_you', 'p_opp', 'p_diff', 'p_stadium']);

function goPractice() {
  match = null; paused = false; demo = false; world = null;
  screen = 'practice';
  setStadium(byId(STADIUMS, opts.pStadium));
  show('practice');
  playMusic('menu');
  refreshPractice();
}
function refreshPractice() {
  const you = pickYou(opts.pYou), opp = pickOpp(oppChoices(true), opts.pOpp);
  opts.pYou = you.id; opts.pOpp = opp.id;
  $('v_p_you').innerHTML = `${esc(you.name)}<small>${buildName(you.build)}</small>`;
  $('v_p_opp').textContent = opp.name;
  $('v_p_diff').textContent = DIFFICULTY[opts.pDiff].name;
  dim('p_diff', !opp.none);
  $('v_p_stadium').textContent = byId(STADIUMS, opts.pStadium).name;
  $('practiceDesc').innerHTML = `${oppDesc(opp)}<span class="tip"><br>${byId(STADIUMS, opts.pStadium).desc}</span>`;
  $('btnPracticeEditOpp').hidden = !opp.custom;
  showPreview([{ build: you.build, at: opp.build ? [-0.85, 0] : [0, 0] }, ...(opp.build ? [{ build: opp.build, at: [0.85, 0] }] : [])]);
  paintFocus();
}
$('btnPracticeGo').onclick = () => startMatch({ kind: 'practice' });
$('btnPracticeEditMe').onclick = () => { opts.pYou = 'garage'; goGarage({ target: 'me', done: goPractice, label: 'Back to practice' }); };
$('btnPracticeEditOpp').onclick = () => goGarage({ target: 'opp', done: goPractice, label: 'Back to practice' });
$('btnPracticeBack').onclick = () => goTitle();
$('btnPracticeBack').dataset.back = '';

// ---------- match flow ----------
// match.kind: campaign, custom or practice. opp: who you fight (null: practice alone).
// setups: the builds you can switch between before a launch (two at most, in the campaign).
function startMatch(cfg) {
  let opp = null, setups, stadiumId, diff, target = 3;
  if (cfg.kind === 'campaign') {
    const r = RIVALS[cfg.rivalIdx];
    opp = rivalOpp(r);
    setups = deckSetups(); stadiumId = r.home; diff = DIFFICULTY[r.skill];
  } else {
    const prac = cfg.kind === 'practice';
    const you = pickYou(prac ? opts.pYou : opts.you);
    setups = [{ name: you.name, build: cleanBuild(you.build), slot: '' }];
    const c = pickOpp(oppChoices(prac), prac ? opts.pOpp : opts.opp);
    if (cfg.opp !== undefined) opp = cfg.opp;
    else if (c.random) opp = rivalOpp(RIVALS[Math.floor(Math.random() * RIVALS.length)]);
    else if (!c.none) opp = { name: c.name, title: c.title ?? '', build: cleanBuild(c.build), style: c.style ?? styleFor(resolveBuild(c.build)) };
    stadiumId = prac ? opts.pStadium : opts.stadium;
    diff = DIFFICULTY[prac ? opts.pDiff : opts.diff];
    target = prac ? 0 : opts.target;
  }
  match = {
    kind: cfg.kind, cfg, rivalIdx: cfg.rivalIdx, opp, setups, active: 0,
    score: [0, 0], round: 0, target, stadium: stadiumId, diff, runs: [], runNo: 0,
    get playerBuild() { return this.setups[this.active].build; },
  };
  startRound();
}
const practice = () => match?.kind === 'practice';
const solo = () => !!match && !match.opp;

let lstep = 'place';
let lockedAt = 0;
// axis: which way the bank tilts the top: 'side' (about the launch line, left or right of it)
// or 'pitch' (square to it, nose forward or back)
const pl = { x: 0, z: 2.5, aim: -Math.PI / 2, bank: 0.4, power: 0.8, perfect: false, axis: 'side' };
let meterT = 0, countdownT = 0, aiPlan = null;
let pathKey = '', powerPreview = 0.5;
let markerP = null, markerO = null;
const trailN = () => (practice() ? 140 : 48);

// relaunch: practice's "the same launch again", straight to the countdown
function startRound({ relaunch = false } = {}) {
  match.round++;
  demo = false; paused = false; fast = false;
  setStadium(byId(STADIUMS, match.stadium));
  clearActors();
  actors = [makeActor(match.playerBuild, 0, trailN()), match.opp ? makeActor(match.opp.build, 1) : makeDummy(match.playerBuild)];
  world = null; roundResult = null; roundOverT = 0; timeScale = 1;
  for (const a of actors) a.mesh.root.visible = false;
  screen = 'launch';
  const R = stadium.R;
  if (match.round === 1 && !relaunch) { pl.x = 0; pl.z = R * 0.45; pl.aim = Math.PI; }
  if (!relaunch) pl.perfect = false;
  clampLaunch();
  if (!markerP) { markerP = buildMarker('#36e0ff'); markerO = buildMarker('#ff4d6d'); scene.add(markerP.group, markerO.group); }
  markerP.group.visible = true; markerO.group.visible = false;
  $('hud').classList.toggle('solo', solo());
  show('hud', 'launch');
  updateHudStatic();
  playMusic('battle');
  input.flush();
  if (relaunch) beginCountdown();
  else setLaunchStep('place');
}

function setLaunchStep(s) {
  lstep = s; meterT = 0;
  document.querySelectorAll('#launch .steps span').forEach((e) => {
    const order = ['place', 'aim', 'angle', 'power'];
    e.classList.toggle('on', e.dataset.s === s);
    e.classList.toggle('done', order.indexOf(e.dataset.s) < order.indexOf(s));
  });
  $('angleMeter').hidden = s !== 'angle';
  if (s === 'angle') refreshAxis();
  $('powerMeter').hidden = s !== 'power';
  $('launch').hidden = s === 'countdown';
  const back = K('Backspace', 'right button');
  const txt = {
    place: K('<b>Click</b> a spot in the stadium to stand there. (Or move with the arrow keys and press <b>Space</b>.)', 'Move with the <b>left stick</b>, press the <b>bottom button</b> to stand there.', '<b>Drag</b> to where you stand, then tap <b>Lock</b>.'),
    aim: K(`Point the way your launcher moves as you rip (the ripcord flies out the other way): the way the top heads off. <b>Click</b> to lock. (Q/E or arrows turn, Space locks.) ${back} goes back.`, `Aim with the <b>left stick</b>, <b>bottom button</b> to lock. Right button goes back.`, '<b>Drag</b> toward where it heads off, then tap <b>Lock</b>.'),
    angle: K('Stop the needle: <b>flat</b> keeps spin and stays calm; <b>banked</b> races off. Lean it <b>left/right</b> to drive it on or curl it back, or <b>forward/back</b> (<b>X</b>) to curve it off to one side. The dotted line shows it. <b>Click</b> or <b>Space</b>.', 'Stop the needle with the <b>bottom button</b>: flat keeps spin, banked races off. <b>X</b> switches between leaning left/right and forward/back.', '<b>Tap</b> to stop the needle: <b>flat</b> keeps spin, <b>banked</b> races off. The button above it switches between leaning left/right and forward/back.'),
    power: K('Rip it! Stop in the <b>gold</b> for a perfect launch. Red means your grip slips. <b>Click</b> or <b>Space</b>.', 'Rip it! Stop in the <b>gold</b> with the <b>bottom button</b>. Red means your grip slips.', '<b>Tap</b> to rip! Stop in the <b>gold</b> for a perfect launch.'),
  }[s];
  if (txt) $('launchText').innerHTML = txt;
  refreshTouchButtons();
  refreshPrelaunch();
}
function refreshTouchButtons() {
  const t = touch();
  $('btnLock').hidden = !(t && (lstep === 'place' || lstep === 'aim'));
  $('btnLBack').hidden = !(t && ['aim', 'angle', 'power'].includes(lstep));
}
// before you pick your spot: switch setup (campaign) and 4D mode
function refreshPrelaunch() {
  if (!match) return;
  const p = resolveBuild(match.playerBuild).parts;
  const canSetup = match.setups.length > 1, canMode = !!p.mode, canTip = !!p.setting, canTrack = !!p.track.setting;
  $('prelaunch').hidden = lstep !== 'place' || (!canSetup && !canMode && !canTip && !canTrack);
  const key = (k, b) => (touch() ? '' : `<small>${pad() ? b : k}</small>`);
  const su = match.setups[match.active];
  $('btnSetupSwap').hidden = !canSetup;
  $('btnSetupSwap').innerHTML = `Setup ${su.slot}: <b>${esc(su.name)}</b>${key('C', 'X')}`;
  $('btnModeSwap').hidden = !canMode;
  if (canMode) $('btnModeSwap').innerHTML = `4D mode: <b>${modeShort(p.mode)}</b>${key('M', 'Y')}`;
  $('btnTipSwap').hidden = !canTip;
  if (canTip) $('btnTipSwap').innerHTML = `Tip: <b>${p.setting.name}</b>${key('T', 'LT')}`;
  $('btnTrackSwap').hidden = !canTrack;
  if (canTrack) $('btnTrackSwap').innerHTML = `Height: <b>${p.track.name}</b>${key('H', canTip ? '' : 'LT')}`;
}
function replacePlayerActor(from) {
  disposeActor(actors[0]);
  const a = makeActor(match.playerBuild, 0, trailN());
  if (from && a.mesh.frame) a.modeAnim = { from, k: 0 };
  actors[0] = a;
  pathKey = '';
  updateHudStatic();
  refreshPrelaunch();
}
function swapMode() {
  if (!match || lstep !== 'place') return;
  const b = match.playerBuild, w = byId(WHEELS, b.wheel);
  if (!w.is4D) return;
  const from = resolveBuild(b).rim;
  b.mode = cycle(w.modes, b.mode, 1);
  replacePlayerActor(from);
  sound.flip();
  toast(byId(w.modes, b.mode).name.toUpperCase());
}
// turn a dial tip to its next setting
function swapTip() {
  if (!match || lstep !== 'place') return;
  const b = match.playerBuild, t = byId(TIPS, b.tip);
  if (!t.settings) return;
  b.tipSet = cycle(t.settings, b.tipSet ?? t.settings[0].id, 1);
  replacePlayerActor(null);
  sound.flip();
  toast(`TIP: ${byId(t.settings, b.tipSet).name.toUpperCase()}`);
}
// set a VH track to its next height
function swapTrack() {
  if (!match || lstep !== 'place') return;
  const b = match.playerBuild, tr = byId(TRACKS, b.track);
  if (!tr.settings) return;
  b.trackSet = cycle(tr.settings, b.trackSet ?? tr.settings[0].id, 1);
  replacePlayerActor(null);
  sound.flip();
  toast(`HEIGHT: ${byId(tr.settings, b.trackSet).name.toUpperCase()}`);
}
function swapSetup() {
  if (!match || lstep !== 'place' || match.setups.length < 2) return;
  match.active = 1 - match.active;
  replacePlayerActor(null);
  sound.lock();
  const su = match.setups[match.active];
  toast(`SETUP ${su.slot}: ${su.name.toUpperCase()}`);
}
$('btnModeSwap').addEventListener('click', (e) => { e.stopPropagation(); swapMode(); });
$('btnTipSwap').addEventListener('click', (e) => { e.stopPropagation(); swapTip(); });
$('btnTrackSwap').addEventListener('click', (e) => { e.stopPropagation(); swapTrack(); });
$('btnSetupSwap').addEventListener('click', (e) => { e.stopPropagation(); swapSetup(); });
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
    if (input.pressed('mode')) swapMode();
    // (the pad's tip button sets a VH track's height when the tip has no settings)
    if (input.pressed('tipSet')) { if (byId(TIPS, match.playerBuild.tip).settings) swapTip(); else swapTrack(); }
    if (input.pressed('height')) swapTrack();
    if (input.pressed('setup')) swapSetup();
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
    // the needle swings from flat out to one side, back through flat and out to the other
    pl.bank = Math.sin(meterT * Math.PI * 2 / 3);
    if (input.pressed('axis') || axisReq) { axisReq = false; pl.axis = pl.axis === 'side' ? 'pitch' : 'side'; sound.move(); refreshAxis(); }
    const lean = leanOf(pl.bank, pl.axis, ghost.top.stats.spin);
    drawAngleMeter(lean, pl.axis);
    if (confirm) {
      sound.lock(); setLaunchStep('power');
      const m = Math.abs(pl.bank), dir = ' ' + leanWord(lean, pl.axis).toUpperCase();
      toast(m < 0.25 ? 'FLAT' : (m > 0.7 ? 'BANKED' : 'TILTED') + dir);
    }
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
    const key = [pl.x, pl.z, pl.aim, pl.bank, power].map((v) => v.toFixed(3)).join() + pl.axis;
    if (key !== pathKey) {
      pathKey = key;
      const res = predictPath(match.playerBuild, st, { x: pl.x, z: pl.z, aim: pl.aim, bank: pl.bank, power, axis: pl.axis }, 1.5);
      pathLine.set(res.pts, st.h, res.out, st.R);
      $('launchWarn').hidden = !res.out;
    }
  } else if (lstep !== 'countdown') { pathLine.hide(); pathKey = ''; $('launchWarn').hidden = true; }

  // markers and hovering tops
  const sx = pl.x, sz = pl.z;
  markerP.group.position.set(sx, st.h(Math.hypot(sx, sz)) + 0.03, sz);
  markerP.group.rotation.y = -pl.aim;
  markerP.arrow.visible = markerP.cord.visible = lstep !== 'place';
  markerP.mat.opacity = 0.65 + 0.25 * Math.sin(performance.now() / 150);
  ghost.mesh.root.visible = true;
  hoverTop(ghost, sx, sz, pl.aim, lstep === 'place' || lstep === 'aim' ? 0.15 : pl.bank, dt, lstep === 'place' || lstep === 'aim' ? 'side' : pl.axis);
  if (lstep === 'countdown' && aiPlan) {
    const o = aiPlan;
    markerO.group.visible = true;
    markerO.group.position.set(o.x, st.h(Math.hypot(o.x, o.z)) + 0.03, o.z);
    markerO.group.rotation.y = -o.aim;
    actors[1].mesh.root.visible = true;
    hoverTop(actors[1], o.x, o.z, o.aim, o.bank, dt, o.axis);
  }
}

function hoverTop(a, x, z, aim, bank, dt, axis = 'side') {
  const y = stadium.h(Math.hypot(x, z)) + 0.9 + Math.sin(performance.now() / 300) * 0.05;
  a.mesh.root.position.set(x, y, z);
  // bank: the launcher leans the top, the same lean the physics launches it with
  const [ex, ez] = leanDir(a.top.stats.spin, aim, axis), th = bank * P.MAX_BANK;
  _axis.set(Math.sin(th) * ex, Math.cos(th), Math.sin(th) * ez);
  a.mesh.tilt.quaternion.setFromUnitVectors(_up, _axis);
  a.mesh.spinner.rotation.y -= dt * 1.5 * a.top.stats.spin;
  a.mesh.blur.material.opacity = 0;
  animateMode(a, dt);
}

// a 4D mode change: the frame lifts off the core, turns round and/or over, drops back on
function animateMode(a, dt) {
  const m = a.mesh;
  if (!a.modeAnim || !m.frame) return;
  // sliding pieces don't lift off: the whole wheel just turns the other way round
  if (m.frame.userData.slide) { a.modeAnim = null; return; }
  const an = a.modeAnim, to = a.top.stats.rim, from = an.from;
  an.k = Math.min(1, an.k + dt / 0.8);
  const k = an.k, u = Math.min(1, Math.max(0, (k - 0.22) / 0.56));
  const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
  const f0 = from.flip ? Math.PI : 0, f1 = to.flip ? Math.PI : 0;
  // high enough to turn over clear of the core
  const lift = Math.min(1, k / 0.22, (1 - k) / 0.22) * (f0 !== f1 ? 0.66 : 0.32);
  m.frame.userData.pose(from.rot + (to.rot - from.rot) * e, f0 + (f1 - f0) * e, lift);
  if (k >= 1) a.modeAnim = null;
}

function beginCountdown() {
  if (match.opp) {
    const rs = actors[1].top.stats;
    const style = match.opp.style ?? styleFor(rs);
    aiPlan = aiLaunch(rs, stadium, style, match.diff);
    // don't stand on the player's spot
    for (let i = 0; i < 20 && Math.hypot(aiPlan.x - pl.x, aiPlan.z - pl.z) < 1.4; i++) aiPlan = aiLaunch(rs, stadium, style, match.diff);
  } else aiPlan = null;
  setLaunchStep('countdown');
  countdownT = 0;
}

function doLaunch() {
  launch(actors[0].top, { ...pl });
  if (aiPlan) launch(actors[1].top, aiPlan);
  world = createWorld(stadium, actors[0].top, actors[1].top);
  for (const a of actors) {
    if (a.dummy) continue;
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
  if (practice()) {
    runStats = { top: 0, sumR: 0, n: 0, maxR: 0, pts: [], nextPt: 0, traceT: 0 };
    $('tele').hidden = false;
    $('btnFast').classList.toggle('on', fast);
  }
}

// The lean as the player sees it, -1..1: about the launch line ('side'), + right of the aim
// and - left (a positive bank leans a right-spinner right, a left-spinner left: see launch()
// in physics.js); square to it ('pitch'), + forward and - back.
const leanOf = (bank, axis, spin) => (axis === 'pitch' ? bank : bank * spin);
const leanWord = (lean, axis) => (axis === 'pitch' ? (lean > 0 ? 'forward' : 'back') : lean > 0 ? 'right' : 'left');
// a bank in degrees for the practice log: '12° R', '12° fwd'
const bankTxt = (d, axis = 'side') => (d === 0 ? '0°' : `${Math.abs(d)}° ${axis === 'pitch' ? (d > 0 ? 'fwd' : 'back') : d > 0 ? 'R' : 'L'}`);
let axisReq = false;
$('btnAxis').addEventListener('click', (e) => { e.stopPropagation(); axisReq = true; });
function refreshAxis() {
  const side = pl.axis === 'side';
  const key = touch() ? '' : `<small>${pad() ? 'X' : 'X key'}</small>`;
  $('btnAxis').innerHTML = `Lean: <b>${side ? 'left / right' : 'forward / back'}</b>${key}`;
  $('lblNeg').textContent = side ? '◀ LEFT' : '◀ BACK';
  $('lblPos').textContent = side ? 'RIGHT ▶' : 'FORWARD ▶';
}

// v: the lean, -1 (fully banked left or back) .. 0 (flat) .. 1 (fully banked right or forward)
function drawAngleMeter(v, axis = 'side') {
  const c = $('angleCanvas'); const g = c.getContext('2d');
  g.clearRect(0, 0, c.width, c.height);
  const cx = 130, cy = 138, r = 118;
  // an arc over the top: flat straight up in the middle, banked left and right to each side
  const mid = Math.PI * 1.5, half = Math.PI * 0.36;
  g.lineWidth = 18; g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.arc(cx, cy, r, mid - half, mid + half); g.stroke();
  const a = mid + half * v;
  const grad = g.createLinearGradient(cx, cy - r, cx + Math.sign(v || 1) * r, cy - r * 0.4);
  grad.addColorStop(0, '#36e0ff'); grad.addColorStop(1, '#ff4d6d');
  g.strokeStyle = grad; g.beginPath(); g.arc(cx, cy, r, Math.min(mid, a), Math.max(mid, a)); g.stroke();
  // a tick at flat
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2;
  g.beginPath(); g.moveTo(cx, cy - r + 12); g.lineTo(cx, cy - r - 12); g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * (r + 6), cy + Math.sin(a) * (r + 6)); g.stroke();
  g.fillStyle = '#fff'; g.font = '700 22px Rajdhani, sans-serif'; g.textAlign = 'center';
  const deg = Math.round(Math.abs(v) * P.MAX_BANK * 180 / Math.PI);
  // on the side away from the needle, so it never crosses the number
  const word = axis === 'pitch' ? (v > 0 ? 'FWD' : 'BACK') : v > 0 ? 'R' : 'L';
  g.fillText(deg === 0 ? '0°' : deg + '° ' + word, cx - (v > 0 ? 1 : -1) * 52, cy - 22);
}

// ---------- battle ----------
const DT = 1 / 240;
let acc = 0;

// practice: track what the run does, a sample per physics step
function sampleRun() {
  const t = actors[0].top, rs = runStats;
  if (!rs || t.state !== 'spinning') return;
  const sp = Math.hypot(t.vx, t.vz), r = Math.hypot(t.x, t.z);
  rs.top = Math.max(rs.top, sp); rs.sumR += r; rs.n++; rs.maxR = Math.max(rs.maxR, r);
  if (world.t >= rs.nextPt) { rs.nextPt = world.t + 0.06; rs.pts.push([t.x - t.ax * t.l, t.z - t.az * t.l, null]); if (rs.pts.length > 1400) rs.pts.splice(0, 2); }
}
// practice: alone, the run ends when your top stops or leaves; against someone, as a battle
function practiceJudge() {
  if (!solo()) return judge(world);
  const t = actors[0].top;
  if (t.state === 'out' && world.t - t.endT > 0.9) return { finish: 'ringout', solo: true };
  if (t.state === 'asleep' && world.t - t.endT > 0.6) return { finish: 'outspin', solo: true };
  if (world.t > MATCH_BACKSTOP) return { finish: 'time', solo: true };
  return null;
}

function updateBattle(dt) {
  if (!world) return;
  if (slowT > 0) { slowT -= dt; timeScale = 0.3; } else timeScale = 1;
  const ff = practice() && fast && !roundResult ? 4 : 1;
  acc += dt * timeScale * ff;
  let n = 0;
  while (acc >= DT && n < 40 * ff) { step(world, DT); if (practice()) sampleRun(); acc -= DT; n++; }
  if (n >= 40 * ff) acc = 0;
  for (const e of world.events) handleEvent(e);
  world.events.length = 0;

  if (!roundResult) {
    const res = practice() ? practiceJudge() : judge(world);
    if (res) {
      if (demo) { roundResult = res; roundOverT = 0; }
      else if (practice()) endRun(res);
      else endRound(res);
    }
  } else {
    roundOverT += dt;
    if (demo && roundOverT > 2.5) startDemo();
  }
  if (practice() && runStats && screen === 'battle') {
    runStats.traceT -= dt;
    if (runStats.traceT <= 0) { runStats.traceT = 0.2; runTrace.set(runStats.pts, stadium.h, false, stadium.R); }
  }

  // camera follows the action
  const live = actors.filter((a) => !a.dummy && a.top.state !== 'out');
  let mx = 0, mz = 0;
  for (const a of live) { mx += a.top.x; mz += a.top.z; }
  if (live.length) { mx /= live.length; mz /= live.length; }
  const tdemo = performance.now() / 9000;
  if (demo) camTo(Math.sin(tdemo) * 11, 6.5, Math.cos(tdemo) * 11, 0, 0, 0, 1 - Math.exp(-dt * 2));
  else if (screen === 'practiceEnd') camTo(0, 12.5, 6.5, 0, 0, 0.6, 1 - Math.exp(-dt * 3));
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
      if (e.strength > 7 && !demo && !fast) slowT = 0.22;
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
    if (!demo) { if (!fast) slowT = 0.7; bannerShow(e.how === 'over' ? 'OVER THE WALL!' : 'RING OUT!', 900); input.rumble(1, 0.8, 300); }
  } else if (e.type === 'sleep') {
    sound.sleep();
  } else if (e.type === 'pop') {
    sound.shift();
    sparks.emit(e.top.x, e.top.y + 0.1, e.top.z, 18, '#ffd27a', 2.2, 1);
    const who = e.top.side === 0 ? 'YOUR' : (match?.opp?.name ?? 'RIVAL').toUpperCase() + "'S";
    if (!demo) toast(e.top.stats?.pop?.reverse ? `${who} CLAWS DRAW IN` : `${who} SHIELDS SPRING OUT`, 1500);
  } else if (e.type === 'shift') {
    sound.shift();
    const who = e.top.side === 0 ? 'YOUR' : (match?.opp?.name ?? 'RIVAL').toUpperCase() + "'S";
    if (!demo) toast(`${who} TIP SHIFTS: 4D ${e.top.stats.tip.after?.label ?? ''} MODE`, 1500);
  }
}

const FINISH = { ringout: 'RING OUT', outspin: 'OUTSPIN', decision: 'DECISION', draw: 'DRAW' };
function endRound(res) {
  roundResult = res;
  const pw = res.winner ? res.winner.side : -1;
  if (pw >= 0) match.score[pw] += res.points;
  updateHudStatic();
  const oname = match.opp.name;
  const names = ['You', oname];
  setTimeout(() => {
    bannerShow(`${FINISH[res.finish]}<small>${pw < 0 ? 'NO POINTS' : `${esc(names[pw]).toUpperCase()} +${res.points}`}</small>`, 1800);
    if (pw === 0) sound.point(); else if (pw === 1) sound.lose();
  }, res.finish === 'ringout' ? 500 : 250);
  setTimeout(() => {
    if (screen !== 'battle' || !match) return;
    for (const a of actors) a.hum?.stop(), (a.hum = null);
    const [p, o] = match.score;
    if (p >= match.target || o >= match.target) showMatchEnd(p > o);
    else {
      screen = 'roundEnd';
      $('reTitle').textContent = `Round ${match.round}`;
      const why = {
        ringout: pw === 0 ? `You knocked ${esc(oname)} out of the stadium.` : 'Your top was knocked out of the stadium.',
        outspin: pw === 0 ? `${esc(oname)}'s top stopped spinning first.` : 'Your top stopped spinning first.',
        decision: pw === 0 ? 'Time ran out; you had more spin left.' : 'Time ran out; your rival had more spin left.',
        draw: 'Both stopped together. No points.',
      }[res.finish];
      const swapHint = match.kind === 'campaign' && match.setups.length > 1 ? '<br>Switch setup before your next launch.' : '';
      $('reText').innerHTML = `${why}<br><br>Score: <b style="color:var(--c0)">${p}</b> - <b style="color:var(--c1)">${o}</b> &nbsp;(first to ${match.target})${swapHint}`;
      // the campaign: you fight with the setups you brought
      $('btnSwap').hidden = match.kind === 'campaign';
      show('hud', 'roundEnd');
    }
    input.flush();
  }, 2800);
}
function showMatchEnd(won) {
  screen = 'matchEnd';
  const [p, o] = match.score;
  const opp = match.opp;
  let title = won ? 'VICTORY' : 'DEFEAT';
  let text = `${p} - ${o} against <b>${esc(opp.name)} ${esc(opp.title)}</b>.<br>`;
  if (match.kind === 'campaign') {
    const i = match.rivalIdx, next = RIVALS[i + 1];
    if (won) {
      if (i >= camp.beaten) { camp.beaten = i + 1; persist(); }
      campPick = null;
      if (!next) { title = 'CHAMPION'; text += 'You beat every blader in the campaign.'; }
      else text += `Next up: <b>${next.name} ${next.title}</b> in the ${byId(STADIUMS, next.home).name}.`;
      $('btnRematch').textContent = next ? `Next: ${next.name}` : 'Fight again';
      $('btnRematch').onclick = () => startMatch({ kind: 'campaign', rivalIdx: next ? i + 1 : i });
    } else {
      text += 'Change setups or try another launch.';
      $('btnRematch').textContent = 'Try again';
      $('btnRematch').onclick = () => startMatch({ kind: 'campaign', rivalIdx: i });
    }
    $('btnToGarage').textContent = 'Campaign';
    $('btnToGarage').onclick = () => goCampaign();
  } else {
    text += won ? 'Your top held the arena.' : 'Rebuild, re-aim, and rip again.';
    $('btnRematch').textContent = 'Rematch';
    $('btnRematch').onclick = () => startMatch({ ...match.cfg, opp: match.opp });
    $('btnToGarage').textContent = 'Battle setup';
    $('btnToGarage').onclick = () => goCustom();
  }
  $('meTitle').textContent = title;
  $('meTitle').style.color = won ? 'var(--c0)' : 'var(--c1)';
  $('meText').innerHTML = text;
  won ? sound.win() : sound.lose();
  show('hud', 'matchEnd');
  playMusic('menu');
}
$('btnNext').onclick = () => startRound();
$('btnSwap').onclick = () => {
  build = cleanBuild(match.playerBuild);
  goGarage({ target: 'me', done: continueWithGarageBuild, label: 'Continue match' });
};
// back from the garage mid-match: fight on with the top you just built
function continueWithGarageBuild() {
  match.setups = [{ name: 'Your top', build: cleanBuild(build), slot: '' }];
  match.active = 0;
  startRound();
}
$('btnToTitle').onclick = () => goTitle();

// ---------- practice runs ----------
function endRun(res, early = false) {
  if (roundResult || !world) return;
  roundResult = res ?? { finish: 'stopped' };
  fast = false;
  const t = actors[0].top, rs = runStats ?? { top: 0, sumR: 0, n: 0, maxR: 0, pts: [] };
  const life = t.state === 'spinning' ? world.t : t.endT;
  let finish;
  if (roundResult.solo || roundResult.finish === 'stopped') {
    finish = { ringout: t.how === 'over' ? 'Over the wall' : 'Ring out', outspin: 'Spun down', time: 'Still spinning', stopped: 'Stopped early' }[roundResult.finish];
  } else {
    const w = roundResult.winner;
    finish = !w ? 'Draw' : `${w.side === 0 ? 'Won' : 'Lost'}: ${FINISH[roundResult.finish].toLowerCase()}`;
  }
  const run = {
    n: ++match.runNo, bank: Math.round(leanOf(pl.bank, pl.axis, t.stats.spin) * P.MAX_BANK * 180 / Math.PI), axis: pl.axis, power: Math.round(pl.power * 100), perfect: pl.perfect,
    life, top: rs.top, avgR: rs.n ? rs.sumR / rs.n / stadium.R : 0, maxR: rs.maxR / stadium.R, finish, build: buildLabel(match.playerBuild),
  };
  match.runs.unshift(run);
  if (match.runs.length > 8) match.runs.length = 8;
  runTrace.set(rs.pts, stadium.h, false, stadium.R);
  setTimeout(() => {
    if (!match || screen !== 'battle') return;
    for (const a of actors) a.hum?.stop(), (a.hum = null);
    showPracticeEnd(run);
  }, early ? 0 : 700);
}
function showPracticeEnd(run) {
  screen = 'practiceEnd';
  $('peTitle').textContent = `Run ${run.n}: ${run.finish}`;
  $('peText').innerHTML =
    `Lasted <b>${run.life.toFixed(1)} s</b>. Banked <b>${bankTxt(run.bank, run.axis)}</b> at <b>${run.power}%</b> power${run.perfect ? ' (a perfect rip)' : ''}.<br>` +
    `Top speed <b>${run.top.toFixed(1)}</b>. On average it ran <b>${Math.round(run.avgR * 100)}%</b> of the way out to the wall, and at most <b>${Math.round(run.maxR * 100)}%</b>.<br>` +
    `<span class="tip" style="color:#7cf0c8">The green dots trace its whole path.</span>`;
  const best = Math.max(...match.runs.map((r) => r.life));
  $('runLog').innerHTML = `<table><tr><th>#</th><th>Bank</th><th>Power</th><th>Lasted</th><th>Top spd</th><th>Avg out</th><th>Finish</th></tr>` +
    match.runs.map((r, i) => `<tr class="${i === 0 ? 'last' : ''}${r.life === best && match.runs.length > 1 ? ' best' : ''}" title="${esc(r.build)}"><td>${r.n}</td><td>${bankTxt(r.bank, r.axis)}</td><td>${r.power}%${r.perfect ? '★' : ''}</td><td>${r.life.toFixed(1)}s</td><td>${r.top.toFixed(1)}</td><td>${Math.round(r.avgR * 100)}%</td><td>${r.finish}</td></tr>`).join('') +
    `</table>`;
  show('hud', 'practiceEnd');
  input.flush();
}
$('btnRelaunch').onclick = () => startRound({ relaunch: true });
$('btnNewLaunch').onclick = () => startRound();
$('btnPracticeGarage').onclick = () => {
  build = cleanBuild(match.playerBuild);
  goGarage({ target: 'me', done: continueWithGarageBuild, label: 'Back to practice' });
};
$('btnPracticeLeave').onclick = () => goPractice();
$('btnPracticeLeave').dataset.back = '';
$('btnFast').addEventListener('click', (e) => { e.stopPropagation(); toggleFast(); });
$('btnEndRun').addEventListener('click', (e) => { e.stopPropagation(); if (screen === 'battle' && practice()) endRun(null, true); });
function toggleFast() {
  if (!practice() || screen !== 'battle') return;
  fast = !fast;
  $('btnFast').classList.toggle('on', fast);
  toast(fast ? 'FAST FORWARD ×4' : 'NORMAL SPEED', 700);
}

function updateHudStatic() {
  if (!match) return;
  const su = match.setups[match.active];
  $('n0').innerHTML = `YOU <small>${match.setups.length > 1 ? su.slot + ': ' : ''}${buildLabel(su.build)}</small>`;
  if (match.opp) $('n1').innerHTML = `<small>${buildLabel(match.opp.build)}</small> ${esc(match.opp.name).toUpperCase()}`;
  for (const i of [0, 1]) $('pp' + i).innerHTML = Array.from({ length: match.target }, (_, k) => `<b class="${k < match.score[i] ? 'on' : ''}"></b>`).join('');
  $('round').textContent = practice() ? `PRACTICE ${match.runNo + 1}` : `ROUND ${match.round}`;
}
function updateHud() {
  if (!match || !actors.length) return;
  for (const i of solo() ? [0] : [0, 1]) {
    const t = actors[i].top;
    const el = $('s' + i);
    // the bar empties where the top can no longer hold itself up, not at zero spin
    const k = t.state === 'spinning' ? gauge(t) : 0;
    el.style.width = Math.max(0, Math.min(100, k * 100)).toFixed(1) + '%';
    el.classList.toggle('low', k < 0.2 && t.state === 'spinning');
  }
  const wt = world ? world.t : 0;
  // (no countdown in a battle: it runs until a top stops, MATCH_LIMIT; practice alone shows its spin time)
  $('timer').textContent = solo() ? wt.toFixed(0) : P.MATCH_LIMIT > 0 ? Math.max(0, Math.ceil(P.MATCH_LIMIT - wt)) : '';
  if (practice() && world && runStats && !$('tele').hidden) {
    const t = actors[0].top, on = t.state === 'spinning';
    $('tTime').textContent = (on ? wt : t.endT).toFixed(1) + ' s';
    $('tSpin').textContent = on ? Math.round(gauge(t) * 100) + '%' : '—';
    $('tSpeed').textContent = on ? Math.hypot(t.vx, t.vz).toFixed(1) : '—';
    $('tTop').textContent = runStats.top.toFixed(1);
    $('tDist').textContent = on ? Math.round(Math.hypot(t.x, t.z) / stadium.R * 100) + '%' : '—';
    $('tLean').textContent = on ? Math.round(t.tilt * 180 / Math.PI) + '°' : '—';
  }
}

// ---------- pause ----------
function setPaused(p) {
  if (p === paused) return;
  paused = p;
  $('pause').hidden = !p;
  $('pauseHint').textContent = K('Esc resumes. Arrows and Enter work here too.', 'Start resumes. Left and right change a slider.', '');
  $('btnPauseEndRun').hidden = !(practice() && screen === 'battle');
  $('btnRestart').textContent = practice() ? 'New launch' : 'Restart round';
  $('btnQuit').textContent = match ? { campaign: 'Quit to campaign', custom: 'Quit to battle setup', practice: 'Leave practice' }[match.kind] : 'Quit to title';
  if (p) { $('volMaster').value = audioSettings().master; $('volMusic').value = audioSettings().music; for (const a of actors) a.hum?.set(0, 0); }
  refocus();
  input.flush();
}
$('btnResume').onclick = () => setPaused(false);
// hidden: five quick taps on the logo or the "Paused" heading open the developer tuning (devtools.js)
$('logo').addEventListener('click', devTap);
$('pauseTitle').addEventListener('click', devTap);
initDevtools();
$('btnRestart').onclick = () => { setPaused(false); match.round--; startRound(); };
$('btnPauseEndRun').onclick = () => { setPaused(false); if (screen === 'battle' && practice()) endRun(null, true); };
$('btnQuit').onclick = () => {
  setPaused(false);
  const kind = match?.kind;
  if (kind === 'campaign') goCampaign(); else if (kind === 'custom') goCustom(); else if (kind === 'practice') goPractice(); else goTitle();
};
$('volMaster').oninput = (e) => setVolume('master', +e.target.value);
$('volMusic').oninput = (e) => setVolume('music', +e.target.value);
addEventListener('blur', () => { if (screen === 'battle' || screen === 'launch') setPaused(true); });

// ---------- per-frame visuals for tops ----------
const _axis = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function updateActors(dt) {
  for (const a of actors) {
    const t = a.top, m = a.mesh;
    if (a.dummy) continue;
    if (a.preview) {
      const [x, z] = previewSpot(a);
      m.root.position.set(x, stadium.h(Math.hypot(x, z)) + 0.02, z);
      // (in the garage, once you're turning it round yourself, it holds still)
      if (!(onBench() && insp.touched)) {
        m.root.rotation.y += dt * 0.4;
        m.spinner.rotation.y -= dt * 2 * t.stats.spin;
      }
      m.tilt.quaternion.identity();
      m.blur.material.opacity = 0;
      animateMode(a, dt);
      continue;
    }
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
    // spring-out pieces: they shoot out, overshoot a little and settle
    if (m.frame?.userData.setOut) {
      a.popT = t.popped ? (a.popT ?? 0) + dt : 0;
      const p = a.popT;
      m.frame.userData.setOut(p <= 0 ? 0 : p < 0.12 ? p / 0.12 : 1 + 0.09 * Math.sin((p - 0.12) * 32) * Math.exp(-(p - 0.12) * 9));
    }
    a.hum?.set(t.state === 'spinning' ? t.s : 0, Math.min(1, t.tilt * 2 + (t.onRim ? 0.6 : 0)));
  }
}
// menu previews: two tops side by side, or one behind the other on a tall, narrow screen
function previewSpot(a) {
  const [x, z] = a.at;
  if (camera.aspect >= 0.8 || x === 0) return [x, z];
  return [x * 0.55, x > 0 ? -0.7 : 0.45];
}

// The 3D view sits beside the menu panels: aim the camera so the tops are centred in the
// part of the screen the panels leave free.
// ---------- the garage: turn the top round and zoom into its parts ----------
// Drag (or Q/E, or the right stick) to turn it, scroll or pinch (or +/-) to zoom, double-click
// to put the view back. Changing a part's row looks at that part. While you're looking
// round, the top holds still.
const insp = { yaw: 0, pitch: 0.44, zoom: 1, touched: false, on: false };
const ZOOM_MIN = 0.3, ZOOM_MAX = 2;
const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
// where on the top each row looks (part of its height, from the tip up), how close, and from
// how high (the tip and track from the side, under the wheel)
const FOCUS = {
  bolt: [0.98, 0.42, 0.5], ring: [0.84, 0.48, 0.5], wheel: [0.62, 0.56, 0.42], mode: [0.62, 0.56, 0.42],
  track: [0.34, 0.38, 0.12], trackSet: [0.34, 0.38, 0.12], tip: [0.12, 0.3, 0.05], tipSet: [0.12, 0.3, 0.05], paint: [0.55, 0.85, 0.44],
  // the workshop: the whole wheel from above, so its outline shows, or the whole tip
  wsWheel: [0.62, 0.86, 0.9], wsTip: [0.16, 0.46, 0.14],
};
let focusRow = null;
function resetView() { Object.assign(insp, { yaw: 0, pitch: (FOCUS[lastRow] ?? FOCUS.wheel)[2], zoom: 1, touched: false }); focusRow = lastRow; }
function setInspect(on) {
  $('inspectHint').textContent = touch() ? 'Drag to turn · pinch to zoom' : 'Drag to turn · scroll to zoom';
  insp.on = on;
  for (const id of BENCH) $(id).classList.toggle('inspecting', on);
  $('inspectBar').classList.toggle('inspecting', on);
  $('btnInspect').textContent = on ? 'Parts' : 'Inspect';
  refocus();
}
$('btnZoomIn').onclick = () => { insp.zoom = clampN(insp.zoom / 1.35, ZOOM_MIN, ZOOM_MAX); insp.touched = true; };
$('btnZoomOut').onclick = () => { insp.zoom = clampN(insp.zoom * 1.35, ZOOM_MIN, ZOOM_MAX); insp.touched = true; };
$('btnViewReset').onclick = () => resetView();
$('btnInspect').onclick = () => setInspect(!insp.on);
{
  const cv = $('c'), pts = new Map();
  let pinch0 = 0, zoom0 = 1;
  const spread = () => { const [a, b] = [...pts.values()]; return Math.max(10, Math.hypot(a.x - b.x, a.y - b.y)); };
  cv.addEventListener('pointerdown', (e) => {
    if (!onBench()) return;
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 2) { pinch0 = spread(); zoom0 = insp.zoom; }
  });
  cv.addEventListener('pointermove', (e) => {
    const p = pts.get(e.pointerId);
    if (!onBench() || !p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 1) { insp.yaw -= dx * 0.009; insp.pitch = clampN(insp.pitch + dy * 0.007, -0.35, 1.4); }
    else if (pts.size === 2) insp.zoom = clampN((zoom0 * pinch0) / spread(), ZOOM_MIN, ZOOM_MAX);
    if (Math.abs(dx) + Math.abs(dy) > 1) insp.touched = true;
  });
  const end = (e) => pts.delete(e.pointerId);
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end); cv.addEventListener('pointerleave', end);
  cv.addEventListener('wheel', (e) => {
    if (!onBench()) return;
    e.preventDefault();
    insp.zoom = clampN(insp.zoom * Math.exp(e.deltaY * 0.0015), ZOOM_MIN, ZOOM_MAX);
    insp.touched = true;
  }, { passive: false });
  cv.addEventListener('dblclick', () => { if (onBench()) resetView(); });
  addEventListener('keydown', (e) => {
    if (!onBench() || e.target instanceof HTMLInputElement) return;
    if (e.key === '+' || e.key === '=') $('btnZoomIn').click();
    if (e.key === '-' || e.key === '_') $('btnZoomOut').click();
  });
}
const _gTarget = new THREE.Vector3();
let viewShift = null; // where on screen the garage's top should sit (the space the panels leave)
function garageCamera(dt, k, portrait) {
  // turning with keys or the right stick
  const turn = (input.held('rotR') ? 1 : 0) - (input.held('rotL') ? 1 : 0) + (input.state.stickR?.x ?? 0);
  if (turn) { insp.yaw -= turn * dt * 2.2; insp.touched = true; }
  const sy = input.state.stickR?.y ?? 0;
  if (Math.abs(sy) > 0.2) { insp.zoom = clampN(insp.zoom * Math.exp(sy * dt * 1.6), ZOOM_MIN, ZOOM_MAX); insp.touched = true; }
  // the free space: above the sheet on a portrait phone, between the panels otherwise
  let cx = innerWidth / 2, cy = innerHeight / 2, room = 1;
  if (!insp.on) {
    const sheet = document.querySelector(`#${screen} .gTabs`);
    if (portrait && sheet && sheet.offsetParent) {
      // between the view buttons and the parts sheet
      const top = sheet.getBoundingClientRect().top, above = $('inspectBar').getBoundingClientRect().bottom + 4;
      cy = (above + Math.max(above + 60, top)) / 2; room = Math.max(0.16, (top - above) / innerHeight);
    } else if (!portrait) {
      const l = document.querySelector(`#${screen} .panel.left`)?.getBoundingClientRect();
      const r = document.querySelector(`#${screen} .panel.right`)?.getBoundingClientRect();
      const a = l ? l.right : 0, b = r ? r.left : innerWidth;
      cx = (a + b) / 2; room = Math.max(0.12, (b - a) / innerWidth) * camera.aspect;
    }
  }
  viewShift = { x: innerWidth / 2 - cx, y: innerHeight / 2 - cy };
  // what to look at: the part on the row last changed, from that far back
  const a = actors[0], m = a?.mesh;
  // (the workshop looks at the part being designed)
  const row = screen === 'workshop' ? (ws.kind === 'wheel' ? 'wsWheel' : 'wsTip') : lastRow;
  const [part, near, pitch] = FOCUS[row] ?? FOCUS.wheel;
  // a new row: swing round to look at that part afresh
  if (focusRow !== row) { focusRow = row; insp.pitch = pitch; insp.zoom = 1; }
  const base = m ? m.root.position.y : 0, height = m ? m.height : 0.6;
  _gTarget.set(m ? m.root.position.x : 0, base + height * part, m ? m.root.position.z : 0);
  const back = Math.min(2, Math.max(1, 0.5 / room));
  // never closer than just outside the part: clear of the wheel's rim, or of the track for
  // the parts under it
  const d = Math.max(part < 0.4 ? 0.62 : 0.95, 2.9 * back * near * insp.zoom);
  const cp = Math.cos(insp.pitch);
  const kk = insp.touched ? 1 - Math.exp(-dt * 14) : 1 - Math.exp(-dt * 5);
  camTo(_gTarget.x + d * cp * Math.sin(insp.yaw), _gTarget.y + d * Math.sin(insp.pitch), _gTarget.z + d * cp * Math.cos(insp.yaw), _gTarget.x, _gTarget.y, _gTarget.z, kk);
}

function menuCamera(dt) {
  const k = 1 - Math.exp(-dt * 3);
  const portrait = camera.aspect < 0.8;
  if (onBench()) { garageCamera(dt, k, portrait); return; }
  if (portrait) { camTo(0, 3.2, 6.0, 0, -1.1, 0, k); return; }
  const two = actors.length > 1;
  const d = two ? 4.3 : 3.0, h = two ? 2.3 : 1.6;
  // shift sideways so x = 0 lands in the middle of the free space left of the panel
  const panel = document.querySelector(`#${screen} .panel`);
  const left = panel ? panel.getBoundingClientRect().left : innerWidth;
  const ndc = left / innerWidth - 1;
  const half = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect * Math.hypot(d, h - 0.3);
  const sx = -ndc * half;
  camTo(sx, h, d, sx, 0.3, 0, k);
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
    if (MENU_SCREENS.includes(screen)) menuNav();
    if (screen === 'launch') updateLaunch(dt);
    if (screen === 'battle' && input.pressed('fast')) toggleFast();
    if (screen === 'battle' || screen === 'roundEnd' || screen === 'matchEnd' || screen === 'practiceEnd' || (screen === 'title' && demo)) updateBattle(dt);
    if (PREVIEW_SCREENS.includes(screen)) menuCamera(dt);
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
  const fit = PREVIEW_SCREENS.includes(screen) ? 1 : Math.max(1, Math.pow(1.3 / camera.aspect, 0.85));
  _fitPos.copy(camState.pos).sub(camState.look).multiplyScalar(fit).add(camState.look);
  camera.position.copy(_fitPos).add(new THREE.Vector3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh));
  camera.lookAt(camState.look);
  const fix = window.__game?.fixCam; // test hook: hold the camera at a set place
  if (fix) { camera.position.set(...fix.pos); camera.lookAt(...fix.look); }
  // the garage centres its top in the space its panels leave
  if (onBench() && viewShift && !fix) camera.setViewOffset(innerWidth, innerHeight, viewShift.x, viewShift.y, innerWidth, innerHeight);
  else if (camera.view?.enabled) camera.clearViewOffset();
  // close-ups in the garage need a nearer near plane
  const near = onBench() ? 0.02 : 0.1;
  if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
  renderer.render(scene, camera);
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ?patch-shot=1: title art only, for cover stills (no buttons or hints)
if (new URLSearchParams(location.search).has('patch-shot')) document.body.classList.add('shot');

// boot: compile shaders with everything visible once before showing the title
$('titleHint').textContent = matchMedia('(pointer: coarse)').matches ? 'Tap a mode to start' : 'Arrows or a controller choose, Enter or the bottom button picks';
goTitle();
renderer.compile(scene, camera);
requestAnimationFrame(frame);
window.__game = {
  get screen() { return screen; }, get world() { return world; }, get match() { return match; }, get actors() { return actors; },
  get lstep() { return lstep; }, pl, camp, library,
  go: { campaign: goCampaign, custom: goCustom, practice: goPractice, title: goTitle },
  startMatch, endRun: () => endRun(null, true),
  // test hook: run the battle forward by `sec` seconds of game time
  advance(sec) { if (!world) return; for (let i = 0; i < sec * 240; i++) { step(world, 1 / 240); if (practice()) sampleRun(); for (const e of world.events) if (e.type === 'sleep' || e.type === 'out') this.lastEnd = world.t; world.events.length = 0; } },
};
