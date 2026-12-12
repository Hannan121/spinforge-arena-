// Everything the game is made of. Each list lives in its own file here; add an entry to
// one and it appears in the garage, the battles, the campaign and practice. See the
// README's "Adding content" section.

import { BOLTS } from './bolts.js';
import { RINGS } from './rings.js';
import { WHEELS } from './wheels.js';
import { TRACKS } from './tracks.js';
import { TIPS, TIP_H } from './tips.js';
import { STADIUMS } from './stadiums.js';
import { PAINTS } from './paints.js';
import { RIVALS } from './rivals.js';
import { validateContent } from './validate.js';

export { BOLTS, RINGS, WHEELS, TRACKS, TIPS, TIP_H, STADIUMS, PAINTS, RIVALS };
export const CONTENT_PROBLEMS = validateContent({ BOLTS, RINGS, WHEELS, TRACKS, TIPS, STADIUMS, PAINTS, RIVALS });
