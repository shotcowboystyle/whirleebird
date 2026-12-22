import * as THREE from 'three';

import { ANATOMY, isAnatomyPart } from '~/data/anatomy';
import type { AnatomyPart } from '~/data/anatomy';
import { byId } from '~/lib/dom';
import type { KiteModel } from '~/scene/kiteModels';

import { radioHtml, setChecked } from '../radioGroup';
import { state } from '../state';
import type { Size, ToScreen } from './backdrop';

interface PartLabel {
  key: AnatomyPart;
  anchor: THREE.Object3D;
  button: HTMLElement;
  line: Element;
  dot: Element;
  /** Where the leader line ends, beside the button. */
  x: number;
}

const setAttributes = (el: Element, values: Record<string, number>) => {
  for (const [name, value] of Object.entries(values)) {
    el.setAttribute(name, value.toFixed(1));
  }
};

/** Anatomy labels down the side of the stage, each with a leader line to its part of the kite. */
export function createPartLabels(toScreen: ToScreen) {
  const list = byId('parts');
  const leaders = byId<SVGElement>('leaders');
  let labels: PartLabel[] = [];

  function measure(size: Size) {
    for (const p of labels) {
      p.x = size.w - 2 - p.button.offsetWidth - 8;
    }
  }

  /** Label heights: level with each point, nudged apart just enough not to overlap, so leaders run nearly flat and never cross. */
  function spread(points: THREE.Vector3[], size: Size) {
    const gap = Math.min(26, (size.h - 24) / points.length);
    const order = points.map((_, i) => i).toSorted((m, n) => points[m].y - points[n].y);
    const y: number[] = [];
    for (const [n, i] of order.entries()) {
      y[i] = Math.max(points[i].y, n ? y[order[n - 1]] + gap : 12);
    }
    for (let n = order.length - 1; n >= 0; n--) {
      const limit = n < order.length - 1 ? y[order[n + 1]] - gap : size.h - 12;
      y[order[n]] = Math.min(y[order[n]], limit);
    }
    return y;
  }

  return {
    measure,
    build({ anchors }: KiteModel, size: Size) {
      // Top to bottom by height on the kite, so the leader lines fan out instead of crossing.
      const parts = (Object.entries(anchors) as [string, THREE.Object3D][])
        .filter((entry): entry is [AnatomyPart, THREE.Object3D] => isAnatomyPart(entry[0]))
        .toSorted(([, a], [, b]) => b.position.y - a.position.y);
      if (!parts.some(([key]) => key === state.part)) {
        state.part = null;
      }
      list.innerHTML = parts.map(([key]) => radioHtml('part', key, ANATOMY[key][0])).join('');
      leaders.innerHTML = parts.map(() => '<line/><circle r="2.5"/>').join('');
      labels = parts.map(([key, anchor], i) => ({
        key,
        anchor,
        button: list.children[i] as HTMLElement,
        line: leaders.children[2 * i],
        dot: leaders.children[2 * i + 1],
        x: 0,
      }));
      setChecked(list, state.part);
      measure(size);
    },

    show(on: boolean) {
      list.hidden = !on;
      leaders.style.display = on ? '' : 'none';
    },

    update(size: Size) {
      const points = labels.map((p) => toScreen(p.anchor.getWorldPosition(new THREE.Vector3())));
      const heights = spread(points, size);
      for (const [i, p] of labels.entries()) {
        const { x, y } = points[i];
        p.button.style.top = `${heights[i].toFixed(1)}px`;
        setAttributes(p.line, { x1: x, y1: y, x2: p.x, y2: heights[i] });
        setAttributes(p.dot, { cx: x, cy: y });
        p.line.classList.toggle('on', p.key === state.part);
        p.dot.classList.toggle('on', p.key === state.part);
      }
    },
  };
}
