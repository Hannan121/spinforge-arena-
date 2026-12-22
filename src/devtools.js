// The developer tuning panel: every value in src/tuning.js, editable while the game runs.
//
// Hidden: tap the title's logo, or the "Paused" heading, five times quickly, then give the
// developer password. Only the password's SHA-256 is stored here (DEV_HASH); change it with
//   node scripts/dev-password.mjs <new password>
// Once unlocked on a device it stays unlocked there until you press Lock.
//
// Changes are saved on this device only (localStorage) and apply at once to values the physics
// reads every step; values read when a top is made or launched (its body, the launch) apply
// from the next round. A DEV badge shows while any value differs from src/tuning.js.
// "Copy changes" gives JSON; `node scripts/apply-tuning.mjs changes.json` writes it into
// src/tuning.js, so values found here can be made the game's own.
//
// (This keeps casual players out, not a determined one: the game runs on their device.)
import { P, DEFAULTS, SECTIONS, LABELS, setParam } from './tuning.js';
import tuningSource from './tuning.js?raw';

const DEV_HASH = 'c63590a33a51ab0df3babf79efc5349652e4d9e69505c776e2cb1df0461d8f33';
const KEY = 'spinforge.dev';
let state = { unlocked: false, values: {} };
try { state = { ...state, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {} };

// saved changes apply as the game loads
for (const [k, v] of Object.entries(state.values)) {
  if (k in DEFAULTS && Number.isFinite(v)) setParam(k, v); else delete state.values[k];
}

// each value's notes: the comment lines just above it in tuning.js, and the one on its line
const NOTES = {};
{
  const lines = tuningSource.split('\n');
  let block = [];
  for (const line of lines) {
    const t = line.trim();
    if (t.startsWith('//')) { if (!t.startsWith('// ----------')) block.push(t.replace(/^\/\/\s?/, '')); continue; }
    const names = [...t.matchAll(/tune\('([A-Z0-9_]+)'/g)].map((m) => m[1]);
    if (names.length) {
      const inline = t.includes('; //') ? t.slice(t.indexOf('; //') + 4).trim() : '';
      const note = [...block, inline].filter(Boolean).join(' ');
      for (const n of names) NOTES[n] = note;
    }
    block = [];
  }
}

// ---------- SHA-256 (crypto.subtle needs a secure page; a phone on a LAN address isn't) ----------
function sha256Fallback(str) {
  const K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  const bytes = new TextEncoder().encode(str);
  const len = bytes.length, padded = new Uint8Array(((len + 9 + 63) >> 6) << 6);
  padded.set(bytes); padded[len] = 0x80;
  const dv = new DataView(padded.buffer);
  dv.setUint32(padded.length - 4, len * 8); dv.setUint32(padded.length - 8, Math.floor(len / 0x20000000));
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const w = new Uint32Array(64), r = (x, n) => (x >>> n) | (x << (32 - n));
  for (let o = 0; o < padded.length; o += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(o + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3), s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
      const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}
async function sha256(str) {
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return sha256Fallback(str);
}

// ---------- the panel ----------
const changed = () => Object.keys(state.values).filter((k) => state.values[k] !== DEFAULTS[k]);
let root = null, badge = null;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fmt = (v) => (Number.isInteger(v) ? String(v) : String(+v.toPrecision(6)));

function updateBadge() {
  if (!badge) { badge = el('button', 'dev-badge', 'DEV'); badge.onclick = () => state.unlocked && open(); document.body.appendChild(badge); }
  const n = changed().length;
  badge.hidden = n === 0;
  badge.textContent = `DEV ${n}`;
  badge.title = `${n} tuning value${n === 1 ? '' : 's'} changed on this device`;
}

function setValue(name, v) {
  setParam(name, v);
  if (v === DEFAULTS[name]) delete state.values[name]; else state.values[name] = v;
  save(); updateBadge();
}

function build() {
  root = el('div', 'dev-panel'); root.hidden = true;
  root.addEventListener('keydown', (e) => e.stopPropagation()); // keep typing out of the game's keys
  const head = el('div', 'dev-head');
  head.appendChild(el('h2', null, 'Developer tuning'));
  const count = el('span', 'dev-count');
  head.appendChild(count);
  const bar = el('div', 'dev-bar');
  const btn = (label, fn) => { const b = el('button', null, label); b.onclick = fn; bar.appendChild(b); return b; };
  const search = el('input'); search.type = 'search'; search.placeholder = 'Find a setting (name, code or note)';
  const out = el('textarea', 'dev-out'); out.hidden = true; out.rows = 6;
  btn('Close', () => close());
  btn('Copy changes', async () => {
    const json = JSON.stringify(Object.fromEntries(changed().map((k) => [k, state.values[k]])), null, 1);
    out.hidden = false; out.value = json; out.select();
    try { await navigator.clipboard.writeText(json); toast('Copied. node scripts/apply-tuning.mjs writes it into tuning.js'); } catch { toast('Select and copy the text below'); }
  });
  btn('Paste', () => {
    out.hidden = false;
    if (!out.value.trim()) { out.placeholder = 'Paste {"NAME": value, ...} here, then press Paste again'; out.focus(); return; }
    try {
      const obj = JSON.parse(out.value);
      let n = 0;
      for (const [k, v] of Object.entries(obj)) if (k in DEFAULTS && Number.isFinite(+v)) { setValue(k, +v); n++; }
      render(); toast(`${n} value${n === 1 ? '' : 's'} set`);
    } catch { toast('That isn\'t JSON'); }
  });
  btn('Reset all', () => { if (!confirm('Put every value back to src/tuning.js?')) return; for (const k of Object.keys(state.values)) setValue(k, DEFAULTS[k]); render(); });
  btn('Lock', () => { state.unlocked = false; save(); close(); toast('Locked. Your changes stay until you reset them.'); });
  const list = el('div', 'dev-list');
  const foot = el('p', 'dev-foot', 'Values the physics reads every step change at once; a top\'s body and the launch change from the next round. Saved on this device only.');
  root.append(head, bar, search, out, list, foot);
  document.body.appendChild(root);

  function render() {
    const q = search.value.trim().toLowerCase();
    list.textContent = '';
    count.textContent = `${changed().length} changed`;
    for (const sec of SECTIONS) {
      const names = sec.names.filter((n) => !q || n.toLowerCase().includes(q) || (LABELS[n] || '').toLowerCase().includes(q) || (NOTES[n] || '').toLowerCase().includes(q));
      if (!names.length) continue;
      const det = el('details'); det.open = !!q || names.some((n) => n in state.values);
      det.appendChild(el('summary', null, `${sec.title} (${names.length})`));
      for (const name of names) {
        const row = el('div', 'dev-row' + (name in state.values ? ' changed' : ''));
        const lab = el('label', 'dev-name', LABELS[name] || name);
        const inp = el('input'); inp.type = 'number'; inp.step = 'any'; inp.inputMode = 'decimal'; inp.value = fmt(P[name]);
        const def = el('span', 'dev-def', `${name} · default ${fmt(DEFAULTS[name])}`);
        const reset = el('button', 'dev-reset', '↺'); reset.title = 'Back to the default';
        reset.hidden = !(name in state.values);
        inp.onchange = () => {
          const v = Number(inp.value);
          if (!Number.isFinite(v)) { inp.value = fmt(P[name]); return; }
          setValue(name, v);
          row.classList.toggle('changed', name in state.values); reset.hidden = !(name in state.values);
          count.textContent = `${changed().length} changed`;
        };
        reset.onclick = () => { setValue(name, DEFAULTS[name]); inp.value = fmt(DEFAULTS[name]); row.classList.remove('changed'); reset.hidden = true; count.textContent = `${changed().length} changed`; };
        lab.appendChild(def);
        row.append(lab, inp, reset);
        if (NOTES[name]) row.appendChild(el('p', 'dev-note', NOTES[name]));
        det.appendChild(row);
      }
      list.appendChild(det);
    }
  }
  root.render = render;
  search.oninput = render;
}

function toast(msg) {
  const t = el('div', 'dev-toast', msg);
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2600);
}

function open() {
  if (!root) build();
  root.render(); root.hidden = false;
}
function close() { if (root) root.hidden = true; }

function askPassword() {
  const wrap = el('div', 'dev-lock');
  const box = el('form', 'dev-lock-box');
  box.appendChild(el('h2', null, 'Developer'));
  const inp = el('input'); inp.type = 'password'; inp.placeholder = 'Password'; inp.autocomplete = 'off';
  // (phone keyboards: no capitals, corrections or a trailing space slipped in)
  inp.setAttribute('autocapitalize', 'off'); inp.setAttribute('autocorrect', 'off'); inp.spellcheck = false;
  const show = el('label', 'dev-show'); const chk = el('input'); chk.type = 'checkbox';
  chk.onchange = () => { inp.type = chk.checked ? 'text' : 'password'; };
  show.append(chk, ' Show password');
  const msg = el('p', 'dev-msg', '');
  const ok = el('button', null, 'Unlock'); ok.type = 'submit';
  const cancel = el('button', null, 'Cancel'); cancel.type = 'button'; cancel.onclick = () => wrap.remove();
  box.append(inp, show, msg, ok, cancel);
  box.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Escape') wrap.remove(); });
  box.onsubmit = async (e) => {
    e.preventDefault();
    if ((await sha256(inp.value.trim())) === DEV_HASH) { state.unlocked = true; save(); wrap.remove(); open(); }
    else { msg.textContent = 'Not that one.'; inp.value = ''; inp.focus(); }
  };
  wrap.appendChild(box);
  document.body.appendChild(wrap);
  inp.focus();
}

// five quick taps on a hidden spot: the panel if unlocked, else the password
let taps = [];
export function devTap() {
  const now = performance.now();
  taps = taps.filter((t) => now - t < 3000);
  taps.push(now);
  if (taps.length < 5) return;
  taps = [];
  if (state.unlocked) open(); else askPassword();
}

export function initDevtools() {
  updateBadge();
}
