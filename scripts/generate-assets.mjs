import { execFileSync } from 'node:child_process';
// One-off media generation via kie.ai. Node only — never imported by the site.
// Run: pnpm assets [name ...]   (existing files are skipped; delete one to regenerate)
//      pnpm assets name:taskId   (download a finished task again without paying for a new one)
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const API = 'https://api.kie.ai/api/v1';
const OUT = new URL('../public/assets/', import.meta.url).pathname;

const keyName =
  'KIE_API_KEY' in process.env
    ? 'KIE_API_KEY'
    : Object.keys(process.env)
        .filter((k) => /kie/i.test(k))
        .at(0);
if (!keyName) throw new Error('No kie.ai key: set KIE_API_KEY in .env');
const KEY = process.env[keyName];
console.log(`using key from ${keyName}`);

const STYLE =
  'Flat, clean vector illustration, soft daylight palette of sky blue, sunflower yellow, coral, teal and cream. No text, no letters, no logos, no watermark.';
const SAIL =
  'Square textile design for a kite sail made of ripstop nylon panels, viewed straight on, filling the whole square edge to edge, bold saturated colors, crisp stitched seams between panels, subtle ripstop grid weave texture. Flat graphic, no kite outline, no background, no shadows, no text, no logos.';

const img = (prompt, aspect_ratio, resolution, ext) => ({
  model: 'gpt-image-2-text-to-image',
  input: { prompt, aspect_ratio, resolution },
  ext,
});

const ASSETS = {
  sky: img(
    'Equirectangular 360 degree panorama of a bright summer sky above a wide open green meadow. Soft painterly cumulus clouds, gentle gradient from deep sky blue at the top to pale warm haze at the horizon, horizon line exactly at the vertical middle, lower half is soft out-of-focus grassy plain fading into haze, distant low tree line. Seamless left and right edges. Stylized, calm, airy. No people, no kites, no birds, no text.',
    '2:1',
    '2K',
    'jpg'
  ),
  'sail-diamond': img(
    `${SAIL} Classic design: four large triangular quadrants in sunflower yellow, coral red, sky blue and white meeting at the center.`,
    '1:1',
    '1K',
    'jpg'
  ),
  'sail-delta': img(
    `${SAIL} Rainbow chevron stripes pointing upward, from red at the top through orange, yellow, green, blue to violet, with one large friendly painted eye in the upper middle, bold black outline.`,
    '1:1',
    '1K',
    'jpg'
  ),
  'sail-sled': img(
    `${SAIL} Vertical stripes in teal, cream and tangerine orange of varying widths, with a small row of white stars along the top edge.`,
    '1:1',
    '1K',
    'jpg'
  ),
  'sail-box': img(
    `${SAIL} Horizontal bands alternating cherry red and white with a thin navy pinstripe between each band.`,
    '1:1',
    '1K',
    'jpg'
  ),
  'sail-parafoil': img(
    `${SAIL} Vertical rainbow cells: equal width vertical columns in red, orange, yellow, green, blue, indigo, violet, magenta, with slightly puffed fabric shading in each column.`,
    '1:1',
    '1K',
    'jpg'
  ),
  'sail-sport': img(
    `${SAIL} Dynamic sport graphic: diagonal slashes of electric lime, black and white over a hot magenta field, sharp geometric shards, sense of speed.`,
    '1:1',
    '1K',
    'jpg'
  ),
  'card-rokkaku': img(
    `A six-sided Japanese rokkaku fighter kite flying high in a blue sky, its taut hexagonal sail with a bold red circle and indigo border, bowed horizontal spars, four-leg bridle visible. ${STYLE}`,
    '4:3',
    '1K',
    'jpg'
  ),
  'card-edo': img(
    `A traditional rectangular Japanese paper kite with bowed bamboo frame, its sail painted with a bold stylized warrior face in thick black outlines, red and indigo colors, flying against a pale sky. Generic folk-art style. ${STYLE}`,
    '4:3',
    '1K',
    'jpg'
  ),
  'card-delta-conyne': img(
    `A delta conyne kite seen from slightly below: its centre is a 3D open-ended triangular-prism box cell made of two fabric bands wrapped around three long parallel spars (the long axis points from the kite nose to its tail), and two flat triangular delta wings stick out sideways from the cell like a plane's wings. Warm and cool fabric panels, flying in a breezy sky over a beach. ${STYLE}`,
    '4:3',
    '1K',
    'jpg'
  ),
  'card-giant': img(
    `A giant inflatable whale-shaped show kite floating low over a beach festival crowd, hanging from the flying line of a large lifter kite above it, tiny people below for scale, many colorful kites in the sky. ${STYLE}`,
    '4:3',
    '1K',
    'jpg'
  ),
  og: img(
    `A cheerful person flying a bright rainbow delta kite on a long line high above a sunny green meadow, long ribbon tail, soft clouds, sense of open space and wind, wide cinematic composition with empty sky on the left. ${STYLE}`,
    '16:9',
    '1K',
    'jpg'
  ),
  'wind-loop': {
    model: 'ai-music-api/sounds',
    input: {
      prompt:
        'gentle outdoor wind ambience over an open meadow, soft grass rustle, distant birds, no music, no melody, no voices',
      model: 'V5',
      sound_loop: true,
    },
    ext: 'mp3',
  },
};

async function api(path, init) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
  });
  const body = await res.json();
  if (!res.ok || body.code !== 200) throw new Error(`${path}: ${body.code ?? res.status} ${body.msg ?? ''}`);
  return body.data;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(taskId) {
  const start = Date.now();
  for (let delay = 3000; Date.now() - start < 10 * 60_000; delay = Math.min(delay * 1.3, 15000)) {
    await sleep(delay);
    const d = await api(`/jobs/recordInfo?taskId=${taskId}`);
    if (d.state === 'fail') throw new Error(`task ${taskId} failed: ${d.failCode} ${d.failMsg}`);
    if (d.state !== 'success') continue;
    if (d.creditsConsumed != null) console.log(`  credits: ${d.creditsConsumed}`);
    // Images: resultJson.resultUrls. Suno sounds: resultJson.data[].audio_url.
    const r = d.resultJson ? JSON.parse(d.resultJson) : {};
    const urls = r.resultUrls ?? r.data?.map((t) => t.audio_url) ?? d.response?.data?.map((t) => t.audio_url);
    if (!urls?.length) throw new Error(`task ${taskId}: success but no result URLs`);
    return urls[0];
  }
  throw new Error(`task ${taskId}: timed out after 10 min`);
}

const args = Object.fromEntries(process.argv.slice(2).map((s) => s.split(':')));
for (const [name, a] of Object.entries(ASSETS)) {
  if (Object.keys(args).length && !(name in args)) continue;
  const file = join(OUT, `${name}.${a.ext}`);
  if (existsSync(file)) {
    console.log(`skip ${name} (exists)`);
    continue;
  }
  console.log(`generating ${name}…`);
  const taskId =
    args[name] ||
    (await api('/jobs/createTask', { method: 'POST', body: JSON.stringify({ model: a.model, input: a.input }) }))
      .taskId;
  const url = await waitFor(taskId);
  const bytes = Buffer.from(await (await fetch(url)).arrayBuffer());
  if (a.ext === 'jpg') {
    // gpt-image returns PNG; re-encode to JPEG with macOS sips to cut size.
    const tmp = `${file}.png`;
    await writeFile(tmp, bytes);
    execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', tmp, '--out', file], {
      stdio: 'ignore',
    });
    execFileSync('rm', [tmp]);
  } else {
    await writeFile(file, bytes);
  }
  console.log(`  saved ${file}`);
}
