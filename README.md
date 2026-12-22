# Whirleebird

An interactive 3D guide to flying kites. Three static pages:

| Page              | What it is                                           |
| ----------------- | ---------------------------------------------------- |
| `/`               | One chapter per screen, with the kite alone on stage |
| `/classic.html`   | The scrolling guide over a 3D meadow                 |
| `/simulator.html` | The free-play flight simulator                       |

Built with [Astro](https://astro.build), strict TypeScript, Tailwind 4 tokens, three.js and GSAP.

## Commands

Needs the Node version in `.node-version` and pnpm. The YAML and workflow linters also need [uv](https://docs.astral.sh/uv/).

| Command          | What it does                                        |
| ---------------- | --------------------------------------------------- |
| `pnpm dev`       | Start the dev server                                |
| `pnpm build`     | Build the site into `dist/`                         |
| `pnpm test:unit` | Flight physics tests (Vitest)                       |
| `pnpm test:e2e`  | Build, then test the pages in Chromium (Playwright) |
| `pnpm lint:all`  | Every linter and the type check                     |
| `pnpm fix`       | Format and autofix                                  |
| `pnpm changeset` | Describe a change for the changelog                 |

Git hooks are optional: `pnpm exec lefthook install`.

## Where things are

```text
src/
  pages/        One file per page: which components it has, and its script
  layouts/      The shared <head>
  components/   Markup, with each component's CSS next to it
  styles/       theme.css (tokens for both themes), base styles per theme
  data/         Kites, wind, crashes, sources: every fact on the site
  lib/          Small helpers: units, maths, DOM
  sim/          Flight physics. No DOM or three.js, so it is unit tested
  scene/        Kite models, and the meadow behind the classic guide and simulator
  scripts/      What runs in the browser, one folder per page
tests/          Playwright tests
.config/        Tool configuration
```

- **Change a fact or add a kite:** `src/data/`.
- **Change a homepage chapter:** `src/scripts/home/chapters/index.ts`.
- **Change a classic chapter:** its text is in `src/components/classic/chapters/`, its flight in `src/scripts/classic/`.
- **Change colours or fonts:** `src/styles/theme.css`. The homepage uses the `paper` theme, the other pages `meadow`.
