import { STADIUMS } from './content/index.js';

// The stadiums themselves are in content/stadiums.js.
export { STADIUMS };

// Is this angle (atan2(z, x)) in one of the stadium's wall gaps?
export function inPocket(st, angle) {
  for (const p of st.pockets) {
    let d = Math.abs(angle - p.a) % (Math.PI * 2);
    if (d > Math.PI) d = Math.PI * 2 - d;
    if (d < p.w / 2) return true;
  }
  return false;
}
