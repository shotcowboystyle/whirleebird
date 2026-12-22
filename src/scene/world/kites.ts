import type * as THREE from 'three';
import type { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

import { ANATOMY, isAnatomyPart } from '~/data/anatomy';
import { KITES } from '~/data/kites';
import type { KiteId } from '~/data/kites';

import { buildKite } from '../kiteModels';
import type { KiteModel } from '../kiteModels';
import { createLabelButton } from './overlays';

export interface LabelledKite extends KiteModel {
  labels: CSS2DObject[];
}

/** Kites are built the first time they fly, then kept. Each carries hidden anatomy labels. */
export function createKiteCache(scene: THREE.Scene) {
  const kites: Partial<Record<KiteId, LabelledKite>> = {};

  function build(id: KiteId): LabelledKite {
    const model = buildKite(id, KITES[id].size);
    const labels: CSS2DObject[] = [];
    for (const [name, anchor] of Object.entries(model.anchors)) {
      if (!isAnatomyPart(name)) {
        continue;
      }
      const label = createLabelButton(ANATOMY[name][0], 'label', { part: name });
      label.visible = false;
      anchor.add(label);
      labels.push(label);
    }
    model.group.visible = false;
    scene.add(model.group);
    return { ...model, labels };
  }

  return (id: KiteId) => (kites[id] ??= build(id));
}
