export interface World {
  /** Upwind row of trees: turbulence reaches up to 7 times its height downwind. */
  treeLine?: { z: number; x0: number; x1: number; h: number };
  trees?: { x: number; z: number; r: number; h: number }[];
  powerLine?: { z: number; h: number };
}

/** Shared obstacle layout in metres. Wind blows toward +z; the flyer stands at the origin. */
export const WORLD = {
  treeLine: { z: -110, x0: -170, x1: 170, h: 12 },
  trees: [
    { x: 3, z: 76, r: 5, h: 11 },
    { x: -44, z: 34, r: 4, h: 9 },
  ],
  powerLine: { z: 150, h: 10 },
  road: { z: 162 },
  faaFeet: 500,
} satisfies World & { road: { z: number }; faaFeet: number };

export type SpotId = 'A' | 'B' | 'C' | 'D';

interface Spot {
  id: SpotId;
  x: number;
  z: number;
  verdict: string;
}

export const SPOTS: Spot[] = [
  {
    id: 'A',
    verdict:
      "Best spot. Far upwind of obstacles' turbulence, nothing between the kite and the wind, and open room downwind.",
    x: 0,
    z: 0,
  },
  {
    id: 'B',
    verdict: 'Too close behind the tree line. Turbulence reaches up to 7× tree height downwind — launches fail here.',
    x: -20,
    z: -90,
  },
  { id: 'C', verdict: 'Next to the road and power line. Never fly over roads or near power lines.', x: 40, z: 140 },
  { id: 'D', verdict: 'The kite would fly over the trees downwind. "Avoid trees (they eat kites!)"', x: -10, z: 50 },
];

export const spotById = (id: SpotId): Spot => {
  const spot = SPOTS.find((s) => s.id === id);
  if (!spot) {
    throw new Error(`Unknown spot: ${id}`);
  }
  return spot;
};
