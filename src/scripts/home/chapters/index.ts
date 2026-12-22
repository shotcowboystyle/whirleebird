// The homepage's thirteen screens: copy, the one control, details, camera framing and kite pose.
// Copy is trimmed from the classic guide; every fact still comes from data/sources.ts.
import { ANATOMY } from '~/data/anatomy';
import { CRASHES } from '~/data/crashes';
import { KITES } from '~/data/kites';
import type { Kite } from '~/data/kites';
import { SOURCES } from '~/data/sources';
import { PATTERNS, beaufortFor } from '~/data/wind';
import { spotById } from '~/data/world';
import { TAU, lerp } from '~/lib/math';

import { beaufortRows, cite, figure, rows, shortName, stars } from './copy';
import { LAUNCH, MANEUVER } from './options';
import { FLAT, FLOOR, REST, addPose, crashPose, ease, fly, sag, shake, steerPose } from './poses';
import type { Chapter } from './types';

function fitFor(mph: number, { min, max }: Kite) {
  if (mph < min) {
    return 'too little for';
  }
  return mph > max ? 'too much for' : 'good for';
}

const optionsOf = <T>(items: Record<string, T>, name: (item: T) => string) =>
  Object.entries(items).map(([id, item]): [string, string] => [id, name(item)]);

export const CHAPTERS: Chapter[] = [
  {
    id: 'hero',
    rail: 'Start',
    title: 'Learn to fly a kite',
    label: 'An interactive field guide',
    lines: () => [
      'From reading the wind on the ground to steering loops in the sky, one idea at a time.',
      `<q>Especially for those who say, ‘I could never get a kite to fly.’</q> ${cite('AKA')}`,
    ],
    cam: { yaw: -0.5, pitch: -0.12 },
    pose: (t) => fly(t),
  },
  {
    id: 'anatomy',
    rail: 'Meet the kite',
    title: 'Meet the kite',
    lines: (s) => [
      s.part
        ? `<b>${ANATOMY[s.part][0]}.</b> ${ANATOMY[s.part][1]}`
        : `A kite is <q>a tethered aircraft that generates lift to overcome gravity</q>, named after the hawk called a kite. ${cite('AKA')}`,
      'Pick a label beside the kite to see what each part does.',
    ],
    control: { type: 'parts' },
    details: [
      '#More about the parts',
      '<b>Vents</b> relieve pressure; <b>vanes</b> stabilize the kite like a rudder.',
      'Bridles range from none to 2, 3 or 4 legs. Some kites have more than 50 bridle lines.',
      `Bridle line is usually the same strength as the flying line. ${cite('AKA')}`,
    ],
    cam: { yaw: 0.25, pitch: 0.04, shift: -0.1 },
    line: 'stub',
    tailWind: 0,
    still: 0,
    pose(t, s, dt) {
      // A slow turn from side to side, never edge-on, so the labels always point at something.
      const target = s.part ? 0.5 : 0.85 * Math.sin(0.35 * t);
      s.spin += (target - s.spin) * (dt ? Math.min(1, 3 * dt) : 1);
      return { rx: 0.05, ry: s.spin };
    },
  },
  {
    id: 'styles',
    rail: 'Kite styles',
    title: 'Kite styles and the wind they like',
    lines: (s) => {
      const k = KITES[s.kite];
      return [
        `<b>${k.name}.</b> ${k.character}`,
        `Flies in ${k.range}. Beginner friendly: <span aria-label="${k.beginner} out of 5">${stars(k.beginner)}</span> ${cite(k.src)} Pick another kite below.`,
      ];
    },
    details: [
      `A single-line kite <q>goes up and stays there</q>. A dual-line kite <q>goes where you tell it.</q> ${cite('Kite Guys')}`,
      `Starting out? Try a nylon delta, Eddy or sled. ${cite('AKA')} If you only own one kite, make it a delta or a diamond. ${cite('WindUp')} Fighter kites are the hardest to fly. ${cite('AKA')}`,
      '#The six kites',
      ...Object.values(KITES).map((k) => `<b>${k.name}</b> · ${k.range}. ${k.blurb} ${cite(k.src)}`),
      '#More styles',
      figure(
        'rokkaku',
        'Illustration of a six-sided rokkaku kite with a red circle',
        `<b>Rokkaku</b> means "six corners": a 4–7 ft Japanese fighter kite with a four-leg bridle. ${cite('AKA')} Its large surface also makes it a good platform for kite aerial photography. ${cite('Into The Wind')}`
      ),
      figure(
        'edo',
        'Illustration of a rectangular Japanese Edo kite painted with a warrior face',
        `<b>Edo</b>: a bowed bamboo frame holding a sheet of washi paper. <q>The slight curve of the frame gives the picture its lift.</q> Flat kites like this need tails. ${cite('Designboom · AKA')}`
      ),
      figure(
        'delta-conyne',
        'Illustration of a delta conyne kite: a triangular box cell with delta wings',
        `<b>Delta conyne</b>: a box kite with delta wings. It <q>combine[s] the stability of the box design with lots of extra lifting power</q> from the wings. ${cite('My Best Kite')}`
      ),
      figure(
        'giant',
        'Illustration of a giant inflatable whale kite hanging from a lifter kite over a beach crowd',
        `<b>Giants and inflatables</b>: mega-kites cover about 900 m² and are anchored by <q>a dump truck with a load of bricks</q>. Inflatables hang from a lifter kite. ${cite('My Best Kite')}`
      ),
      `Japan's Sagami Shindo needs a team of 80–100 people and at least 22 mph of wind. ${cite('My Best Kite')}`,
    ],
    cam: { yaw: 0, pitch: 0.04 },
    line: 'stub',
    tailWind: 0,
    still: 0,
    pose: (t) => ({ rx: 0.08, ry: -0.45 + 0.28 * Math.sin(0.5 * t) }),
  },
  {
    id: 'wind',
    rail: 'Read the wind',
    title: 'Read the wind',
    lines: (s) => {
      const b = beaufortFor(s.wind);
      const k = KITES[s.kite];
      const fit = fitFor(s.wind, k);
      return [
        `<b>${s.wind} mph · Force ${b.force}, ${b.name.toLowerCase()}.</b> ${b.sign}. ${b.note} ${cite('AKA · WindUp')}`,
        `That is ${fit} this ${k.name.toLowerCase()}, which flies in ${k.range}. ${cite(k.src)}`,
      ];
    },
    control: { type: 'range', key: 'wind', label: 'Wind', min: 0, max: 35, unit: 'mph' },
    details: [
      `Sources differ on the ideal range. Most kites fly in 4–15 mph ${cite('AKA')}. Other guides say 5–15 ${cite('Ranger Rick')}, 8–15 ${cite('AKA web')}, 8–18 ${cite('WindUp')}, or 5–25 for most kites ${cite('Prof. Kite')}.`,
      '#The Beaufort scale',
      ...beaufortRows,
      "#Find the wind's direction",
      'Watch flags, banners, weather vanes, smoke, streamers and other kites. Or drop a few blades of grass.',
      'Turn your face until the wind sounds the same in both ears.',
      `Wind is named for where it comes <em>from</em>. ${cite('AKA')}`,
      `<q>If the wind's in your face, you're in the wrong place!</q> Archie Stewart ${cite('AKA')}`,
      `A flag standing straight out means <q>you're in the zone</q> ${cite('WindUp')}, but for beginners it can also mean strong wind ${cite('Ranger Rick')}.`,
      `A bright, still afternoon is the hardest kite day. A slightly grey, breezy day is better. ${cite('WindUp')}`,
    ],
    cam: { yaw: -0.75, pitch: -0.08 },
    streaks: (s) => s.wind,
    pose(t, s) {
      const k = KITES[s.kite];
      if (s.wind < k.min) {
        return sag(t);
      }
      const f = fly(t, 0.6 + s.wind / 20);
      return s.wind > k.max ? addPose(f, shake(t, Math.min(1.6, 0.6 + (s.wind - k.max) / 8))) : f;
    },
  },
  {
    id: 'spot',
    rail: 'Pick your spot',
    title: 'Pick your spot',
    lines: (s) => [
      `<b>Spot ${s.spot}.</b> ${spotById(s.spot).verdict}`,
      `Fly in large open fields, parks, hilltops and beaches. <q>The more room you have, the more line you can let out.</q> ${cite('AKA')}`,
    ],
    control: { type: 'spots' },
    details: [
      '#Safety rules',
      `<b>Never fly near power lines.</b> If a kite tangles in one, leave it there and call your electric company. Never use metal wire as line. ${cite('AKA')}`,
      `Never fly in stormy weather or when a storm is coming. Wet lines conduct electricity. ${cite('AKA · WindUp')}`,
      `Stay away from cars and roads. Never fly over people. Never leave a kite unattended. ${cite('AKA')}`,
      `US FAA rules: stay below 500 ft and more than 5 miles from any airport. ${cite('AKA web')}`,
      `Stay at least 20 ft from other fliers. Keep your line shorter than the distance to the nearest obstacle. ${cite('AKA')}`,
      `<q>Avoid trees (they eat kites!)</q> Trees, hills and buildings make turbulence up to seven times their height downwind. ${cite('AKA')}`,
    ],
    cam: { yaw: -0.4, pitch: -0.05 },
    streaks: () => 10,
    pose: (t, s) => addPose({ ...fly(t), k: 0.72 }, { y: 0.3, ...(s.spot === 'B' ? shake(t, 1.1) : {}) }),
  },
  {
    id: 'setup',
    rail: 'Set up',
    title: 'Set up on the ground',
    lines: () => [
      `Put it together at home first. <q>Bridles on the front, sticks on the back and tails at the bottom.</q> ${cite('AKA')}`,
      'Then stand with your back to the wind.',
    ],
    details: [
      '#Five steps',
      ...rows([
        `<b>Put it together at home first.</b> <q>Bridles on the front, sticks on the back and tails at the bottom.</q> ${cite('AKA')}`,
        `<b>Tie on the line.</b> Make an overhand loop in the end of the line, then fix it to the bridle with a lark's head knot so it comes off easily. ${cite('AKA')}`,
        `<b>Add a tail if the kite needs one.</b> Start at about 7× the kite's length. A tail adds drag, not weight. Strips of plastic bag work fine. ${cite('AKA')}`,
        `<b>Check the balance.</b> Hang the kite from the bridle point: the nose should sit slightly up. Flex the frame to check both sides match. ${cite('AKA')}`,
        '<b>Stand with your back to the wind.</b>',
      ]),
      '#Your kit',
      `<b>Line:</b> braided polyester (Dacron) is best, in the smallest diameter that's strong enough. Lines come in 20, 30, 50 and 80 lb strengths. Every knot cuts strength by 15–50%. Skip monofilament fishing line. ${cite('AKA')}`,
      `<b>Reel or winder:</b> the more line it takes up per turn, the faster you can work. Always unwind from the same side you wound on, or you'll double the twists. ${cite('AKA')}`,
      `<b>You:</b> gloves stop line burns. Sunburn is the most common kite injury, so bring a hat, sunglasses and sunscreen. ${cite('AKA')}`,
    ],
    cam: { yaw: -0.35, pitch: 0.34, y: -0.75 },
    floor: true,
    line: 'floor',
    tailWind: 0,
    still: 0,
    pose: (t) => ({ y: REST, rx: FLAT, ry: 0.45 + 0.12 * Math.sin(0.3 * t) }),
  },
  {
    id: 'launch',
    rail: 'Launch',
    title: 'Launch: no running required',
    lines: (s) => [
      LAUNCH[s.launch].line,
      `<b>Running is a myth.</b> Runners trip and crash, and the kite falls as soon as they stop. ${cite('AKA')}`,
    ],
    control: {
      type: 'choice',
      key: 'launch',
      label: 'Method',
      options: optionsOf(LAUNCH, (m) => m.name),
      replay: true,
    },
    details: [
      `<q>Since airplanes take off into the wind, your kite should too.</q> ${cite('AKA')}`,
      '#From the hand (moderate wind)',
      ...rows([
        'Stand with your back to the wind and hold the kite up by the bridle point.',
        'Let it drift away a little as you let line out steadily.',
        'Pull in as it points up, so it climbs. Repeat.',
        `If it doesn't climb, take one or two steps backward while pulling steadily. ${cite('AKA · AKA web · Prof. Kite')}`,
      ]),
      '#Long-line launch (light wind)',
      ...rows([
        `Let out 100–200 ft of line. ${cite('AKA')} Other guides use 50–100 ft. ${cite('Ranger Rick · AKA web')}`,
        'A helper holds the kite up, facing you and the wind. The helper stands behind it and should know <q>which end is up</q>.',
        'On your signal the helper lets go and <b>never throws</b> it.',
        'Stand still and pull the line in quickly, hand over hand. The kite climbs up into the stronger wind above.',
      ]),
      '#Solo launch',
      ...rows([
        'Prop the kite nose-up against a bush, post, wall, rock or bag.',
        'Walk out about 50 ft, letting out line.',
        `Wait for a gust, then pull firmly while walking backward. ${cite('AKA web · Ranger Rick')}`,
      ]),
      '#Strong-wind launch',
      ...rows([
        'Launch from the hand. Wear gloves, and anchor big kites.',
        'Watch for the kite being overpowered as it climbs: spinning, looping, diving.',
        `Fix it with a longer tail, and move the tow point toward the top ¼" at a time. ${cite('AKA')}`,
      ]),
      '#Dual-line launch',
      ...rows([
        'Lay out the kite and lines completely. Check the connectors and bridles.',
        'Use at least 60–100 ft of line, and make both lines exactly the same length.',
        `Check behind you, then step backward with both handles pulled to your sides. ${cite('AKA web · Prof. Kite · Kite Guys')}`,
      ]),
    ],
    cam: { yaw: -0.45, pitch: 0.08, y: -0.2 },
    floor: true,
    still: 6,
    pose(t, s) {
      const m = LAUNCH[s.launch];
      const p = ease((t - m.delay) / m.dur);
      const f = fly(t, p);
      return {
        ...f,
        y: lerp(FLOOR + s.halfH * 0.85 + 0.02, f.y + 0.2, p),
        rx: lerp(m.rx0, 0.38, p),
        rz: f.rz + (m.wobble ? 0.35 * Math.sin(6 * t) * Math.sin(Math.PI * p) : 0),
        k: 0.85,
      };
    },
  },
  {
    id: 'climb',
    rail: 'Climb',
    title: 'Climb and stay up',
    lines: () => [
      `Letting line out makes the kite go <b>lower and farther</b>. Taking line in brings it <b>higher and closer</b>. ${cite('AKA')}`,
      'The wind is stronger and smoother higher up, so get the kite above the slow, bumpy air near the ground.',
    ],
    control: {
      type: 'buttons',
      buttons: [
        {
          name: 'Let out',
          act: (s) => {
            s.line = Math.min(4, s.line + 1);
          },
        },
        {
          name: 'Take in',
          act: (s) => {
            s.line = Math.max(0, s.line - 1);
          },
        },
      ],
    },
    details: [
      '#Staying up',
      '<b>Pull-ups:</b> long pulls alternated with letting line out. Let out more than you take in each time.',
      '<b>Pumping:</b> <q>a series of sharp pulls separated by short periods of little or no line movement.</q> Bigger kites need longer pulls. It works best when surface wind is weak.',
      'The wind is stronger and smoother higher up, so get the kite above the slow, bumpy air near the ground.',
      'If the kite falls or glides toward you, pull in, hand over hand if it keeps falling.',
      `<q>The highest kite is not the best kite.</q> ${cite('AKA')}`,
    ],
    cam: { yaw: -0.6, pitch: -0.06 },
    streaks: () => 9,
    still: 4,
    pose(t, s, dt) {
      s.lineS += (s.line - s.lineS) * (dt ? Math.min(1, 2.5 * dt) : 1);
      const u = s.lineS / 4;
      const p = ease(t / 2.6);
      const f = fly(t);
      return { ...f, y: lerp(-0.95, lerp(0.8, -0.3, u) + f.y, p), z: lerp(1.3, -3.4, u) };
    },
  },
  {
    id: 'winds',
    rail: 'Every wind',
    title: 'Fly in every kind of wind',
    lines: (s) => {
      const p = PATTERNS[s.pattern];
      return [`<b>${p.name}, about ${p.mean} mph.</b> ${p.tips[0]}`, p.tips[1]];
    },
    control: { type: 'choice', key: 'pattern', label: 'Wind', options: optionsOf(PATTERNS, (p) => p.name) },
    details: (s) => [
      `#${PATTERNS[s.pattern].name}`,
      ...PATTERNS[s.pattern].tips,
      '#Tune the kite: heavy wind',
      'Longer tails. More bow, flex or dihedral. A smaller or vented sail. Bridle (tow point) set higher.',
      '#Tune the kite: light wind',
      'No tail. A light frame. Less dihedral, a large sail. Bridle (tow point) set lower.',
      `Move the tow point ¼" ${cite('AKA')} to ½" ${cite('AKA web')} at a time.`,
      `<q>Changes in wind speed are worse than changes in direction.</q> Beaches and lakes have smoother wind. Dawn and dusk winds are light and variable. ${cite('AKA · AKA web')}`,
    ],
    cam: { yaw: -0.75, pitch: -0.08 },
    streaks: (s, t) => PATTERNS[s.pattern].mean * (1 + PATTERNS[s.pattern].g * Math.sin(1.7 * t) * Math.sin(0.45 * t)),
    pose(t, s) {
      const p = PATTERNS[s.pattern];
      if (p.mean < 4) {
        return sag(t);
      }
      let f = addPose(fly(t, 0.6 + p.mean / 20), {
        y: p.g * 0.55 * Math.sin(1.7 * t) * Math.sin(0.45 * t),
        x: p.shift * 1.5 * Math.sin(0.35 * t),
        ry: p.shift * 0.9 * Math.sin(0.35 * t),
      });
      if (p.nearTrees) {
        f = addPose(f, shake(t, 1));
      } else if (p.mean > 18) {
        f = addPose(f, shake(t, 0.5));
      }
      return f;
    },
  },
  {
    id: 'steer',
    rail: 'Steer',
    title: 'Steer a dual-line kite',
    note: 'shown with the sport kite',
    lines: (s) => [
      MANEUVER[s.maneuver].line,
      'At the edges of the wind window the kite slows down, loses power and almost hovers. Straight ahead and low is the power zone.',
    ],
    control: {
      type: 'choice',
      key: 'maneuver',
      label: 'Manoeuvre',
      options: optionsOf(MANEUVER, (m) => m.name),
      replay: true,
    },
    details: [
      '#The wind window',
      'The <b>power zone</b>, straight in front of you near the ground, gives maximum speed and pull. At the <b>edges</b> (far left, far right and overhead) the kite slows down, loses power and almost hovers.',
      '#Flying on two lines',
      '<q>Small flicks of the wrist. Hands close to the chest. Let the kite respond before you ask it for more.</q>',
      `Before every flight, lay both lines out and confirm they're exactly the same length. A stretched line makes the kite pull to one side. Spectra or Dyneema lines don't stretch. ${cite('Kite Guys')}`,
      `Uneven lines make the kite spin toward the shorter line. Fly loops instead of spinning circles, and keep the kite downwind while you learn. ${cite('AKA web')}`,
      `To land, steer to the far left or right edge until the kite runs out of power, then walk toward it and let it settle. ${cite('Kite Guys')}`,
      `Stay away from spectators, and never fly in crowded areas. ${cite('AKA web')} Tricks like axels, fades and yo-yos come later. <q>Give it one afternoon.</q>`,
    ],
    forceKite: 'sport',
    cam: { yaw: 0, pitch: 0.06, y: -0.15, zoom: 1.2 },
    floor: true,
    line: 'dual',
    still: 1.2,
    pose: steerPose,
  },
  {
    id: 'crash',
    rail: 'Crashes',
    title: 'Why kites crash, and how not to',
    lines: (s) => [
      `<b>${CRASHES[s.crash].title}.</b> ${CRASHES[s.crash].what}`,
      `<b>Fix:</b> ${CRASHES[s.crash].fix} ${cite(CRASHES[s.crash].src)}`,
    ],
    control: {
      type: 'choice',
      key: 'crash',
      label: 'Cause',
      options: optionsOf(CRASHES, (x) => x.title),
      replay: true,
    },
    details: (s) => [
      `#The fix: ${CRASHES[s.crash].title.toLowerCase()}`,
      `${CRASHES[s.crash].fix} ${cite(CRASHES[s.crash].src)}`,
      "#Won't rise?",
      'Too little wind: <q>Eat lunch then try again.</q>',
      'The wind has shifted direction.',
      'Something is blocking the wind, maybe your own body. Use a long-line launch.',
      'The bridle point is too low: move it higher.',
      "The kite isn't symmetric.",
      `Too much tail drag, or line that's too heavy. ${cite('AKA')}`,
      '#Misbehaving?',
      `Sinks tail first: too little wind. Comes down head first or spins: too much. ${cite('AKA web')}`,
      `Swings side to side: bow it more and/or add a longer tail. ${cite('AKA')}`,
      `Fixes you can make in the field: move the tow point, change the bow, add or remove tails or drogues. ${cite('AKA web')}`,
      `<q>It's not necessarily 'crash n burn', but more 'crash and learn'!</q> One guide suggests flying in light wind on purpose to <q>learn finesse in your kite control</q>, crashing as you learn to anticipate. ${cite('Crashing to progress')}`,
    ],
    cam: { yaw: -0.5, pitch: 0.1, y: -0.2 },
    floor: true,
    still: 8,
    pose: crashPose,
  },
  {
    id: 'tangles',
    rail: 'Tangles & knots',
    title: 'Tangles and knots',
    lines: () => [
      `<q>Tangles happen… It's inevitable.</q> ${cite('Kites In The Sky')}`,
      `<q>Twists are tangles waiting to happen.</q> ${cite('Kite Plan Base')}`,
    ],
    details: [
      '#Prevent',
      'Fly in open areas, in moderate steady winds of 5–15 mph.',
      `Use good line and a good winder. Keep spare line wound up, not trailing. Wind it evenly and not too tightly. ${cite('Kites In The Sky')}`,
      `<q>Never, not ever, put a pile of string on the ground.</q> If you do, re-pile it from the kite end and wind from the top. ${cite('Kite Plan Base')}`,
      `<q>Twists are tangles waiting to happen.</q> Wind the line through a carabiner to strip them out. Use a figure-8 wind on card winders. On ring winders, switch hands every few turns. ${cite('Kite Plan Base')}`,
      `Crossed lines with another flier? Don't yank. Walk toward each other and the wrap slides down to your hands. ${cite('AKA web')}`,
      '#Untangle',
      ...rows([
        'Keep knots loose. Tight knots get harder.',
        'Pull gently, never yank. Keep pulling loops away from each other.',
        'For tight spots use needle-nose pliers, a blunt needle, a comb, or a skewer. Insert it, wiggle, and pull one strand.',
        'Team up: one person holds the knot open while another works it.',
        'Last resort: cut out the tangle and repair the line.',
      ]),
      `Carry a hip bag with scissors, tape and spare line. <q>Be someone's hero!</q> ${cite('Kites In The Sky')}`,
      '#Knots worth knowing',
      "<b>Lark's head.</b> <q>Most widely used knot in kiting today.</q> The standard way to connect line to kite.",
      "<b>Overhand loop.</b> A loop in the end of the flying line, for a lark's head to grip.",
      '<b>Knotted loop.</b> <q>Easiest way of joining lines to kites.</q>',
      "<b>Prusik.</b> The neat, adjustable part of a bridle. Not a double lark's head.",
      '<b>Butterfly loop.</b> A loop in the middle of a line, for line laundry or anchoring. Unties easily even after heavy load.',
      "<b>Double fisherman's.</b> <q>THE knot to use to tie two pieces of Spectra together.</q>",
      `Anchor through a strap or carabiner. <q>Never tie off to a static object with the flying line. It will chafe and weaken.</q> ${cite('Kite Plan Base')}`,
    ],
    cam: { yaw: -0.2, pitch: -0.1, y: -0.35 },
    line: 'twist',
    still: 3.2,
    pose: (t) => ({ y: 0.55, rx: 0.3, rz: TAU * 1.25 * (1 - Math.cos(0.45 * t)), k: 0.62 }),
  },
  {
    id: 'land',
    rail: 'Land',
    title: 'Land and pack up',
    lines: () => [
      `How you bring a kite down depends on how hard the line is pulling. With light tension, just pull in smoothly. ${cite('AKA')}`,
      'Then try it yourself in the flight simulator.',
    ],
    control: {
      type: 'buttons',
      buttons: [{ name: 'Bring it in', act: 'replay' }],
      link: { href: '/simulator.html', name: 'Try it yourself →' },
    },
    details: [
      '#By line tension',
      "<b>No tension:</b> pull in fast enough to keep the line tight. If it's falling fast, drop the winder and go hand over hand.",
      '<b>Light:</b> just pull in smoothly.',
      '<b>Moderate:</b> reeling in adds 1–3 mph of wind. Pull too fast and the kite overflies: it goes overhead and upwind, then dives. Give it slack.',
      '<b>Strong:</b> walk toward the kite while reeling in. When you run out of room, walk back upwind towing it, and repeat.',
      '<b>Overpowered:</b> wait for a dive near the ground, then release lots of slack so it floats down.',
      `<b>Extreme:</b> wrap the line around an anchor and walk out along it, pulling it down hand over hand. ${cite('AKA')}`,
      '#Pack up',
      "Don't wind line onto the spool under tension; it can crush the winder. Pile it loosely and spool it later.",
      'Kite in a tree? Release the tension, disconnect the line, and remove them separately. <b>Do not climb the tree.</b>',
      `<q>Never be a danger to yourself or others. Slow down, take it easy, and enjoy!</q> ${cite('Prof. Kite')}`,
      `<q>Fly a kite. Just for the health of it.</q> ${cite('Kite Guys')} <q>See you in the sky!</q> ${cite('Prof. Kite')}`,
      '#Sources',
      'Every fact here comes from these sources, collected in a Gemini Notebook. Where they disagree, the guide shows both.',
      ...Object.entries(SOURCES).map(([k, v]) => `<b>${shortName(k)}</b>: ${v}`),
      'Illustrations in the classic guide and the wind ambience were generated with AI. The simulator is a simplified teaching model, not an aerodynamic one.',
    ],
    cam: { yaw: -0.45, pitch: 0.1, y: -0.2 },
    floor: true,
    still: 9,
    pose(t, s) {
      const p = ease((t - 1.5) / 5);
      const q = ease((t - 6.6) / 0.9);
      const f = fly(t, 1 - p);
      return {
        ...f,
        y: lerp(f.y + 0.15, lerp(FLOOR + s.halfH * 0.85 + 0.02, REST, q), p),
        rx: lerp(lerp(0.38, 0.1, p), FLAT, q),
        k: 0.85,
      };
    },
  },
];
