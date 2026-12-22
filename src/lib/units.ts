const METRES_PER_SECOND_PER_MPH = 0.44704;

/** Wind speeds are mph in the data, as the sources state them; the physics uses m/s. */
export const mph = (v: number) => v * METRES_PER_SECOND_PER_MPH;
export const toMph = (ms: number) => ms / METRES_PER_SECOND_PER_MPH;

/** Feet per metre. */
export const FT = 3.28084;
