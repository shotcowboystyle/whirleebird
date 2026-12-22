// HTML for the classic guide's info boxes.
import { CRASHES } from '~/data/crashes';
import type { CrashCause, CrashInfo } from '~/data/crashes';
import { KITES } from '~/data/kites';
import type { KiteId } from '~/data/kites';
import { SOURCES } from '~/data/sources';
import { PATTERNS, beaufortFor } from '~/data/wind';
import type { PatternId } from '~/data/wind';

const CLEAN_LANDING: CrashInfo = {
  title: 'Clean landing',
  what: 'The kite ran out of power at the edge of the window and settled.',
  fix: '',
  src: 'Kite Guys',
};

export const resultOf = (cause: CrashCause | null) => (cause ? CRASHES[cause] : CLEAN_LANDING);

/** Top of the wind scale drawn in the kite style box, in mph. */
const SCALE_MAX = 31;
const percent = (mph: number) => `${(mph / SCALE_MAX) * 100}%`;

export function styleHtml(id: KiteId) {
  const k = KITES[id];
  const ticks = [0, 4, 13, 19, 25, SCALE_MAX].map((m) => `<span style="left:${percent(m)}">${m}</span>`).join('');
  return `
      <h4>${k.name}</h4>
      <div class="range" role="img" aria-label="Flies in ${k.range}"><i style="left:${percent(k.min)};right:calc(100% - ${percent(k.max)})"></i>${ticks}</div>
      <p><b>Wind:</b> ${k.range} <cite class="src">${k.src}</cite></p>
      <p><b>Beginner friendly:</b> <span class="dots" aria-label="${k.beginner} out of 5">${'★'.repeat(k.beginner)}${'☆'.repeat(5 - k.beginner)}</span></p>
      <p>${k.character}</p>
      <p class="note">${k.blurb}</p>`;
}

const VERDICTS = {
  'too little': { badge: 'too-little', text: 'Too little' },
  yes: { badge: '', text: 'Yes!' },
  'too much': { badge: 'too-much', text: 'Too much' },
};

export function beaufortHtml(mph: number) {
  const b = beaufortFor(mph);
  const { badge, text } = VERDICTS[b.verdict];
  const kites = Object.values(KITES)
    .map((k) => `<span class="${mph >= k.min && mph <= k.max ? '' : 'no'}">${k.name}</span>`)
    .join('');
  return `
      <div class="row"><b>Force ${b.force} · ${b.name}</b><span class="badge ${badge}">${text}</span></div>
      <div class="row">${b.sign} · ${Math.round(mph * 1.609)} km/h · ${Math.round(mph * 0.869)} knots</div>
      <div>${b.note}</div>
      <div class="fit">${kites}</div>
      <p class="src-line"><cite class="src">AKA · WindUp</cite></p>`;
}

export function patternHtml(id: PatternId) {
  const p = PATTERNS[id];
  const tow = { '-1': ', tow point low', '0': '', '1': ', tow point high' }[String(p.tow ?? 0)] ?? '';
  const tips = p.tips.map((tip) => `<li>${tip}</li>`).join('');
  return `<h4>${p.name} · about ${p.mean} mph</h4><p>Demo kite: <b>${KITES[p.kite].name}</b>${p.tail === 0 ? ', no tail' : ''}${tow}.</p><ul class="facts">${tips}</ul>`;
}

export function crashHtml(cause: CrashCause) {
  const c = CRASHES[cause];
  return `<h4>${c.title}</h4><p>${c.what}</p><p><em>Fix:</em> ${c.fix} <cite class="src">${c.src}</cite></p><p class="src-line" data-result>Watch…</p>`;
}

export const sourcesHtml = () =>
  Object.entries(SOURCES)
    .map(([name, title]) => `<li><b>${name}</b>: ${title}</li>`)
    .join('');
