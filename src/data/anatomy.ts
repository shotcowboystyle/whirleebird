export type AnatomyPart = 'sail' | 'spine' | 'spreader' | 'bridle' | 'tow' | 'tail' | 'keel' | 'dihedral' | 'line';

/** part → [name, what it does] */
export const ANATOMY: Record<AnatomyPart, [string, string]> = {
  sail: ['Sail', 'The lifting surface (also called skin or cover): paper, plastic, ripstop nylon or polyester, silk.'],
  spine: ['Spine', 'The stiff vertical spar down the centre.'],
  spreader: ['Spreader', 'The cross spar that holds the sail open. Bowing it adds dihedral.'],
  bridle: ['Bridle', '"Possibly the most important part of a kite." It sets the angle the kite meets the wind.'],
  tow: [
    'Tow point',
    'Where the flying line attaches to the bridle. Move it toward the nose in strong wind, toward the tail in light wind — ¼–½" at a time.',
  ],
  tail: ['Tail', 'Adds drag, not weight — "the lighter the tail, the better". Start at about 7× the kite\'s length.'],
  keel: ['Keel', 'Used on deltas instead of a bridle. Often has several holes: light-wind and strong-wind settings.'],
  dihedral: [
    'Dihedral',
    'The angle between the left and right halves of the sail. More bow = steadier in strong wind.',
  ],
  line: ['Flying line', 'Braided polyester (Dacron) is best. Never metal wire — it conducts electricity.'],
};

export const isAnatomyPart = (name: string): name is AnatomyPart => name in ANATOMY;
