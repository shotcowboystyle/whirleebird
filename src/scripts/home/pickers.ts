// Everything the reader can pick that isn't in the text panel: kite, sail, kite part and where to stand.
import type { AnatomyPart } from '~/data/anatomy';
import type { KiteId } from '~/data/kites';
import type { SpotId } from '~/data/world';
import { byId, context2d, query } from '~/lib/dom';

import type { Panel } from './panel';
import { bindRadioGroup, setChecked } from './radioGroup';
import { SAILS, sailCanvas } from './sails';
import type { SailId } from './sails';
import type { Stage } from './stage';
import { chapter, kiteOnStage, state } from './state';
import { saveChoice } from './storage';

export function createPickers(stage: Stage | null, panel: Panel) {
  const kites = byId('kitePick');
  const sails = byId('sailPick');
  const parts = byId('parts');
  const spots = byId('spots');

  for (const tile of sails.querySelectorAll<HTMLElement>('.tile')) {
    const canvas = query<HTMLCanvasElement>(tile, 'canvas');
    context2d(canvas).drawImage(sailCanvas(tile.dataset.value as SailId), 0, 0, canvas.width, canvas.height);
  }

  /** Match the pickers to the current chapter, which may allow only one kite. */
  function sync() {
    const forced = chapter().forceKite;
    setChecked(kites, kiteOnStage());
    setChecked(sails, state.sail);
    for (const b of kites.querySelectorAll('button')) {
      b.disabled = !!forced && b.dataset.value !== forced;
    }
    byId('kiteName').textContent = kiteOnStage(); // the id doubles as the short name; tiles carry the full one
    byId('sailName').textContent = SAILS[state.sail].name;
  }

  bindRadioGroup<KiteId>(kites, (id) => {
    if (chapter().forceKite) {
      return;
    }
    state.kite = id;
    saveChoice('kite', id);
    stage?.setKite(id, state.sail);
    sync();
    panel.updateLines({ speak: true });
  });
  bindRadioGroup<SailId>(sails, (id) => {
    state.sail = id;
    saveChoice('sail', id);
    stage?.setKite(kiteOnStage(), id);
    sync();
  });
  bindRadioGroup<AnatomyPart>(parts, (part) => {
    state.part = state.part === part ? null : part;
    setChecked(parts, state.part);
    panel.updateLines({ speak: true });
  });
  bindRadioGroup<SpotId>(spots, (id) => {
    state.spot = id;
    setChecked(spots, id);
    panel.updateLines({ speak: true });
  });
  setChecked(spots, state.spot);

  return { sync };
}

export type Pickers = ReturnType<typeof createPickers>;
