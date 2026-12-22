# Whirleebird design rules

Updated: 2026-12-19

Source tags: **(user)** = stated in `docs/redesign-prompt.md` or confirmed in conversation. **(agent)** = inferred while building; change freely.

## Direction

A quiet printed field guide: one flat paper page, one kite, one idea per screen. Reference is the paper-and-indigo origami stepper named in `docs/redesign-prompt.md`. (user)

## Brand assets (do not change)

- Name "Whirleebird" and the kite mark used as favicon and in the masthead. (user)
- Facts, source citations, chapter ids and their order, from `src/data/` and `src/scripts/home/chapters/index.ts`. (user)
- `classic.html` and the simulator behaviour: moved, never restyled. (user)

## Semantic roles

Variables live in `src/styles/theme.css` (the `paper` theme). Values are there; this lists where each may be used.

- `--paper`: page background and the fill behind any control that sits on the stage. (user)
- `--paper-2`: the Details layer only. No other surface gets a second tone. (agent)
- `--indigo`: headings, icons, strokes, kite spars and lines, the filled Next button. (user)
- `--indigo-soft`: uppercase labels and secondary notes. Never body copy. (user)
- `--text`: body copy in the panel. (agent)
- `--coral`: the only accent. Selected state, current rail dot, focus ring, kite sail. Never a background for text blocks. (user)
- `--hair`: every rule and resting border, 1px. (user)
- Type: `--serif` for title, chapter name, body. `--sans` only for uppercase labels, chips, kbd. No web fonts. (user)
- Labels: `.label` is 10px, weight 500, wide tracking, uppercase. Kept at 10px because the reference specifies it. (user) Exception: the masthead links are 11px so they stay readable on phones. (user)
- Numeral: outlined, transparent fill, sized by `--num`. Hero is `00`, chapters `01` to `12`. (agent)
- Shape: circles for buttons and dots, full-radius pills for chips and selects, square tiles for pickers, square corners on the Details layer. No drop shadows except the kite's ground shadow. (agent)
- Motion: `--ease` for every CSS transition, 0.3s for hover, 0.4 to 0.6s for layer and rail. Kite and camera move through GSAP in `src/scripts/home/stage/`. (agent)

## Layout rules

- `html, body` are `100dvh` with `overflow: hidden`. Nothing scrolls, including inside panels and the Details layer. (user)
- Long copy is paged, never scrolled and never shrunk below the layer's set size, except one oversize block. (user)
- The stage row is `minmax(0, 1fr)`; the panel takes its natural height. New panel content must fit at 1440×900, 1280×720, 390×844 and 844×390. (user)
- On roomy windows the copy block has a fixed minimum height so the numeral and prev/next buttons do not move between chapters. (agent)
- Under 860px wide or 620px tall, secondary copy, picker labels, the head note and the footer are hidden. (agent)
- On phones the stage keeps at least half the screen height. (agent)
- The kite stays partly visible while the Details layer is open. (user)

## Stage rules

- The kite is the only 3D subject. No landscape, sky, fog, environment map or post-processing. (user)
- Flat shading, canvas-drawn sail patterns, indigo spars. No photo textures. (user)
- Context is drawn as thin indigo line work: floor hairline, soft shadow, wind streaks, the spot schematic. (agent)
- The coral glow (`.sun`) trails the kite; it never sits on empty stage. (user)
- Anatomy labels sit level with their anchor points so leader lines never cross. (user)
- Flying lines fade out before the stage edge; the tail only rests on the floor in chapters that draw one. (user)
- The orbit hint sits at the stage's bottom-right on every size. (user)
- Each chapter has at most one small control. (user)

## Components

Plain HTML and CSS, no component library. Reuse these before drawing anything new.

- `.ctl`: 48px round icon button. `.ctl.primary` is the single filled button on screen (Next). `.ctl.small` for the pager.
- `.pill`: labelled toggle (Auto-play, Details).
- `.chip`: text choice inside a chapter control. Selected = coral outline.
- `.field`: label plus `select` or range slider.
- `.tile`: square picker swatch. Selected = coral ring and underline.
- `.dot`: rail step. Done = indigo fill, current = coral.
- `.sheet`: the Details layer with header, paged body, footer and pager.
- `.part`, `.spot`: on-stage radio items for anatomy labels and field markers.
- `<cite class="src">`: source tag after a sourced sentence. Keep it on every sourced fact. Built by `cite()` in `src/scripts/home/chapters/copy.ts`: AKA shows as "Kitefliers Assn." and AKA web as "kite.org" ("AKA" reads as "also known as"); the full source name is in `title`.

## Reference pages

- `src/pages/index.astro` with `src/components/home/`, `src/scripts/home/` and `src/styles/base-home.css`: built fully to these rules. Values and components follow this code.

## User decisions

- 2026-12-19: one chapter per screen with no scrolling, replacing the long scroll. (user)
- 2026-12-19: kite alone on the stage; the meadow scene lives only in `classic.html` and `simulator.html`. (user)
- 2026-12-19: kite type and sail pattern are persistent choices; the steer chapter forces the sport kite and says so. (user)
- 2026-12-19: direction confirmed after the build shipped to whirleebird.com. (user)
- 2026-12-20: review fixes: on desktop the Details layer covers the stage row only, so the chapter rail stays visible; "/12" is indigo-soft, not coral; the header note says twelve chapters. (user)

## Do not

- Add a scroll container, or `overflow: auto`, anywhere on the new page.
- Add a second accent colour, a gradient surface, or a card with a shadow.
- Put scenery behind the kite.
- Add more than one control to a chapter.
- Use `--sans` for sentences.
- Drop a source `cite` when trimming copy.
- Animate anything under `prefers-reduced-motion`: no auto-play, no idle motion, instant transitions.

## Not migrated

- `classic.html` and `simulator.html` use the `meadow` theme and `src/styles/base-meadow.css` (old look) on purpose. Remove this section only if they are ever restyled.
