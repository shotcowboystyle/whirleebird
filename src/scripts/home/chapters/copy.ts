// Small HTML builders for chapter copy.
import { SOURCES } from '~/data/sources';
import { BEAUFORT } from '~/data/wind';

// "AKA" reads as "also known as", so the two Kitefliers Association sources get plainer short names on screen.
const SHORT: Record<string, string> = { AKA: 'Kitefliers Assn.', 'AKA web': 'kite.org' };
export const shortName = (source: string) => SHORT[source] ?? source;

/** A small source label; the full source title is its tooltip. */
export const cite = (src: string) => {
  const keys = [...new Set(src.split(' · '))];
  return `<cite class="src" title="${keys.map((k) => SOURCES[k] ?? k).join('; ')}">${keys.map(shortName).join(' · ')}</cite>`;
};
export const stars = (n: number) => `${'★'.repeat(n)}${'☆'.repeat(5 - n)}`;
export const rows = (list: string[]) => list.map((x, i) => `<b>${i + 1}.</b> ${x}`);
export const beaufortRows = BEAUFORT.map(
  (b) =>
    `<b>F${b.force} ${b.name}</b> · ${b.mph[1] > 90 ? `${b.mph[0]}+` : `${b.mph[0]}–${b.mph[1]}`} mph. ${b.sign}. ${b.note}`
);
export const figure = (file: string, alt: string, html: string) =>
  `<figure class="fig"><img src="/assets/card-${file}.jpg" alt="${alt}" width="88" height="66" /><figcaption>${html}</figcaption></figure>`;
