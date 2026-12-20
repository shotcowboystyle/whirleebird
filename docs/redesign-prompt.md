# Redesign prompt: Whirleebird homepage ("kite-first, one screen per chapter")

Paste everything below the line into a new session opened in this repo.

---

## Goal

Redesign the Whirleebird homepage (`index.html`, an interactive 3D guide to flying kites, built with Vite, three.js and GSAP). Today it is a long page that scrolls vertically between 12 chapters over a detailed 3D world (sky, terrain, trees, people). Replace it with a **fullscreen, no-scroll, chapter-by-chapter** experience where **the kite is the only subject**.

Problems with the current version:
1. Too much world detail. The landscape competes with the kite.
2. Chapters scroll past vertically.

## Style and layout reference

Match the layout and visual language of this page exactly (style only, not its content or branding):
https://miaai-lab.github.io/Claude-Opus-5.5-100-HTML-Files/027-origami-crane.html

Fetch its raw HTML (`curl -sL <url>`) and study the `<style>` block and the markup before designing. The key traits, taken from its source:

- **Palette (CSS variables):**
  `--paper:#f7f3ec; --paper-2:#efe8dc; --indigo:#264653; --indigo-soft:#58717a; --coral:#e76f51; --hair:rgba(38,70,83,.16);`
- **Type:** serif body and titles (`"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",P052,Georgia,serif`), with small uppercase sans labels (`"Helvetica Neue","Avenir Next","Segoe UI",Arial,sans-serif`, 10px, `letter-spacing:.34em`). Italic step names. Drop the current Fraunces web font.
- **Easing:** `--ease:cubic-bezier(.2,.75,.25,1)`, with transitions of .3–.7s.
- **Grid:** a masthead row across the top. Below it, a left text panel (`minmax(290px,400px)`) and the stage on the right. Under the stage sits a progress **rail of dots** joined by a hairline, with a filled line that grows as you advance. A footer across the bottom, separated by a hairline, lists the keyboard hints as `<kbd>` chips.
- **Left panel:** a huge **outlined numeral** for the chapter number (`color:transparent; -webkit-text-stroke:1.1px var(--indigo)`, roughly 132–236px), with a small coral superscript. Then an uppercase label such as "Chapter 3 of 12", an italic chapter name, and one or two short instruction lines (`max-width:30ch`). Below those, round 48px hairline-bordered prev/next buttons and a pill "auto-play" toggle with a pulsing coral dot. Last comes a swatch picker: small labelled tiles, where the selected one gets a coral underline and a coral ring.
- **Stage:** a flat paper background with a very faint coral radial "sun" behind the object, a hairline "floor" line, and a soft elliptical contact shadow under the object. The object is drawn with flat, faceted shading. There is a "drag to orbit" hint in the corner, and the stage has `touch-action:none; cursor:grab`.
- **Mood:** quiet, editorial, almost flat. Depth comes from the object only.

## Requirements

### Layout and navigation
- The page fills the viewport: `height:100dvh; overflow:hidden` on `html` and `body`. **No vertical or horizontal scrolling at any size**, and no scrolling inside panels either. Each chapter must fit completely inside the viewport.
- Only one chapter is visible at a time. Chapters change in place with a short crossfade and slide of the text panel and numeral, plus a camera and pose transition of the kite. Chapters never scroll past.
- Navigation:
  - prev/next buttons
  - clickable rail dots, with the label showing on hover or for the current dot
  - `←`/`→` keys and `Home`/`End`
  - `P` toggles auto-play
  - horizontal swipe on touch
  - the mouse wheel advances at most one chapter per gesture (debounced)
  - URL hash deep links that use the existing chapter ids (`#anatomy`, `#launch`, …), kept in sync with `history.replaceState`
- Masthead: the Whirleebird wordmark and favicon kite at the left. At the right, a short italic note and links to **Simulator** and **Classic version**.

### Chapters
Reuse the existing chapter ids and order from the current `index.html`:
`hero, anatomy, styles, wind, spot, setup, launch, climb, winds, steer, crash, tangles, land`.

- Trim the copy as far as possible. What shows by default is a title, one to three sentences, and at most **one** small interactive control where the chapter needs it. Examples: a part picker for anatomy, a wind-speed slider for wind and winds, a crash-cause picker for crash.
- **Progressive disclosure is allowed for long or detailed copy.** Put fact lists, tables (such as the Beaufort rows), image cards, extra tips and sources behind a quiet "Details" or "More" toggle in the panel:
  - **Opening:** the toggle opens a layer inside the viewport, either a panel that slides over the stage from the left edge or an expanding sheet on mobile. It must never make the page scroll. If the content is longer than the layer, page through it in sections ("1 / 3" with arrows) instead of scrolling inside it.
  - **Closing:** `Esc`, the close button and clicking outside all close the layer. Focus moves into the layer when it opens and returns to the toggle when it closes. The toggle uses `aria-expanded`.
  - **Chapter changes:** switching chapters closes the layer.
  - **Visibility:** the kite stays visible, at least partly, while the layer is open.
- Copy that still doesn't fit can go in a small "More in the classic guide →" link to that chapter's anchor in `classic.html`.
- Keep facts accurate to `src/data.js`, and keep its source attribution style (`<cite class="src">`) where a fact is quoted.

### The kite is the subject
- The stage renders **only the kite**: its sail, spars, bridle, tail and the start of the flying line. Do not render terrain, sky texture, trees, people, buildings or clouds.
- Add other elements only when a chapter's idea needs them, and keep them minimal and flat in the palette. Some examples:
  - thin animated wind streaks, in `--indigo-soft` at low opacity, for the wind chapters
  - the floor hairline and contact shadow for setup, launch and land
  - a second line for the dual-line steer chapter
  - a simple flat hand or spool glyph only if it is essential
- Each chapter defines a kite pose and animation, plus a camera framing that keeps the kite large and centered on the stage. Some examples:
  - anatomy: slow turntable, with leader-line labels for the parts
  - launch: the kite lifts off the floor line
  - climb: the kite rises and settles
  - steer: figure-eights and loops
  - crash: a spin and drop onto the floor with a shadow bounce
  - land: a gentle descent
  - tangles: two lines twisting
- Drag to orbit (yaw, plus a limited pitch), easing back to the chapter's framing when released. Respect `prefers-reduced-motion`: no autoplay, no idle motion, and instant transitions.

### Rendering style: "almost flat, 3D when necessary"
- Keep three.js. Use a transparent `WebGLRenderer` over the CSS paper background.
- Use flat-shaded materials (`MeshLambertMaterial` with `flatShading` or `MeshToonMaterial`), a soft hemisphere light and one directional light. No fog, no environment map, no post-processing.
- Sails use **flat palette colors or simple procedural patterns** drawn to a small canvas texture, like the washi swatches in the reference. Do not use the photographic `public/assets/sail-*.jpg` textures on the new page.
- Spars and bridle are drawn in `--indigo`.
- The contact shadow is a CSS radial gradient (as in the reference) or a blurred plane, not shadow maps.

### Kite-style controls (persistent across chapters)
- A **kite type** picker shows all six kites from `KITES` in `src/data.js` (diamond, delta, sled, box, parafoil, sport), each as a small flat icon tile.
- A **sail pattern/color** swatch picker offers three to four options drawn from the palette, such as solid coral, indigo/coral split, striped, or a chevron pattern.
- Store both selections in `localStorage`. Every chapter re-renders with the chosen kite.
- The dual-line steer chapter forces `sport` while it is open and tells the user so, then restores the chosen kite afterwards.

### Pages
1. **`index.html`**: the new chapter experience.
2. **`classic.html`**: the current homepage, moved here unchanged as the fallback. Fix its asset and script paths, and keep the in-page simulator working there.
3. **`simulator.html`**: the flight simulator as a standalone secondary page, linked from the masthead and from the last chapter ("Try it yourself →"). It may reuse the current world scene, or put the simulator in the new minimal style if that is the smaller change. Decide after reading `src/simulator.js` and `src/scene/world.js`.
- Add `vite.config.js` with `build.rollupOptions.input` listing all three pages (none exists today).
- No-WebGL fallback for the new page: show the text panel with a static SVG kite and a link to the classic version.

### Reuse, don't rewrite
- `src/data.js` holds the kite specs, Beaufort table, crash causes and sources.
- `src/scene/kiteModels.js` has `buildKite(id, size)`. Add a material or pattern option there instead of duplicating geometry. Drop `KITE_VIS_SCALE`, which exists only for world scale, on the new page.
- `src/sim/physics.js` can drive the poses for the climb, winds, steer and crash chapters if that is simpler than hand-made keyframes.
- GSAP is installed, so use it for the chapter transitions and the camera tweens.
- Leave `src/scene/world.js` and `src/story.js` to the classic page and the simulator.
- New files should be few, for example `src/home.js`, `src/home.css` and `src/home/chapters.js` (the per-chapter config: copy, pose, camera and extras).

### Responsive
- Below 860px wide, the stage sits on top (about 50–55dvh), the rail goes under it, and a compact panel sits below. The numeral shrinks and moves next to the title, and the dot labels are hidden. There is still no scroll.
- At short heights (under about 620px, or landscape phones), hide the secondary copy and the swatch labels before anything overflows. Use `clamp()` and `dvh` units throughout.

### Accessibility
- An `aria-live="polite"` region announces "Chapter N of 13: <title>".
- Rail dots use `aria-current="step"`.
- Swatch pickers are `role="radiogroup"` with `aria-checked`.
- Focus is `:focus-visible` with a coral outline.
- All controls work by keyboard.
- The canvas is `aria-hidden`.
- Text contrast meets WCAG AA on `--paper`.
- No `console.*` calls in client code.

## Verification (must do before calling it done)
1. Run `pnpm build` and `pnpm test` (the existing `node --test` suite), and make sure both pass.
2. Run `pnpm dev` and open each chapter in a real browser at 1440×900, 1280×720, 390×844 and 844×390. For every chapter at every size, assert `document.documentElement.scrollHeight <= innerHeight` and `scrollWidth <= innerWidth`, and take a screenshot.
3. Check by hand that:
   - keyboard, swipe and wheel navigation work
   - every Details layer opens and closes, causes no overflow at all four sizes, and hands focus back correctly
   - the hash deep links work
   - the kite and pattern choice survives a reload
   - `classic.html` behaves exactly as the old homepage did
   - `simulator.html` runs
   - reduced motion is respected
4. Report anything that could not be verified.
