// All facts below come from the "How to fly a kite" notebook sources (src labels → SOURCES).
// Wind speeds are mph in the data (as the sources state them) and converted with mph() for physics.

export const MPH = 0.44704;
export const mph = (v) => v * MPH;
export const toMph = (ms) => ms / MPH;
export const FT = 3.28084;

export const SOURCES = {
  AKA: 'How to Fly a Kite (revised edition) — American Kitefliers Association',
  'AKA web': 'How To Fly A Kite — American Kitefliers Association (kite.org)',
  'Prof. Kite': "Professor Kite's Helpful Hints — QuadKites.org",
  'Ranger Rick': 'How to Fly a Kite: A Step-by-Step Guide for Kids — Ranger Rick',
  WindUp: 'Wind Speed Chart for Kite Flying (8–18 mph Ideal) — WindUp',
  'Kite Guys': 'Intro To Dual Line Sport Kites — The Kite Guys',
  'Crashing to progress': 'Crashing your kite to progress',
  'Kites In The Sky': 'Tangles Happen: Handle Kite Line Tangles Like a Pro! — Kites In The Sky',
  'Kite Plan Base': 'Kite Knots — Kite Plan Base',
  'My Best Kite': 'Kite Shapes; Cool Kites — An Intriguing Gallery!; Giant Kites — 3 Amazing Examples! — My Best Kite',
  Designboom: 'When drawings take flight: the art and design of kites — Designboom',
  'Kitty Hawk Kites': 'Top Ten Kites for Summer — Kitty Hawk Kites',
  'Into The Wind': 'Creative Kite Design — Into The Wind Kites',
  'Kite design review': 'I Tested the Coolest Kite Designs and Found the Ultimate Wind-Ready Pick',
};

// Sim params: min/max = flyable wind (mph) from sources; thetaMax = steady line angle (rad);
// stab = base damping; sink = fall speed m/s when lift fails (box kites "sink fast" — AKA).
export const KITES = {
  diamond: {
    name: 'Diamond / Eddy', lines: 1, min: 6, max: 15, src: 'Prof. Kite · WindUp',
    range: '6–15 mph (light diamonds 4–12)',
    beginner: 5, character: 'Classic and simple. Flat diamonds need a tail; the bowed Eddy seldom does.',
    blurb: 'Two crossed spars and a four-sided sail. William Eddy made the tailless bowed version in the early 1900s.',
    thetaMax: 0.95, stab: 0.1, sink: 5, size: 0.9, tail: 4,
  },
  delta: {
    name: 'Delta', lines: 1, min: 6, max: 15, src: 'Prof. Kite · WindUp · AKA',
    range: '6–15 mph (big light-wind deltas 4–12)',
    beginner: 5, character: 'Easy to launch, very stable, flies high. Its sail flexes with the gusts.',
    blurb: 'A triangle with a keel instead of a bridle. The AKA guide says it was "invented by NASA".',
    thetaMax: 1.08, stab: 0.3, sink: 4, size: 1.6, tail: 0,
  },
  sled: {
    name: 'Sled', lines: 1, min: 8, max: 18, src: 'WindUp · AKA',
    range: '8–18 mph',
    beginner: 4, character: 'Soft, forgiving family kite. Air fills it like a sail; no cross spar.',
    blurb: 'William Allison, early 1950s — named after the "Flexible Flier" snow sled.',
    thetaMax: 0.9, stab: 0.25, sink: 5, size: 1.0, tail: 0,
  },
  box: {
    name: 'Box / cellular', lines: 1, min: 8, max: 25, src: 'Prof. Kite · WindUp · Kitty Hawk Kites',
    range: '8–25 mph (best 13–24)',
    beginner: 3, character: 'Rock-solid in higher winds. Heavy for its size, so it sinks fast when the wind drops.',
    blurb: 'Cells of sail on a 3D frame — the Hargrave and Cody kites are classic cellular designs.',
    thetaMax: 0.8, stab: 0.4, sink: 8, size: 1.1, tail: 0,
  },
  parafoil: {
    name: 'Parafoil', lines: 1, min: 8, max: 25, src: 'Prof. Kite · Kitty Hawk Kites',
    range: '8–25 mph',
    beginner: 4, character: 'No frame — fabric cells inflate into a wing. Packs small, often flown with a tail.',
    blurb: 'Based on the inflating-cell principle Domina Jalbert invented in 1964. "Nothing to break, nothing to snap."',
    thetaMax: 0.9, stab: 0.3, sink: 5, size: 1.4, tail: 1,
  },
  sport: {
    name: 'Dual-line sport delta', lines: 2, min: 8, max: 24, src: 'WindUp · Kite Guys',
    range: '8–24 mph (demanding above 18)',
    beginner: 3, character: 'Goes where you tell it. Pull a hand back to turn, hold it back to loop.',
    blurb: 'A framed stunt delta, "like a miniature hang glider". Flown on two equal-length lines.',
    LD: 3, turnRate: 2.6, stab: 0, size: 2.0, tail: 0,
  },
};

// Beaufort rows — AKA wind table + WindUp chart.
export const BEAUFORT = [
  { force: 0, name: 'Calm', mph: [0, 1], sign: 'Smoke rises straight up', verdict: 'too little', note: "Won't fly. Eat lunch, then try again." },
  { force: 1, name: 'Light air', mph: [1, 3], sign: 'Smoke drifts', verdict: 'too little', note: 'Specialist light-wind kites only.' },
  { force: 2, name: 'Light breeze', mph: [4, 7], sign: 'Leaves rustle', verdict: 'yes', note: 'Marginal — light deltas and diamonds.' },
  { force: 3, name: 'Gentle breeze', mph: [8, 12], sign: 'Leaves dance, a flag stands out', verdict: 'yes', note: 'Ideal. Easy launches.' },
  { force: 4, name: 'Moderate breeze', mph: [13, 18], sign: 'Small branches toss, dust flies', verdict: 'yes', note: 'Ideal to lively — hold on.' },
  { force: 5, name: 'Fresh breeze', mph: [19, 24], sign: 'Small trees sway', verdict: 'too much', note: 'Sturdy single-line kites only; lines strain.' },
  { force: 6, name: 'Strong breeze', mph: [25, 31], sign: 'Large branches sway', verdict: 'too much', note: 'Pack up the family kites.' },
  { force: 7, name: 'Near gale', mph: [32, 99], sign: 'Whole trees move', verdict: 'too much', note: 'Stay home.' },
];
export const beaufortFor = (m) => BEAUFORT.find((b) => m < b.mph[1] + 1) ?? BEAUFORT.at(-1);

// Wind patterns: mean (mph at ~30 m flying height), g = gustiness, shift = direction swing (rad).
export const PATTERNS = {
  calm: {
    name: 'Calm', mean: 2, g: 0.3, shift: 0.3, kite: 'delta',
    tips: ['Smoke rises or barely drifts: too little wind for most kites.', '"Eat lunch then try again" — or fly a no-wind toy.', 'Dawn and dusk winds are often light and variable.'],
  },
  light: {
    name: 'Light breeze', mean: 6, g: 0.2, shift: 0.15, kite: 'delta', tail: 0, tow: -1,
    tips: ['Choose a light kite with a big sail: delta or light diamond.', 'Take the tail off and set the tow point lower (toward the tail).', 'Use a long-line launch so the kite starts up where the wind is.', 'Pump the line: sharp pulls with short pauses.'],
  },
  gentle: {
    name: 'Gentle (ideal)', mean: 10, g: 0.12, shift: 0.1, kite: 'diamond',
    tips: ['Force 3: the sweet spot for almost every kite.', 'Launch from the hand — no running needed.', 'Let line out steadily; wind is stronger and smoother higher up.'],
  },
  moderate: {
    name: 'Moderate', mean: 15, g: 0.15, shift: 0.1, kite: 'sled',
    tips: ['Force 4: "ideal to lively — hold on".', 'Sport kites shine here.', 'Wear gloves; line can burn running through your fingers.'],
  },
  strong: {
    name: 'Fresh / strong', mean: 21, g: 0.18, shift: 0.1, kite: 'box', tail: 0, tow: 1,
    tips: ['Fly a box kite or parafoil; pack family kites away at 25 mph.', 'Add a longer tail and move the tow point higher (toward the nose) ¼–½" at a time.', 'Anchor big kites, wear gloves, launch from the hand.', 'If the kite dives hard or pulls you off balance, wind in and land.'],
  },
  gusty: {
    name: 'Gusty', mean: 13, g: 0.75, shift: 0.15, kite: 'delta',
    tips: ['"A steady 15 mph with 30 mph gusts is a strong day."', 'Changes in speed are worse than changes in direction.', 'A gust can snap a line; a lull can drop the kite onto a road, a tree or water.', 'Keep the kite well clear of hazards so a lull has somewhere safe to land it.'],
  },
  turbulent: {
    name: 'Turbulent (near trees)', mean: 12, g: 0.25, shift: 0.2, kite: 'diamond', nearTrees: true,
    tips: ['Trees, hills and buildings stir up turbulence up to 7× their height downwind.', 'Move upwind — away from the obstacle — or use a long-line launch to get above it.', 'Even your own body can block the wind at launch.'],
  },
  shifting: {
    name: 'Shifting direction', mean: 11, g: 0.15, shift: 0.7, kite: 'delta',
    tips: ['Watch flags, smoke and other kites for direction changes.', 'Wind can swing 180° — keep the whole arc around you clear.', 'Keep your line shorter than the distance to the nearest obstacle.'],
  },
};

export const CRASHES = {
  'too-little-wind': { title: 'Too little wind', what: 'The kite sank tail-first.', fix: 'Fly a lighter kite, drop the tail, move the tow point lower, use a long-line launch or pump the line — or wait for wind.', src: 'AKA web · Prof. Kite · AKA' },
  'too-much-wind': { title: 'Too much wind', what: 'Overpowered: the kite swung, spun and dove head-first.', fix: 'Add a longer tail, move the tow point higher (toward the nose), or switch to a box kite or parafoil. Above 25 mph, pack up.', src: 'AKA · AKA web · Prof. Kite' },
  lull: { title: 'Lull after a gust', what: 'A gust pushed the kite, then the wind dropped out from under it.', fix: 'In gusty wind, pull in quickly during a lull (hand-over-hand if needed) and give line back in gusts. Fly where a fall is harmless.', src: 'AKA · WindUp' },
  'line-snapped': { title: 'Line snapped', what: 'A gust loaded the line past its strength.', fix: 'Use stronger line for the conditions, check it for wear and knots (each knot cuts strength 15–50%), and land when tension climbs.', src: 'AKA' },
  turbulence: { title: 'Turbulence', what: 'Swirling air behind the trees knocked the kite down.', fix: 'Move upwind of obstacles — turbulence reaches up to 7× their height downwind — or long-line launch to climb above it.', src: 'AKA · AKA web' },
  tree: { title: 'Kite-eating tree', what: 'The kite came down in a tree.', fix: 'Keep your line shorter than the distance to the nearest tree. If it happens: release tension, disconnect the line and remove them separately. Do not climb the tree.', src: 'AKA' },
  'power-line': { title: 'Power line', what: 'The kite or line came down across the power line.', fix: 'Never fly near power lines. If a kite tangles in one, leave it there and call the electric company.', src: 'AKA · AKA web' },
  oversteer: { title: 'Oversteer', what: 'Big arm movements close to the ground looped the kite into the dirt.', fix: 'Small flicks of the wrist, hands close to your chest. Turn up and away from the ground, and loop high.', src: 'Kite Guys · AKA web' },
  unequal: { title: 'Uneven lines', what: 'With one line shorter, the kite keeps turning toward the shorter line on its own and twists the lines.', fix: 'Before every flight, lay both lines out and confirm they are exactly the same length.', src: 'Kite Guys · AKA web' },
  'power-zone': { title: 'Power-zone dive', what: 'The kite dove straight through the power zone into the ground.', fix: 'Turn before you run out of sky — and when you want to come down, fly to the edge of the window instead.', src: 'Kite Guys' },
};

// Shared obstacle layout (world metres). Wind blows toward +z; the flyer stands at the origin.
export const WORLD = {
  treeLine: { z: -110, x0: -170, x1: 170, h: 12 },
  trees: [
    { x: 3, z: 76, r: 5, h: 11 },
    { x: -44, z: 34, r: 4, h: 9 },
  ],
  powerLine: { z: 150, h: 10 },
  road: { z: 162 },
  faaFeet: 500,
};

export const SPOTS = [
  { id: 'A', x: 0, z: 0, ok: true, verdict: 'Best spot. Far upwind of obstacles\' turbulence, nothing between the kite and the wind, and open room downwind.' },
  { id: 'B', x: -20, z: -90, ok: false, verdict: 'Too close behind the tree line. Turbulence reaches up to 7× tree height downwind — launches fail here.' },
  { id: 'C', x: 40, z: 140, ok: false, verdict: 'Next to the road and power line. Never fly over roads or near power lines.' },
  { id: 'D', x: -10, z: 50, ok: false, verdict: 'The kite would fly over the trees downwind. "Avoid trees (they eat kites!)"' },
];

export const ANATOMY = {
  sail: ['Sail', 'The lifting surface (also called skin or cover): paper, plastic, ripstop nylon or polyester, silk.'],
  spine: ['Spine', 'The stiff vertical spar down the centre.'],
  spreader: ['Spreader', 'The cross spar that holds the sail open. Bowing it adds dihedral.'],
  bridle: ['Bridle', '"Possibly the most important part of a kite." It sets the angle the kite meets the wind.'],
  tow: ['Tow point', 'Where the flying line attaches to the bridle. Move it toward the nose in strong wind, toward the tail in light wind — ¼–½" at a time.'],
  tail: ['Tail', 'Adds drag, not weight — "the lighter the tail, the better". Start at about 7× the kite\'s length.'],
  keel: ['Keel', 'Used on deltas instead of a bridle. Often has several holes: light-wind and strong-wind settings.'],
  dihedral: ['Dihedral', 'The angle between the left and right halves of the sail. More bow = steadier in strong wind.'],
  line: ['Flying line', 'Braided polyester (Dacron) is best. Never metal wire — it conducts electricity.'],
};
