// Per-chapter config for the homepage: copy, the one control, Details units, camera framing and kite pose.
// Copy is trimmed from the classic guide; every fact still comes from the sources in ../data.js.
// Stage space: the kite is about 1.7 units across, +Y up, the camera sits on +Z, wind blows toward −Z.
import { BEAUFORT, CRASHES, KITES, PATTERNS, SOURCES, SPOTS, ANATOMY, beaufortFor } from '../data.js';

export const FLOOR = -1.25;

// "AKA" reads as "also known as", so the two Kitefliers Association sources get plainer short names on screen.
const SHORT = { AKA: 'Kitefliers Assn.', 'AKA web': 'kite.org' };
const c = (src) => {
  const keys = [...new Set(src.split(' · '))];
  return `<cite class="src" title="${keys.map((k) => SOURCES[k] ?? k).join('; ')}">${keys.map((k) => SHORT[k] ?? k).join(' · ')}</cite>`;
};
const lerp = (a, b, p) => a + (b - a) * p;
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const TAU = Math.PI * 2;
const FLAT = -1.32; // pitch of a kite lying on its back
const rest = FLOOR + 0.1;

/** Steady flight: a slow sway around a nose-into-the-wind attitude. */
const fly = (t, amp = 1) => ({
  x: 0.14 * Math.sin(0.7 * t) * amp,
  y: 0.1 + 0.08 * Math.sin(1.1 * t + 1) * amp,
  rx: 0.38,
  ry: 0.12 * Math.sin(0.5 * t) * amp,
  rz: 0.09 * Math.sin(0.7 * t + 0.6) * amp,
});
/** Too little wind: nose up, sagging tail-first. */
const sag = (t) => ({ x: 0.05 * Math.sin(0.5 * t), y: -0.55 - 0.2 * Math.sin(0.8 * t) ** 2, rx: 0.06, rz: 0.05 * Math.sin(0.6 * t) });
const shake = (t, k) => ({ rz: k * (0.3 * Math.sin(5.1 * t) + 0.2 * Math.sin(8.3 * t)), x: k * 0.22 * Math.sin(2.3 * t), ry: k * 0.3 * Math.sin(3.1 * t) });
const add = (a, b) => {
  const o = { ...a };
  for (const k in b) o[k] = (o[k] ?? 0) + b[k];
  return o;
};

const LAUNCH = {
  hand: { name: 'From the hand', delay: 0.6, dur: 3.2, rx0: 0.15, line: `<b>From the hand</b>, in moderate wind: back to the wind, hold the kite up by the bridle point and let line out steadily as it drifts away. ${c('AKA · AKA web · Prof. Kite')}` },
  long: { name: 'Long-line', delay: 0.4, dur: 2.2, rx0: 0.1, line: `<b>Long-line</b>, in light wind: a helper holds the kite up at the end of 100–200 ft of line and lets go on your signal, never throwing it. Pull in hand over hand. ${c('AKA')}` },
  solo: { name: 'Solo', delay: 1.4, dur: 2.6, rx0: -0.25, line: `<b>Solo:</b> prop the kite nose-up against a bush, post or wall, walk out about 50 ft, wait for a gust, then pull firmly while walking backward. ${c('AKA web · Ranger Rick')}` },
  strong: { name: 'Strong wind', delay: 0.5, dur: 1.9, rx0: 0.1, wob: 1, line: `<b>Strong wind:</b> launch from the hand, wear gloves and anchor big kites. Watch for spinning, looping or diving as it climbs. ${c('AKA')}` },
  dual: { name: 'Dual-line', delay: 0.6, dur: 1.8, rx0: 0.1, line: `<b>Dual-line:</b> lay out both lines at exactly the same length, at least 60–100 ft. Check behind you, then step backward with both handles pulled to your sides. ${c('AKA web · Prof. Kite · Kite Guys')}` },
};

const MANEUVER = {
  turn: { name: 'Turn', line: `<q>Pull your right hand back and the right side of the kite tilts toward you, catches more wind, and turns right.</q> ${c('Kite Guys')}` },
  loop: { name: 'Loop', line: `Hold one hand back and the kite loops until you even your hands out. ${c('Kite Guys')}` },
  eight: { name: 'Figure-8', line: `A figure-eight is a turn one way, then the other. Fly loops instead of spinning circles, and keep the kite downwind while you learn. ${c('AKA web')}` },
  land: { name: 'Land at the edge', line: `To land, steer to the far left or right edge until the kite runs out of power, then walk toward it and let it settle. ${c('Kite Guys')}` },
};

const CRASH_STYLE = { 'too-little-wind': 'sink', lull: 'sink', 'line-snapped': 'tumble' }; // everything else dives

function crashPose(t, s) {
  const style = CRASH_STYLE[s.crash] ?? 'dive';
  const T0 = 1.4;
  const base = add(fly(t, t < T0 ? 1 : 0), { y: 0.25 });
  if (t < T0) return { ...base, k: 0.85 };
  const u = t - T0;
  if (style === 'sink') {
    const p = ease(u / (s.crash === 'lull' ? 2 : 3.2));
    const q = ease((u - (s.crash === 'lull' ? 2 : 3.2)) / 0.7);
    return { x: 0.1 * Math.sin(1.4 * u) * (1 - p), y: lerp(base.y, lerp(FLOOR + s.halfH * 0.85, rest, q), p), rx: lerp(lerp(0.38, 0.02, p), FLAT, q), ry: 0.3 * q, k: 0.85 };
  }
  if (style === 'tumble') {
    const p = ease(u / 3.6);
    const q = ease((u - 3.4) / 0.6);
    return { x: lerp(0, 0.7, p), y: lerp(base.y + 0.5 * Math.sin(Math.PI * Math.min(1, u / 1.6)) * (1 - p), rest, p), z: lerp(0, -2.6, p), rx: lerp(0.38 + 5 * p, FLAT, q), ry: 2.2 * p, rz: 1.5 * Math.sin(2 * u) * (1 - p), k: 0.85 };
  }
  const p = Math.min(1, u / 1.25) ** 2;
  const b = Math.max(0, u - 1.25);
  const q = ease(b / 0.5);
  return { x: 0.35 * Math.sin(3 * u) * (1 - p), y: lerp(base.y, rest, p) + 0.34 * Math.abs(Math.sin(6.5 * b)) * Math.exp(-3.2 * b), rx: lerp(0.38, FLAT, q), ry: 0.4 * q, rz: TAU * 1.5 * p, k: 0.85 };
}

function steerPose(t, s) {
  const m = s.maneuver;
  const o = { y: 0.3, rx: 0.28, k: 0.62 };
  if (m === 'turn') return { ...o, x: 1.05 * Math.sin(0.8 * t), y: 0.3 + 0.14 * Math.sin(1.6 * t), rz: -0.75 * Math.cos(0.8 * t) };
  if (m === 'loop') {
    const a = Math.PI / 2 - 1.5 * t;
    return { ...o, x: 0.72 * Math.cos(a), y: 0.2 + 0.72 * Math.sin(a), rz: a - Math.PI };
  }
  if (m === 'eight') {
    const w = 0.85;
    return { ...o, x: 1.1 * Math.sin(w * t), y: 0.25 + 0.48 * Math.sin(2 * w * t), rz: Math.atan2(0.96 * Math.cos(2 * w * t), 1.1 * Math.cos(w * t)) - Math.PI / 2 };
  }
  const p = ease((t - 0.6) / 4.2);
  const q = ease((t - 4.4) / 1.4);
  return { ...o, x: lerp(0, 1.55, p), y: lerp(0.4, FLOOR + s.halfH * 0.62 + 0.02, p), rz: lerp(-1.25 * ease(t / 0.8), 0, q), rx: lerp(0.28, 0.1, q) };
}

const stars = (n) => `${'★'.repeat(n)}${'☆'.repeat(5 - n)}`;
const rows = (list) => list.map((x, i) => `<b>${i + 1}.</b> ${x}`);
const beaufortRows = BEAUFORT.map((b) => `<b>F${b.force} ${b.name}</b> · ${b.mph[1] > 90 ? `${b.mph[0]}+` : `${b.mph[0]}–${b.mph[1]}`} mph. ${b.sign}. ${b.note}`);
const fig = (file, alt, html) => `<figure class="fig"><img src="/assets/card-${file}.jpg" alt="${alt}" width="88" height="66" /><figcaption>${html}</figcaption></figure>`;

/**
 * Each chapter: id (also the URL hash), rail label, title, lines(s) → [primary, secondary],
 * control (the one small control), details (Details units; '#…' is a heading), cam, pose(t, s, dt), and stage extras.
 */
export const CHAPTERS = [
  {
    id: 'hero', rail: 'Start', title: 'Learn to fly a kite', label: 'An interactive field guide',
    lines: () => ['From reading the wind on the ground to steering loops in the sky, one idea at a time.', `<q>Especially for those who say, ‘I could never get a kite to fly.’</q> ${c('AKA')}`],
    cam: { yaw: -0.5, pitch: -0.12 },
    pose: (t) => fly(t),
  },
  {
    id: 'anatomy', rail: 'Meet the kite', title: 'Meet the kite',
    lines: (s) => [
      s.part ? `<b>${ANATOMY[s.part][0]}.</b> ${ANATOMY[s.part][1]}` : `A kite is <q>a tethered aircraft that generates lift to overcome gravity</q>, named after the hawk called a kite. ${c('AKA')}`,
      'Pick a label beside the kite to see what each part does.',
    ],
    control: { type: 'parts' },
    details: [
      '#More about the parts',
      '<b>Vents</b> relieve pressure; <b>vanes</b> stabilize the kite like a rudder.',
      'Bridles range from none to 2, 3 or 4 legs. Some kites have more than 50 bridle lines.',
      `Bridle line is usually the same strength as the flying line. ${c('AKA')}`,
    ],
    cam: { yaw: 0.25, pitch: 0.04, shift: -0.1 }, line: 'stub', tailWind: 0, still: 0,
    pose(t, s, dt) {
      // A slow turn from side to side, never edge-on, so the labels always point at something.
      const target = s.part ? 0.5 : 0.85 * Math.sin(0.35 * t);
      s.spin += (target - s.spin) * (dt ? Math.min(1, 3 * dt) : 1);
      return { rx: 0.05, ry: s.spin };
    },
  },
  {
    id: 'styles', rail: 'Kite styles', title: 'Kite styles and the wind they like',
    lines: (s) => {
      const k = KITES[s.kite];
      return [`<b>${k.name}.</b> ${k.character}`, `Flies in ${k.range}. Beginner friendly: <span aria-label="${k.beginner} out of 5">${stars(k.beginner)}</span> ${c(k.src)} Pick another kite below.`];
    },
    details: [
      `A single-line kite <q>goes up and stays there</q>. A dual-line kite <q>goes where you tell it.</q> ${c('Kite Guys')}`,
      `Starting out? Try a nylon delta, Eddy or sled. ${c('AKA')} If you only own one kite, make it a delta or a diamond. ${c('WindUp')} Fighter kites are the hardest to fly. ${c('AKA')}`,
      '#The six kites',
      ...Object.values(KITES).map((k) => `<b>${k.name}</b> · ${k.range}. ${k.blurb} ${c(k.src)}`),
      '#More styles',
      fig('rokkaku', 'Illustration of a six-sided rokkaku kite with a red circle', `<b>Rokkaku</b> means "six corners": a 4–7 ft Japanese fighter kite with a four-leg bridle. ${c('AKA')} Its large surface also makes it a good platform for kite aerial photography. ${c('Into The Wind')}`),
      fig('edo', 'Illustration of a rectangular Japanese Edo kite painted with a warrior face', `<b>Edo</b>: a bowed bamboo frame holding a sheet of washi paper. <q>The slight curve of the frame gives the picture its lift.</q> Flat kites like this need tails. ${c('Designboom · AKA')}`),
      fig('delta-conyne', 'Illustration of a delta conyne kite: a triangular box cell with delta wings', `<b>Delta conyne</b>: a box kite with delta wings. It <q>combine[s] the stability of the box design with lots of extra lifting power</q> from the wings. ${c('My Best Kite')}`),
      fig('giant', 'Illustration of a giant inflatable whale kite hanging from a lifter kite over a beach crowd', `<b>Giants and inflatables</b>: mega-kites cover about 900 m² and are anchored by <q>a dump truck with a load of bricks</q>. Inflatables hang from a lifter kite. ${c('My Best Kite')}`),
      `Japan's Sagami Shindo needs a team of 80–100 people and at least 22 mph of wind. ${c('My Best Kite')}`,
    ],
    cam: { yaw: 0, pitch: 0.04 }, line: 'stub', tailWind: 0, still: 0,
    pose: (t) => ({ rx: 0.08, ry: -0.45 + 0.28 * Math.sin(0.5 * t) }),
  },
  {
    id: 'wind', rail: 'Read the wind', title: 'Read the wind',
    lines: (s) => {
      const b = beaufortFor(s.wind);
      const k = KITES[s.kite];
      const fit = s.wind < k.min ? 'too little for' : s.wind > k.max ? 'too much for' : 'good for';
      return [`<b>${s.wind} mph · Force ${b.force}, ${b.name.toLowerCase()}.</b> ${b.sign}. ${b.note} ${c('AKA · WindUp')}`, `That is ${fit} this ${k.name.toLowerCase()}, which flies in ${k.range}. ${c(k.src)}`];
    },
    control: { type: 'range', key: 'wind', label: 'Wind', min: 0, max: 35, unit: 'mph' },
    details: [
      `Sources differ on the ideal range. Most kites fly in 4–15 mph ${c('AKA')}. Other guides say 5–15 ${c('Ranger Rick')}, 8–15 ${c('AKA web')}, 8–18 ${c('WindUp')}, or 5–25 for most kites ${c('Prof. Kite')}.`,
      '#The Beaufort scale',
      ...beaufortRows,
      "#Find the wind's direction",
      'Watch flags, banners, weather vanes, smoke, streamers and other kites. Or drop a few blades of grass.',
      'Turn your face until the wind sounds the same in both ears.',
      `Wind is named for where it comes <em>from</em>. ${c('AKA')}`,
      `<q>If the wind's in your face, you're in the wrong place!</q> Archie Stewart ${c('AKA')}`,
      `A flag standing straight out means <q>you're in the zone</q> ${c('WindUp')}, but for beginners it can also mean strong wind ${c('Ranger Rick')}.`,
      `A bright, still afternoon is the hardest kite day. A slightly grey, breezy day is better. ${c('WindUp')}`,
    ],
    cam: { yaw: -0.75, pitch: -0.08 }, streaks: (s) => s.wind,
    pose(t, s) {
      const k = KITES[s.kite];
      if (s.wind < k.min) return sag(t);
      const f = fly(t, 0.6 + s.wind / 20);
      return s.wind > k.max ? add(f, shake(t, Math.min(1.6, 0.6 + (s.wind - k.max) / 8))) : f;
    },
  },
  {
    id: 'spot', rail: 'Pick your spot', title: 'Pick your spot',
    lines: (s) => [`<b>Spot ${s.spot}.</b> ${SPOTS.find((x) => x.id === s.spot).verdict}`, `Fly in large open fields, parks, hilltops and beaches. <q>The more room you have, the more line you can let out.</q> ${c('AKA')}`],
    control: { type: 'spots' },
    details: [
      '#Safety rules',
      `<b>Never fly near power lines.</b> If a kite tangles in one, leave it there and call your electric company. Never use metal wire as line. ${c('AKA')}`,
      `Never fly in stormy weather or when a storm is coming. Wet lines conduct electricity. ${c('AKA · WindUp')}`,
      `Stay away from cars and roads. Never fly over people. Never leave a kite unattended. ${c('AKA')}`,
      `US FAA rules: stay below 500 ft and more than 5 miles from any airport. ${c('AKA web')}`,
      `Stay at least 20 ft from other fliers. Keep your line shorter than the distance to the nearest obstacle. ${c('AKA')}`,
      `<q>Avoid trees (they eat kites!)</q> Trees, hills and buildings make turbulence up to seven times their height downwind. ${c('AKA')}`,
    ],
    cam: { yaw: -0.4, pitch: -0.05 }, streaks: () => 10,
    pose: (t, s) => add({ ...fly(t), k: 0.72 }, { y: 0.3, ...(s.spot === 'B' ? shake(t, 1.1) : {}) }),
  },
  {
    id: 'setup', rail: 'Set up', title: 'Set up on the ground',
    lines: () => [`Put it together at home first. <q>Bridles on the front, sticks on the back and tails at the bottom.</q> ${c('AKA')}`, 'Then stand with your back to the wind.'],
    details: [
      '#Five steps',
      ...rows([
        `<b>Put it together at home first.</b> <q>Bridles on the front, sticks on the back and tails at the bottom.</q> ${c('AKA')}`,
        `<b>Tie on the line.</b> Make an overhand loop in the end of the line, then fix it to the bridle with a lark's head knot so it comes off easily. ${c('AKA')}`,
        `<b>Add a tail if the kite needs one.</b> Start at about 7× the kite's length. A tail adds drag, not weight. Strips of plastic bag work fine. ${c('AKA')}`,
        `<b>Check the balance.</b> Hang the kite from the bridle point: the nose should sit slightly up. Flex the frame to check both sides match. ${c('AKA')}`,
        '<b>Stand with your back to the wind.</b>',
      ]),
      '#Your kit',
      `<b>Line:</b> braided polyester (Dacron) is best, in the smallest diameter that's strong enough. Lines come in 20, 30, 50 and 80 lb strengths. Every knot cuts strength by 15–50%. Skip monofilament fishing line. ${c('AKA')}`,
      `<b>Reel or winder:</b> the more line it takes up per turn, the faster you can work. Always unwind from the same side you wound on, or you'll double the twists. ${c('AKA')}`,
      `<b>You:</b> gloves stop line burns. Sunburn is the most common kite injury, so bring a hat, sunglasses and sunscreen. ${c('AKA')}`,
    ],
    cam: { yaw: -0.35, pitch: 0.34, y: -0.75 }, floor: true, line: 'floor', tailWind: 0, still: 0,
    pose: (t) => ({ y: rest, rx: FLAT, ry: 0.45 + 0.12 * Math.sin(0.3 * t) }),
  },
  {
    id: 'launch', rail: 'Launch', title: 'Launch: no running required',
    lines: (s) => [LAUNCH[s.launch].line, `<b>Running is a myth.</b> Runners trip and crash, and the kite falls as soon as they stop. ${c('AKA')}`],
    control: { type: 'choice', key: 'launch', label: 'Method', options: Object.entries(LAUNCH).map(([id, m]) => [id, m.name]), replay: true },
    details: [
      `<q>Since airplanes take off into the wind, your kite should too.</q> ${c('AKA')}`,
      '#From the hand (moderate wind)',
      ...rows(['Stand with your back to the wind and hold the kite up by the bridle point.', 'Let it drift away a little as you let line out steadily.', 'Pull in as it points up, so it climbs. Repeat.', `If it doesn't climb, take one or two steps backward while pulling steadily. ${c('AKA · AKA web · Prof. Kite')}`]),
      '#Long-line launch (light wind)',
      ...rows([`Let out 100–200 ft of line. ${c('AKA')} Other guides use 50–100 ft. ${c('Ranger Rick · AKA web')}`, 'A helper holds the kite up, facing you and the wind. The helper stands behind it and should know <q>which end is up</q>.', 'On your signal the helper lets go and <b>never throws</b> it.', 'Stand still and pull the line in quickly, hand over hand. The kite climbs up into the stronger wind above.']),
      '#Solo launch',
      ...rows(['Prop the kite nose-up against a bush, post, wall, rock or bag.', 'Walk out about 50 ft, letting out line.', `Wait for a gust, then pull firmly while walking backward. ${c('AKA web · Ranger Rick')}`]),
      '#Strong-wind launch',
      ...rows(['Launch from the hand. Wear gloves, and anchor big kites.', 'Watch for the kite being overpowered as it climbs: spinning, looping, diving.', `Fix it with a longer tail, and move the tow point toward the top ¼" at a time. ${c('AKA')}`]),
      '#Dual-line launch',
      ...rows(['Lay out the kite and lines completely. Check the connectors and bridles.', 'Use at least 60–100 ft of line, and make both lines exactly the same length.', `Check behind you, then step backward with both handles pulled to your sides. ${c('AKA web · Prof. Kite · Kite Guys')}`]),
    ],
    cam: { yaw: -0.45, pitch: 0.08, y: -0.2 }, floor: true, still: 6,
    pose(t, s) {
      const m = LAUNCH[s.launch];
      const p = ease((t - m.delay) / m.dur);
      const f = fly(t, p);
      return { ...f, y: lerp(FLOOR + s.halfH * 0.85 + 0.02, f.y + 0.2, p), rx: lerp(m.rx0, 0.38, p), rz: f.rz + (m.wob ? 0.35 * Math.sin(6 * t) * Math.sin(Math.PI * p) : 0), k: 0.85 };
    },
  },
  {
    id: 'climb', rail: 'Climb', title: 'Climb and stay up',
    lines: () => [`Letting line out makes the kite go <b>lower and farther</b>. Taking line in brings it <b>higher and closer</b>. ${c('AKA')}`, 'The wind is stronger and smoother higher up, so get the kite above the slow, bumpy air near the ground.'],
    control: { type: 'buttons', buttons: [['Let out', (s) => (s.line = Math.min(4, s.line + 1))], ['Take in', (s) => (s.line = Math.max(0, s.line - 1))]] },
    details: [
      '#Staying up',
      '<b>Pull-ups:</b> long pulls alternated with letting line out. Let out more than you take in each time.',
      '<b>Pumping:</b> <q>a series of sharp pulls separated by short periods of little or no line movement.</q> Bigger kites need longer pulls. It works best when surface wind is weak.',
      'The wind is stronger and smoother higher up, so get the kite above the slow, bumpy air near the ground.',
      'If the kite falls or glides toward you, pull in, hand over hand if it keeps falling.',
      `<q>The highest kite is not the best kite.</q> ${c('AKA')}`,
    ],
    cam: { yaw: -0.6, pitch: -0.06 }, streaks: () => 9, still: 4,
    pose(t, s, dt) {
      s.lineS += (s.line - s.lineS) * (dt ? Math.min(1, 2.5 * dt) : 1);
      const u = s.lineS / 4;
      const p = ease(t / 2.6);
      const f = fly(t);
      return { ...f, y: lerp(-0.95, lerp(0.8, -0.3, u) + f.y, p), z: lerp(1.3, -3.4, u) };
    },
  },
  {
    id: 'winds', rail: 'Every wind', title: 'Fly in every kind of wind',
    lines: (s) => {
      const p = PATTERNS[s.pattern];
      return [`<b>${p.name}, about ${p.mean} mph.</b> ${p.tips[0]}`, p.tips[1]];
    },
    control: { type: 'choice', key: 'pattern', label: 'Wind', options: Object.entries(PATTERNS).map(([id, p]) => [id, p.name]) },
    details: (s) => [
      `#${PATTERNS[s.pattern].name}`,
      ...PATTERNS[s.pattern].tips,
      '#Tune the kite: heavy wind',
      'Longer tails. More bow, flex or dihedral. A smaller or vented sail. Bridle (tow point) set higher.',
      '#Tune the kite: light wind',
      'No tail. A light frame. Less dihedral, a large sail. Bridle (tow point) set lower.',
      `Move the tow point ¼" ${c('AKA')} to ½" ${c('AKA web')} at a time.`,
      `<q>Changes in wind speed are worse than changes in direction.</q> Beaches and lakes have smoother wind. Dawn and dusk winds are light and variable. ${c('AKA · AKA web')}`,
    ],
    cam: { yaw: -0.75, pitch: -0.08 },
    streaks: (s, t) => PATTERNS[s.pattern].mean * (1 + PATTERNS[s.pattern].g * Math.sin(1.7 * t) * Math.sin(0.45 * t)),
    pose(t, s) {
      const p = PATTERNS[s.pattern];
      if (p.mean < 4) return sag(t);
      let f = fly(t, 0.6 + p.mean / 20);
      f = add(f, { y: p.g * 0.55 * Math.sin(1.7 * t) * Math.sin(0.45 * t), x: p.shift * 1.5 * Math.sin(0.35 * t), ry: p.shift * 0.9 * Math.sin(0.35 * t) });
      if (p.nearTrees) f = add(f, shake(t, 1));
      else if (p.mean > 18) f = add(f, shake(t, 0.5));
      return f;
    },
  },
  {
    id: 'steer', rail: 'Steer', title: 'Steer a dual-line kite', note: 'shown with the sport kite',
    lines: (s) => [MANEUVER[s.maneuver].line, 'At the edges of the wind window the kite slows down, loses power and almost hovers. Straight ahead and low is the power zone.'],
    control: { type: 'choice', key: 'maneuver', label: 'Manoeuvre', options: Object.entries(MANEUVER).map(([id, m]) => [id, m.name]), replay: true },
    details: [
      '#The wind window',
      'The <b>power zone</b>, straight in front of you near the ground, gives maximum speed and pull. At the <b>edges</b> (far left, far right and overhead) the kite slows down, loses power and almost hovers.',
      '#Flying on two lines',
      '<q>Small flicks of the wrist. Hands close to the chest. Let the kite respond before you ask it for more.</q>',
      `Before every flight, lay both lines out and confirm they're exactly the same length. A stretched line makes the kite pull to one side. Spectra or Dyneema lines don't stretch. ${c('Kite Guys')}`,
      `Uneven lines make the kite spin toward the shorter line. Fly loops instead of spinning circles, and keep the kite downwind while you learn. ${c('AKA web')}`,
      `To land, steer to the far left or right edge until the kite runs out of power, then walk toward it and let it settle. ${c('Kite Guys')}`,
      `Stay away from spectators, and never fly in crowded areas. ${c('AKA web')} Tricks like axels, fades and yo-yos come later. <q>Give it one afternoon.</q>`,
    ],
    forceKite: 'sport', cam: { yaw: 0, pitch: 0.06, y: -0.15, zoom: 1.2 }, floor: true, line: 'dual', still: 1.2,
    pose: steerPose,
  },
  {
    id: 'crash', rail: 'Crashes', title: 'Why kites crash, and how not to',
    lines: (s) => [`<b>${CRASHES[s.crash].title}.</b> ${CRASHES[s.crash].what}`, `<b>Fix:</b> ${CRASHES[s.crash].fix} ${c(CRASHES[s.crash].src)}`],
    control: { type: 'choice', key: 'crash', label: 'Cause', options: Object.entries(CRASHES).map(([id, x]) => [id, x.title]), replay: true },
    details: (s) => [
      `#The fix: ${CRASHES[s.crash].title.toLowerCase()}`,
      `${CRASHES[s.crash].fix} ${c(CRASHES[s.crash].src)}`,
      "#Won't rise?",
      'Too little wind: <q>Eat lunch then try again.</q>',
      'The wind has shifted direction.',
      'Something is blocking the wind, maybe your own body. Use a long-line launch.',
      'The bridle point is too low: move it higher.',
      "The kite isn't symmetric.",
      `Too much tail drag, or line that's too heavy. ${c('AKA')}`,
      '#Misbehaving?',
      `Sinks tail first: too little wind. Comes down head first or spins: too much. ${c('AKA web')}`,
      `Swings side to side: bow it more and/or add a longer tail. ${c('AKA')}`,
      `Fixes you can make in the field: move the tow point, change the bow, add or remove tails or drogues. ${c('AKA web')}`,
      `<q>It's not necessarily 'crash n burn', but more 'crash and learn'!</q> One guide suggests flying in light wind on purpose to <q>learn finesse in your kite control</q>, crashing as you learn to anticipate. ${c('Crashing to progress')}`,
    ],
    cam: { yaw: -0.5, pitch: 0.1, y: -0.2 }, floor: true, still: 8,
    pose: crashPose,
  },
  {
    id: 'tangles', rail: 'Tangles & knots', title: 'Tangles and knots',
    lines: () => [`<q>Tangles happen… It's inevitable.</q> ${c('Kites In The Sky')}`, `<q>Twists are tangles waiting to happen.</q> ${c('Kite Plan Base')}`],
    details: [
      '#Prevent',
      'Fly in open areas, in moderate steady winds of 5–15 mph.',
      `Use good line and a good winder. Keep spare line wound up, not trailing. Wind it evenly and not too tightly. ${c('Kites In The Sky')}`,
      `<q>Never, not ever, put a pile of string on the ground.</q> If you do, re-pile it from the kite end and wind from the top. ${c('Kite Plan Base')}`,
      `<q>Twists are tangles waiting to happen.</q> Wind the line through a carabiner to strip them out. Use a figure-8 wind on card winders. On ring winders, switch hands every few turns. ${c('Kite Plan Base')}`,
      `Crossed lines with another flier? Don't yank. Walk toward each other and the wrap slides down to your hands. ${c('AKA web')}`,
      '#Untangle',
      ...rows(['Keep knots loose. Tight knots get harder.', 'Pull gently, never yank. Keep pulling loops away from each other.', 'For tight spots use needle-nose pliers, a blunt needle, a comb, or a skewer. Insert it, wiggle, and pull one strand.', 'Team up: one person holds the knot open while another works it.', 'Last resort: cut out the tangle and repair the line.']),
      `Carry a hip bag with scissors, tape and spare line. <q>Be someone's hero!</q> ${c('Kites In The Sky')}`,
      '#Knots worth knowing',
      "<b>Lark's head.</b> <q>Most widely used knot in kiting today.</q> The standard way to connect line to kite.",
      "<b>Overhand loop.</b> A loop in the end of the flying line, for a lark's head to grip.",
      '<b>Knotted loop.</b> <q>Easiest way of joining lines to kites.</q>',
      "<b>Prusik.</b> The neat, adjustable part of a bridle. Not a double lark's head.",
      '<b>Butterfly loop.</b> A loop in the middle of a line, for line laundry or anchoring. Unties easily even after heavy load.',
      '<b>Double fisherman\'s.</b> <q>THE knot to use to tie two pieces of Spectra together.</q>',
      `Anchor through a strap or carabiner. <q>Never tie off to a static object with the flying line. It will chafe and weaken.</q> ${c('Kite Plan Base')}`,
    ],
    cam: { yaw: -0.2, pitch: -0.1, y: -0.35 }, line: 'twist', still: 3.2,
    pose: (t) => ({ y: 0.55, rx: 0.3, rz: TAU * 1.25 * (1 - Math.cos(0.45 * t)), k: 0.62 }),
  },
  {
    id: 'land', rail: 'Land', title: 'Land and pack up',
    lines: () => [`How you bring a kite down depends on how hard the line is pulling. With light tension, just pull in smoothly. ${c('AKA')}`, 'Then try it yourself in the flight simulator.'],
    control: { type: 'buttons', buttons: [['Bring it in', 'replay']], link: ['Try it yourself →', '/simulator.html'] },
    details: [
      '#By line tension',
      "<b>No tension:</b> pull in fast enough to keep the line tight. If it's falling fast, drop the winder and go hand over hand.",
      '<b>Light:</b> just pull in smoothly.',
      '<b>Moderate:</b> reeling in adds 1–3 mph of wind. Pull too fast and the kite overflies: it goes overhead and upwind, then dives. Give it slack.',
      '<b>Strong:</b> walk toward the kite while reeling in. When you run out of room, walk back upwind towing it, and repeat.',
      '<b>Overpowered:</b> wait for a dive near the ground, then release lots of slack so it floats down.',
      `<b>Extreme:</b> wrap the line around an anchor and walk out along it, pulling it down hand over hand. ${c('AKA')}`,
      '#Pack up',
      "Don't wind line onto the spool under tension; it can crush the winder. Pile it loosely and spool it later.",
      'Kite in a tree? Release the tension, disconnect the line, and remove them separately. <b>Do not climb the tree.</b>',
      `<q>Never be a danger to yourself or others. Slow down, take it easy, and enjoy!</q> ${c('Prof. Kite')}`,
      `<q>Fly a kite. Just for the health of it.</q> ${c('Kite Guys')} <q>See you in the sky!</q> ${c('Prof. Kite')}`,
      '#Sources',
      'Every fact here comes from these sources, collected in a Gemini Notebook. Where they disagree, the guide shows both.',
      ...Object.entries(SOURCES).map(([k, v]) => `<b>${SHORT[k] ?? k}</b>: ${v}`),
      'Illustrations in the classic guide and the wind ambience were generated with AI. The simulator is a simplified teaching model, not an aerodynamic one.',
    ],
    cam: { yaw: -0.45, pitch: 0.1, y: -0.2 }, floor: true, still: 9,
    pose(t, s) {
      const p = ease((t - 1.5) / 5);
      const q = ease((t - 6.6) / 0.9);
      const f = fly(t, 1 - p);
      return { ...f, y: lerp(f.y + 0.15, lerp(FLOOR + s.halfH * 0.85 + 0.02, rest, q), p), rx: lerp(lerp(0.38, 0.1, p), FLAT, q), k: 0.85 };
    },
  },
];
