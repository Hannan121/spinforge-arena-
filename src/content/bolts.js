// Face bolts: the emblem on top. Purely for looks (and a gram of weight).
//
// To add one: give it an id, a name, a colour and a `glyph` that draws the emblem on a
// 2D canvas. The canvas is already centred (0, 0 is the middle, the badge is about
// 70 px across), with fillStyle and strokeStyle set to the bolt's colour.

export const BOLTS = [
  { id: 'comet', name: 'Comet', tier: 'rookie', color: '#ffd23f', weight: 1,
    glyph(g) {
      g.beginPath(); g.arc(14, -10, 16, 0, Math.PI * 2); g.fill();
      for (const o of [-10, 0, 10]) { g.beginPath(); g.moveTo(2 + o * 0.3, -4 + o); g.lineTo(-34, 22 + o * 0.6); g.stroke(); }
    } },
  { id: 'fang', name: 'Fang', tier: 'rookie', color: '#ff5d5d', weight: 1,
    glyph(g) { g.beginPath(); g.moveTo(-30, -26); g.lineTo(-10, 30); g.lineTo(0, -10); g.lineTo(10, 30); g.lineTo(30, -26); g.closePath(); g.fill(); } },
  { id: 'crown', name: 'Crown', tier: 'rookie', color: '#c9a7ff', weight: 1,
    glyph(g) { g.beginPath(); g.moveTo(-32, 24); g.lineTo(-32, -18); g.lineTo(-16, 2); g.lineTo(0, -28); g.lineTo(16, 2); g.lineTo(32, -18); g.lineTo(32, 24); g.closePath(); g.fill(); } },
  { id: 'eye', name: 'Eye', tier: 'rookie', color: '#5df2ff', weight: 1,
    glyph(g) {
      g.beginPath(); g.moveTo(-36, 0); g.quadraticCurveTo(0, -34, 36, 0); g.quadraticCurveTo(0, 34, -36, 0); g.stroke();
      g.beginPath(); g.arc(0, 0, 11, 0, Math.PI * 2); g.fill();
    } },
  { id: 'flame', name: 'Flame', tier: 'rookie', color: '#ff9a3c', weight: 1,
    glyph(g) { g.beginPath(); g.moveTo(0, 34); g.bezierCurveTo(-34, 20, -20, -10, -4, -36); g.bezierCurveTo(-2, -14, 14, -18, 12, -30); g.bezierCurveTo(34, -6, 30, 22, 0, 34); g.fill(); } },
  { id: 'wave', name: 'Wave', tier: 'rookie', color: '#4da3ff', weight: 1,
    glyph(g) { for (const y of [-14, 4, 22]) { g.beginPath(); g.moveTo(-34, y); g.bezierCurveTo(-18, y - 18, -6, y + 12, 6, y - 6); g.bezierCurveTo(16, y - 20, 26, y - 6, 34, y - 12); g.stroke(); } } },
  { id: 'star', name: 'Star', tier: 'rookie', color: '#ffe680', weight: 1,
    glyph(g) {
      g.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 14 : 34, a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      g.closePath(); g.fill();
    } },
  { id: 'bolt', name: 'Bolt', tier: 'rookie', color: '#9dff5d', weight: 1,
    glyph(g) { g.beginPath(); g.moveTo(8, -36); g.lineTo(-22, 6); g.lineTo(-2, 6); g.lineTo(-10, 36); g.lineTo(22, -8); g.lineTo(2, -8); g.closePath(); g.fill(); } },
];
