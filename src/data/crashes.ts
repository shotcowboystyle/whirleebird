export type CrashCause =
  | 'too-little-wind'
  | 'too-much-wind'
  | 'lull'
  | 'line-snapped'
  | 'turbulence'
  | 'tree'
  | 'power-line'
  | 'oversteer'
  | 'unequal'
  | 'power-zone';

export interface CrashInfo {
  title: string;
  what: string;
  fix: string;
  src: string;
}

export const CRASHES: Record<CrashCause, CrashInfo> = {
  'too-little-wind': {
    title: 'Too little wind',
    what: 'The kite sank tail-first.',
    fix: 'Fly a lighter kite, drop the tail, move the tow point lower, use a long-line launch or pump the line — or wait for wind.',
    src: 'AKA web · Prof. Kite · AKA',
  },
  'too-much-wind': {
    title: 'Too much wind',
    what: 'Overpowered: the kite swung, spun and dove head-first.',
    fix: 'Add a longer tail, move the tow point higher (toward the nose), or switch to a box kite or parafoil. Above 25 mph, pack up.',
    src: 'AKA · AKA web · Prof. Kite',
  },
  lull: {
    title: 'Lull after a gust',
    what: 'A gust pushed the kite, then the wind dropped out from under it.',
    fix: 'In gusty wind, pull in quickly during a lull (hand-over-hand if needed) and give line back in gusts. Fly where a fall is harmless.',
    src: 'AKA · WindUp',
  },
  'line-snapped': {
    title: 'Line snapped',
    what: 'A gust loaded the line past its strength.',
    fix: 'Use stronger line for the conditions, check it for wear and knots (each knot cuts strength 15–50%), and land when tension climbs.',
    src: 'AKA',
  },
  turbulence: {
    title: 'Turbulence',
    what: 'Swirling air behind the trees knocked the kite down.',
    fix: 'Move upwind of obstacles — turbulence reaches up to 7× their height downwind — or long-line launch to climb above it.',
    src: 'AKA · AKA web',
  },
  tree: {
    title: 'Kite-eating tree',
    what: 'The kite came down in a tree.',
    fix: 'Keep your line shorter than the distance to the nearest tree. If it happens: release tension, disconnect the line and remove them separately. Do not climb the tree.',
    src: 'AKA',
  },
  'power-line': {
    title: 'Power line',
    what: 'The kite or line came down across the power line.',
    fix: 'Never fly near power lines. If a kite tangles in one, leave it there and call the electric company.',
    src: 'AKA · AKA web',
  },
  oversteer: {
    title: 'Oversteer',
    what: 'Big arm movements close to the ground looped the kite into the dirt.',
    fix: 'Small flicks of the wrist, hands close to your chest. Turn up and away from the ground, and loop high.',
    src: 'Kite Guys · AKA web',
  },
  unequal: {
    title: 'Uneven lines',
    what: 'With one line shorter, the kite keeps turning toward the shorter line on its own and twists the lines.',
    fix: 'Before every flight, lay both lines out and confirm they are exactly the same length.',
    src: 'Kite Guys · AKA web',
  },
  'power-zone': {
    title: 'Power-zone dive',
    what: 'The kite dove straight through the power zone into the ground.',
    fix: 'Turn before you run out of sky — and when you want to come down, fly to the edge of the window instead.',
    src: 'Kite Guys',
  },
};
