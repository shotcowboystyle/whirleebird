// Homepage: one chapter per screen. This file wires the pieces together; navigation drives them.
import { startNavigation } from './navigation';
import { createPanel } from './panel';
import { createPickers } from './pickers';
import { createSheet } from './sheet';
import { createStage } from './stage';
import type { Stage } from './stage';

function mountStage(): Stage | null {
  try {
    return createStage();
  } catch {
    // Safe to continue: no WebGL. The no-webgl class shows a static SVG kite; text and navigation still work.
    document.documentElement.classList.add('no-webgl');
    return null;
  }
}

const stage = mountStage();
const panel = createPanel(stage);
const pickers = createPickers(stage, panel);
startNavigation({ stage, panel, pickers, sheet: createSheet(stage) });
stage?.start();
