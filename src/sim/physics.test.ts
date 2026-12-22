import assert from 'node:assert/strict';

import { test } from 'vitest';

import { KITES } from '~/data/kites';
import type { WindPattern } from '~/data/wind';
import { WORLD } from '~/data/world';
import { mph } from '~/lib/units';

import { autopilot, createSim, launch, step } from './physics';
import { mulberry32 } from './random';
import { isDualLine } from './types';
import type { Sim, SimInput } from './types';
import { createWind, windAt } from './wind';

const DT = 1 / 120;
const steady = (mean: number, extra: Partial<WindPattern> = {}): WindPattern => ({ mean, g: 0, shift: 0, ...extra });

/** Run until crash or `secs`; input may be a function of sim. Returns sim. */
function run(sim: Sim, secs: number, input: SimInput | ((sim: Sim) => SimInput) = {}, dt = DT) {
  for (let t = 0; t < secs && sim.mode === 'flying'; t += dt) {
    step(sim, typeof input === 'function' ? input(sim) : input, dt);
  }
  return sim;
}

/** Good technique (pull in when it sags, let out while it climbs) up to line length `L`. */
const flyUp =
  (L = 60) =>
  (sim: Sim) =>
    autopilot(sim, L);

test('windAt: reference speed at 30 m, rises with height, flat below 3 m, deterministic', () => {
  const w = createWind(steady(10), 7);
  const at = (y: number) => windAt(5, { x: 0, y, z: 0 }, w).speed;
  assert.ok(Math.abs(at(30) - mph(10)) < 1e-9);
  assert.ok(at(60) > at(10) && at(10) > at(3));
  assert.equal(at(0), at(3));
  const g1 = createWind({ mean: 12, g: 0.5, shift: 0.3 }, 42);
  const g2 = createWind({ mean: 12, g: 0.5, shift: 0.3 }, 42);
  assert.deepEqual(windAt(17.3, { x: 0, y: 30, z: 20 }, g1), windAt(17.3, { x: 0, y: 30, z: 20 }, g2));
});

test('diamond with tail in steady 10 mph flies stably for 60 s', () => {
  const sim = launch(createSim({ kite: 'diamond', pattern: steady(10), tail: 4 }));
  run(sim, 60, flyUp());
  assert.equal(sim.mode, 'flying', `crashed: ${sim.cause}`);
  assert.ok(Math.abs(sim.theta - KITES.diamond.thetaMax) < 0.06, `theta ${sim.theta}`);
  assert.ok(Math.abs(sim.phi) < 0.15);
});

test('too little wind → sinks: too-little-wind', () => {
  const sim = launch(createSim({ kite: 'delta', pattern: steady(KITES.delta.min * 0.6) }));
  run(sim, 90, flyUp());
  assert.equal(sim.mode, 'crashed');
  assert.equal(sim.cause, 'too-little-wind');
});

test('overpowered tailless diamond dives; long tail + high tow point survives', () => {
  const pattern = steady(KITES.diamond.max * 1.3);
  const bare = launch(createSim({ kite: 'diamond', pattern, tail: 0 }));
  run(bare, 60, flyUp());
  assert.equal(bare.cause, 'too-much-wind');
  const tuned = launch(createSim({ kite: 'diamond', pattern, tail: 6, tow: 1 }));
  run(tuned, 60, flyUp());
  assert.equal(tuned.mode, 'flying', `crashed: ${tuned.cause}`);
});

test('gust then lull → lull; big gust snaps the line', () => {
  const { box } = KITES;
  const lull = launch(
    createSim({
      kite: 'box',
      pattern: steady(14, {
        events: [
          { t: 20, dur: 3, mult: 1.45 },
          { t: 23, dur: 30, mult: 0.3 },
        ],
      }),
    })
  );
  run(lull, 50, flyUp());
  assert.equal(lull.cause, 'lull');
  const gust = launch(createSim({ kite: 'delta', pattern: steady(12, { events: [{ t: 20, dur: 3, mult: 2.4 }] }) }));
  run(gust, 30, flyUp());
  assert.equal(gust.mode, 'snapped');
  assert.equal(gust.cause, 'line-snapped');
  assert.ok(box.max > box.min);
});

test('tension gauge rises with wind', () => {
  const g = (m: number) => run(launch(createSim({ kite: 'box', pattern: steady(m) })), 20, flyUp()).G;
  assert.ok(g(18) > g(12));
});

test('standing 3H behind trees → turbulence; 9H away is fine', () => {
  const H = WORLD.treeLine.h;
  const near = launch(
    createSim({ kite: 'diamond', pattern: steady(10), tail: 4, flyer: { x: 0, z: WORLD.treeLine.z + 3 * H } })
  );
  run(near, 40, flyUp());
  assert.equal(near.cause, 'turbulence');
  const far = launch(
    createSim({ kite: 'diamond', pattern: steady(10), tail: 4, flyer: { x: 0, z: WORLD.treeLine.z + 9 * H } })
  );
  run(far, 60, flyUp());
  assert.equal(far.mode, 'flying', `crashed: ${far.cause}`);
});

test('line longer than the distance to a tree → tree; past the power line → power-line', () => {
  const tree = launch(
    createSim({
      kite: 'diamond',
      pattern: steady(10, { events: [{ t: 40, dur: 60, mult: 0.2 }] }),
      tail: 4,
      lineLength: 90,
    })
  );
  run(tree, 90, (sim) => (sim.t < 40 ? autopilot(sim, 90) : {})); // flyer doesn't react to the lull
  assert.equal(tree.cause, 'tree');
  const wire = launch(
    createSim({
      kite: 'delta',
      pattern: steady(10, { events: [{ t: 80, dur: 60, mult: 0.2 }] }),
      lineLength: 170,
      flyer: { x: 30, z: 0 },
    })
  );
  run(wire, 140, (sim) => (sim.t < 80 ? autopilot(sim, 170) : {}));
  assert.equal(wire.cause, 'power-line');
});

// Dual-line helpers: put the kite at elevation `el`, heading `dir` ('up' | 'down' | 'right').
function dualAt(el: number, dir: 'up' | 'down' | 'right', opts: { unequal?: boolean } = {}) {
  const sim = launch(createSim({ kite: 'sport', pattern: steady(12), lineLength: 30, ...opts }));
  assert.ok(isDualLine(sim));
  sim.grace = 0;
  sim.p = { x: 0, y: Math.sin(el), z: Math.cos(el) };
  const up = { x: 0, y: Math.cos(el), z: -Math.sin(el) };
  sim.u = { up, down: { x: -up.x, y: -up.y, z: -up.z }, right: { x: -1, y: 0, z: 0 } }[dir];
  sim.v = 15;
  return sim;
}

test('dual-line: dive through the centre → power-zone', () => {
  const sim = run(dualAt(0.6, 'down'), 10);
  assert.equal(sim.cause, 'power-zone');
});

test('dual-line: fly to the edge and settle → landed', () => {
  const sim = run(dualAt(0.25, 'right'), 120);
  assert.equal(sim.mode, 'landed', `got ${sim.mode} ${sim.cause}`);
});

test('dual-line: full steer close to the ground → oversteer', () => {
  const sim = run(dualAt(0.15, 'right'), 10, { steer: 1 });
  assert.equal(sim.cause, 'oversteer');
});

test('dual-line: 3 loops right then 3 left untwists; unequal lines drift', () => {
  const sim = dualAt(0.9, 'up');
  const loop = (2 * Math.PI * 3) / KITES.sport.turnRate;
  run(sim, loop, { steer: 1 });
  run(sim, loop, { steer: -1 });
  assert.equal(sim.mode, 'flying', `crashed: ${sim.cause}`);
  assert.ok(Math.abs(sim.twist) < 0.1, `twist ${sim.twist}`);
  const uneven = run(dualAt(0.9, 'up', { unequal: true }), 30);
  assert.ok(uneven.twist > 0.5, `twist ${uneven.twist}`);
});

test('timestep independence: dt 1/60 vs 1/240 agree', () => {
  const a = run(launch(createSim({ kite: 'delta', pattern: { mean: 11, g: 0.2, shift: 0.1 } })), 40, flyUp(), 1 / 60);
  const b = run(launch(createSim({ kite: 'delta', pattern: { mean: 11, g: 0.2, shift: 0.1 } })), 40, flyUp(), 1 / 240);
  assert.equal(a.mode, b.mode);
  assert.ok(Math.abs(a.theta - b.theta) < 0.035, `${a.theta} vs ${b.theta}`);
});

test('10 minutes of random input never produces NaN', () => {
  const r = mulberry32(99);
  for (const kite of ['diamond', 'box', 'sport'] as const) {
    const sim = launch(createSim({ kite, pattern: { mean: 14, g: 0.6, shift: 0.4 }, seed: 3 }));
    let input: SimInput = {};
    for (let i = 0; i < 600 * 120; i++) {
      if (i % 60 === 0) {
        input = { reel: r() * 2 - 1, pump: r() > 0.8, steer: r() * 2 - 1 };
      }
      step(sim, input, DT);
      if (sim.mode !== 'flying' && sim.mode !== 'snapped') {
        launch(sim, r() > 0.5 ? 'hand' : 'long');
      }
      if (sim.mode === 'snapped' && sim.pos.y <= 0.2) {
        launch(sim);
      }
      assert.ok(Number.isFinite(sim.pos.x + sim.pos.y + sim.pos.z));
    }
  }
});
