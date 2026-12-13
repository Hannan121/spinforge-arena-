// All sound is synthesized: no files to load.
let ctx, master, sfx, musicBus, noiseBuf;
const settings = { master: 0.8, music: 0.5 };
try { Object.assign(settings, JSON.parse(localStorage.getItem('spinforge.audio') || '{}')); } catch {}

export function audioSettings() { return settings; }
export function setVolume(kind, v) {
  settings[kind] = v;
  try { localStorage.setItem('spinforge.audio', JSON.stringify(settings)); } catch {} // storage can be missing
  if (!ctx) return;
  master.gain.value = settings.master;
  musicBus.gain.value = settings.music * 0.35;
}

export function unlockAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain(); master.gain.value = settings.master;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
    sfx = ctx.createGain(); sfx.gain.value = 0.9; sfx.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = settings.music * 0.35; musicBus.connect(master);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume();
}

const now = () => ctx.currentTime;

function noise(dur, type, f0, f1, gain, q = 1) {
  if (!ctx) return;
  const src = ctx.createBufferSource(); src.buffer = noiseBuf;
  src.playbackRate.value = 0.7 + Math.random() * 0.6;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, now()); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now() + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, now()); g.gain.exponentialRampToValueAtTime(0.0001, now() + dur);
  src.connect(f).connect(g).connect(sfx);
  src.start(); src.stop(now() + dur + 0.02);
}

function tone(freq, dur, type = 'sine', gain = 0.2, bend = 1, delay = 0, bus) {
  if (!ctx) return;
  const t0 = now() + delay;
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (bend !== 1) o.frequency.exponentialRampToValueAtTime(freq * bend, t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(bus ?? sfx);
  o.start(t0); o.stop(t0 + dur + 0.02);
}

export const sound = {
  click() { tone(880, 0.06, 'square', 0.06); },
  move() { tone(520, 0.04, 'triangle', 0.05); },
  lock() { tone(660, 0.08, 'square', 0.08); tone(990, 0.1, 'square', 0.06, 1, 0.05); },
  beep(hi) { tone(hi ? 1046 : 659, hi ? 0.35 : 0.14, 'square', 0.1); },
  perfect() { [784, 988, 1318].forEach((f, i) => tone(f, 0.18, 'triangle', 0.12, 1, i * 0.05)); },
  launch() {
    noise(0.45, 'bandpass', 700, 5200, 0.6, 2.5);
    tone(180, 0.45, 'sawtooth', 0.08, 4.5);
  },
  clash(strength, stole) {
    const s = Math.min(1, strength / 9);
    noise(0.08 + s * 0.1, 'highpass', 2500, 6000, 0.25 + s * 0.6);
    const base = 900 + Math.random() * 500;
    for (const [m, g] of [[1, 0.12], [2.76, 0.07], [5.4, 0.04]]) tone(base * m, 0.12 + s * 0.3, 'sine', g * (0.4 + s));
    if (stole) tone(300, 0.3, 'sawtooth', 0.05, 0.5);
  },
  // a deep, heavy crack: a protrusion caught the other rim
  smash(strength, stole) {
    const s = Math.min(1, strength / 10);
    noise(0.22 + s * 0.15, 'bandpass', 1800, 300, 0.7 + s * 0.4, 1.4);
    tone(110, 0.3, 'square', 0.12 + s * 0.08, 0.45);
    const base = 700 + Math.random() * 250;
    for (const [m, g] of [[1, 0.16], [2.4, 0.09], [4.1, 0.05]]) tone(base * m, 0.25 + s * 0.3, 'sine', g);
    if (stole) tone(300, 0.3, 'sawtooth', 0.05, 0.5);
  },
  // a quick, light tick: one of a rapid run of small hits
  barrage(strength) {
    const s = Math.min(1, strength / 6);
    noise(0.035, 'highpass', 4200, 7000, 0.12 + s * 0.2);
    tone(1700 + Math.random() * 700, 0.05, 'triangle', 0.04 + s * 0.04);
  },
  flip() { noise(0.25, 'bandpass', 900, 3500, 0.35, 3); tone(240, 0.12, 'square', 0.08, 1.6); tone(720, 0.14, 'triangle', 0.07, 1, 0.16); },
  wall(strength) {
    const s = Math.min(1, strength / 5);
    tone(140, 0.18, 'sine', 0.25 * s + 0.05, 0.5);
    noise(0.1, 'lowpass', 1200, 200, 0.2 * s + 0.05);
  },
  out() { noise(0.7, 'bandpass', 3000, 300, 0.5, 1.2); tone(500, 0.6, 'triangle', 0.1, 0.3); },
  sleep() { tone(400, 0.7, 'triangle', 0.1, 0.4); },
  shift() { tone(300, 0.12, 'square', 0.1, 2); tone(1200, 0.2, 'triangle', 0.08, 1, 0.08); },
  win() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.22, 'square', 0.08, 1, i * 0.11)); },
  lose() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, 1, i * 0.16)); },
  point() { tone(784, 0.12, 'square', 0.08); tone(1175, 0.2, 'square', 0.08, 1, 0.08); },
};

// Spin hum, one voice per top.
export function createHum() {
  if (!ctx) return { set() {}, stop() {} };
  const o = ctx.createOscillator(); o.type = 'sawtooth';
  const o2 = ctx.createOscillator(); o2.type = 'triangle';
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 3;
  const g = ctx.createGain(); g.gain.value = 0;
  o.connect(f); o2.connect(f); f.connect(g).connect(sfx);
  o.start(); o2.start();
  return {
    set(s, wobble, pan = 0) {
      const t = now();
      const fr = 70 + s * 230 + Math.sin(t * 30) * wobble * 40;
      o.frequency.setTargetAtTime(fr, t, 0.05);
      o2.frequency.setTargetAtTime(fr * 2.01, t, 0.05);
      f.frequency.setTargetAtTime(400 + s * 1600, t, 0.05);
      g.gain.setTargetAtTime(s > 0.01 ? 0.025 + s * 0.04 : 0, t, 0.08);
    },
    stop() { const t = now(); g.gain.setTargetAtTime(0, t, 0.05); o.stop(t + 0.3); o2.stop(t + 0.3); },
  };
}

// A small sequenced soundtrack: driving bass and drums for battle, a calmer pad for menus.
let musicTimer = null, step = 0, nextT = 0, mode = null;
const BPM = { menu: 96, battle: 138 };
const PROG = [[45, 52, 57], [41, 48, 53], [43, 50, 55], [40, 47, 52]]; // A minor-ish loop (midi)
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

export function playMusic(which) {
  if (!ctx) return;
  if (mode === which) return;
  mode = which;
  if (!musicTimer) {
    nextT = now() + 0.1; step = 0;
    musicTimer = setInterval(schedule, 50);
  }
}
export function stopMusic() { mode = null; }

function schedule() {
  if (!ctx || !mode) return;
  const spb = 60 / BPM[mode] / 4; // sixteenth notes
  while (nextT < now() + 0.2) {
    const bar = Math.floor(step / 16) % 4, s16 = step % 16;
    const chord = PROG[bar];
    if (mode === 'battle') {
      if (s16 % 4 === 0) kick(nextT);
      if (s16 % 8 === 4) snare(nextT);
      if (s16 % 2 === 1) hat(nextT);
      if ([0, 3, 6, 8, 11, 14].includes(s16)) note(mtof(chord[0] - 12), spb * 1.6, 'sawtooth', 0.12, nextT, 700);
      if (s16 === 0 || s16 === 10) note(mtof(chord[2] + 12), spb * 3, 'square', 0.035, nextT, 2400);
    } else {
      if (s16 === 0) for (const m of chord) note(mtof(m + 12), spb * 15, 'triangle', 0.05, nextT, 1800);
      if (s16 % 4 === 2) note(mtof(chord[s16 % 3] + 24), spb * 2, 'sine', 0.035, nextT, 3000);
      if (s16 === 0 || s16 === 8) note(mtof(chord[0] - 12), spb * 6, 'sine', 0.1, nextT, 400);
    }
    nextT += spb; step++;
  }
}

function note(freq, dur, type, gain, t0, cutoff) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(f).connect(g).connect(musicBus);
  o.start(t0); o.stop(t0 + dur + 0.05);
}
function kick(t0) {
  const o = ctx.createOscillator(); o.frequency.setValueAtTime(150, t0); o.frequency.exponentialRampToValueAtTime(45, t0 + 0.12);
  const g = ctx.createGain(); g.gain.setValueAtTime(0.5, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
  o.connect(g).connect(musicBus); o.start(t0); o.stop(t0 + 0.25);
}
function snare(t0) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1800;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.22, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.15);
  s.connect(f).connect(g).connect(musicBus); s.start(t0); s.stop(t0 + 0.2);
}
function hat(t0) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.06, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.04);
  s.connect(f).connect(g).connect(musicBus); s.start(t0, Math.random() * 0.5); s.stop(t0 + 0.06);
}
