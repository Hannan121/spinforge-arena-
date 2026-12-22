// How a rival launches: where it stands, where it aims, how it banks, how hard it pulls.
export const DIFFICULTY = {
  rookie: { name: 'Rookie', noise: 0.35, perfect: 0.08 },
  pro: { name: 'Pro', noise: 0.18, perfect: 0.3 },
  champion: { name: 'Champion', noise: 0.07, perfect: 0.6 },
};

const rnd = (a, b) => a + Math.random() * (b - a);

export function styleFor(stats) {
  return { Attack: 'attack', Defense: 'defense', Stamina: 'stamina', Balance: 'balance' }[stats.type];
}

export function aiLaunch(stats, stadium, style, diff = DIFFICULTY.pro) {
  const R = stadium.R;
  const ang = Math.random() * Math.PI * 2;
  let r, aim, bank, power;
  const toCentre = ang + Math.PI;
  const tangent = ang + stats.spin * Math.PI / 2;
  switch (style) {
    case 'attack':
      r = rnd(0.5, 0.72) * R;
      // dive in toward the middle, where stamina tops sit, banked hard: a banked flat runs
      // flower petals through the centre (docs/physics), so it meets them at speed instead of
      // riding the wall and only reaching them once it has slowed down
      aim = toCentre + rnd(0.2, 0.75) * stats.spin * -1;
      bank = rnd(0.7, 1);
      power = rnd(0.82, 1);
      break;
    case 'defense':
      r = rnd(0.1, 0.35) * R;
      aim = toCentre + rnd(-0.4, 0.4);
      bank = rnd(0.05, 0.3);
      power = rnd(0.8, 1);
      break;
    case 'stamina':
      r = rnd(0.05, 0.3) * R;
      aim = toCentre + rnd(-0.3, 0.3);
      bank = rnd(0, 0.15);
      power = rnd(0.85, 1);
      break;
    default:
      r = rnd(0.3, 0.55) * R;
      aim = tangent + rnd(-0.4, 0.4);
      bank = rnd(0.25, 0.6);
      power = rnd(0.8, 1);
  }
  power = Math.max(0.3, Math.min(1, power - Math.random() * diff.noise));
  bank = Math.max(0, Math.min(1, bank + rnd(-1, 1) * diff.noise * 0.5));
  // the open mesa punishes heavy launches: careful rivals ease off
  if (stadium.open) power *= 0.85;
  return { x: Math.cos(ang) * r, z: Math.sin(ang) * r, aim, bank, power, perfect: Math.random() < diff.perfect };
}
