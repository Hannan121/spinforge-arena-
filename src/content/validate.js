// Checks the content folder: every entry has what the game needs, ids are unique and
// every reference points at something that exists. Returns a list of problems (empty if
// all is well). The game logs them at start; `npm run check` prints them with a summary.

import { PROFILES } from '../shapes.js';

const KNOWN_EXTRAS = ['wings', 'disc', 'boost', 'claws', 'band', 'race', 'freedisc', 'skid', 'armor'];
const STYLES = ['attack', 'defense', 'stamina', 'balance'];
const SKILLS = ['rookie', 'pro', 'champion'];

export function validateContent(c) {
  const out = [];
  const bad = (where, msg) => out.push(`${where}: ${msg}`);
  const num = (where, o, ...keys) => { for (const k of keys) if (typeof o[k] !== 'number' || Number.isNaN(o[k])) bad(where, `needs a number for "${k}"`); };
  const str = (where, o, ...keys) => { for (const k of keys) if (typeof o[k] !== 'string' || !o[k]) bad(where, `needs text for "${k}"`); };
  const colour = (where, v) => { if (v != null && !/^#[0-9a-f]{6}$/i.test(v)) bad(where, `"${v}" is not a colour like #12abef`); };
  const unique = (name, list) => {
    if (!Array.isArray(list) || !list.length) { bad(name, 'needs at least one entry'); return; }
    const seen = new Set();
    for (const p of list) { if (seen.has(p.id)) bad(`${name} ${p.id}`, 'id used twice'); seen.add(p.id); str(`${name} ${p.id}`, p, 'id', 'name'); }
  };
  const piece = (where, p) => {
    if (!p) return bad(where, 'missing');
    if (typeof p.shape !== 'function' && !PROFILES[p.shape]) bad(where, `unknown shape "${p.shape}" (shapes.js has ${Object.keys(PROFILES).join(', ')})`);
    if (!(p.n >= 1)) bad(where, 'needs n (how many segments) of 1 or more');
  };
  const contact = (where, g) => {
    if (!g) return bad(where, 'needs a contact');
    if (g.kind !== 'flat' && g.kind !== 'ball') bad(where, 'contact.kind must be "flat" or "ball"');
    num(where + ' contact', g, 'r', 'a', 'spinDrag', 'couple');
    if (g.kind === 'flat') num(where + ' contact', g, 'th', 'edge');
  };

  // every part has a tier (docs/part-tiers.md): 4D wheels are champion; single wheels weigh
  // 36-40 g as rookie and 42-46 g as pro
  const tiered = (name, list) => { for (const p of list ?? []) if (!SKILLS.includes(p.tier)) bad(`${name} ${p.id}`, `needs a tier (${SKILLS.join(', ')})`); };
  tiered('bolt', c.BOLTS); tiered('ring', c.RINGS); tiered('wheel', c.WHEELS); tiered('track', c.TRACKS); tiered('tip', c.TIPS);
  for (const w of c.WHEELS ?? []) {
    if (w.is4D && w.tier !== 'champion') bad(`wheel ${w.id}`, 'a 4D wheel is a champion part');
    if (!w.is4D && w.tier === 'champion') bad(`wheel ${w.id}`, 'only 4D wheels are champion parts');
    if (!w.is4D && w.tier === 'rookie' && !(w.weight >= 36 && w.weight <= 40.5)) bad(`wheel ${w.id}`, `a rookie wheel weighs 36-40 g, not ${w.weight}`);
    if (!w.is4D && w.tier === 'pro' && !(w.weight >= 41.5 && w.weight <= 46.5)) bad(`wheel ${w.id}`, `a pro wheel weighs 42-46 g, not ${w.weight}`);
  }
  unique('bolt', c.BOLTS);
  for (const b of c.BOLTS) { colour(`bolt ${b.id}`, b.color); num(`bolt ${b.id}`, b, 'weight'); if (typeof b.glyph !== 'function') bad(`bolt ${b.id}`, 'needs a glyph(g) drawing function'); }
  unique('ring', c.RINGS);
  for (const r of c.RINGS) { colour(`ring ${r.id}`, r.color); num(`ring ${r.id}`, r, 'weight', 'atk', 'def', 'sta', 'lobes'); }
  unique('wheel', c.WHEELS);
  for (const w of c.WHEELS) {
    const at = `wheel ${w.id}`;
    num(at, w, 'spin', 'weight', 'radius', 'rEff');
    for (const u of [w, ...(w.modes ?? [])]) if (u.upper != null && !(u.upper >= 0 && u.upper <= 1)) bad(at, 'upper is a share, between 0 and 1');
    if (w.is4D) {
      piece(at + ' core', w.core); piece(at + ' frame', w.frame);
      if (!w.modes?.length) bad(at, '4D wheels need modes');
      else {
        const ids = new Set();
        for (const m of w.modes) {
          if (ids.has(m.id)) bad(`${at} mode ${m.id}`, 'id used twice'); ids.add(m.id);
          str(`${at} mode ${m.id}`, m, 'id', 'name');
          num(`${at} mode ${m.id}`, m, 'turn', 'atk', 'def', 'sta', 'air', 'steal');
          if (m.spin != null && m.spin !== 1 && m.spin !== -1) bad(`${at} mode ${m.id}`, 'spin must be 1 (right) or -1 (left)');
        }
      }
      if (w.pop) {
        num(at + ' pop', w.pop, 'at', 'tucked');
        if (!(w.pop.at > 0 && w.pop.at < 1)) bad(at, 'pop.at is a reading of the spin gauge, between 0 and 1');
        num(at + ' pop stats', w.pop.stats ?? {}, 'atk', 'def', 'sta', 'air');
      }
    } else {
      num(at, w, 'atk', 'def', 'sta', 'air', 'steal', 'contacts');
      piece(at, { shape: w.shape, n: w.contacts });
    }
  }
  unique('track', c.TRACKS);
  for (const t of c.TRACKS) {
    num(`track ${t.id}`, t, 'height', 'weight', 'atk', 'def', 'sta');
    for (const e of t.extras ?? []) if (!KNOWN_EXTRAS.includes(e.kind)) bad(`track ${t.id}`, `unknown extra "${e.kind}" (known: ${KNOWN_EXTRAS.join(', ')})`);
  }
  unique('tip', c.TIPS);
  for (const t of c.TIPS) {
    const at = `tip ${t.id}`;
    num(at, t, 'mu', 'drag', 'stab', 'kb', 'def'); str(at, t, 'short');
    contact(at, t.contact);
    if (!t.look?.parts?.length) bad(at, 'needs look.parts to draw it');
    colour(at, t.look?.color);
    if (t.settings) {
      if (!t.settings.length) bad(at, 'settings needs at least one setting');
      for (const x of t.settings) { num(`${at} setting ${x.id}`, x, 'mu', 'drag', 'stab', 'kb', 'def'); str(`${at} setting ${x.id}`, x, 'short'); contact(`${at} setting ${x.id}`, x.contact); }
      for (const part of t.look?.parts ?? []) if (part.setting && !t.settings.some((x) => x.id === part.setting)) bad(at, `look part for setting "${part.setting}", which it doesn't have`);
    }
    if (t.shiftAt != null) {
      if (!(t.shiftAt > 0 && t.shiftAt < 1)) bad(at, 'shiftAt is a reading of the spin gauge, between 0 and 1');
      if (!t.after) bad(at, 'shiftAt needs an after state');
      else { num(at + ' after', t.after, 'mu', 'stab', 'kb', 'def'); contact(at + ' after', t.after.contact); }
    }
  }
  unique('stadium', c.STADIUMS);
  for (const s of c.STADIUMS) {
    const at = `stadium ${s.id}`;
    num(at, s, 'R', 'wallH', 'hop');
    if (typeof s.h !== 'function' || !Number.isFinite(s.h(0)) || !Number.isFinite(s.h(s.R))) bad(at, 'needs a floor h(r)');
    if (!Array.isArray(s.pockets)) bad(at, 'needs pockets (an empty list for none)');
    for (const k of ['floor', 'line', 'wall', 'accent']) colour(at, s[k]);
  }
  unique('paint', c.PAINTS);
  for (const p of c.PAINTS) for (const k of ['ring', 'hub', 'metal', 'frame', 'plastic', 'tip']) colour(`paint ${p.id}`, p[k]);
  unique('rival', c.RIVALS);
  const has = (list, id) => list.some((p) => p.id === id);
  for (const r of c.RIVALS) {
    const at = `rival ${r.id}`;
    if (!STYLES.includes(r.style)) bad(at, `style must be one of ${STYLES.join(', ')}`);
    if (!SKILLS.includes(r.skill)) bad(at, `skill must be one of ${SKILLS.join(', ')}`);
    if (!has(c.STADIUMS, r.home)) bad(at, `home stadium "${r.home}" doesn't exist`);
    const b = r.build ?? {};
    for (const [k, list] of [['bolt', c.BOLTS], ['ring', c.RINGS], ['wheel', c.WHEELS], ['track', c.TRACKS], ['tip', c.TIPS]]) if (!has(list, b[k])) bad(at, `${k} "${b[k]}" doesn't exist`);
    if (b.paint && !has(c.PAINTS, b.paint)) bad(at, `paint "${b.paint}" doesn't exist`);
    const w = c.WHEELS.find((x) => x.id === b.wheel);
    if (w?.is4D && b.mode && !w.modes.some((m) => m.id === b.mode)) bad(at, `${w.name} has no mode "${b.mode}"`);
  }
  return out;
}
