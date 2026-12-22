// Sail patterns: drawn once, used for both the swatch and the sail texture.
import { context2d } from '~/lib/dom';

export const INK = { paper: '#f7f3ec', indigo: '#264653', coral: '#e76f51' };

export type SailId = 'coral' | 'split' | 'stripes' | 'chevron';

const SIZE = 128;

type Brush = CanvasRenderingContext2D;

function fill(g: Brush, color: string) {
  g.fillStyle = color;
  g.fillRect(0, 0, SIZE, SIZE);
}

export const SAILS: Record<SailId, { name: string; draw: (g: Brush) => void }> = {
  coral: { name: 'Coral', draw: (g) => fill(g, INK.coral) },
  split: {
    name: 'Split',
    draw(g) {
      fill(g, INK.coral);
      g.fillStyle = INK.indigo;
      g.fillRect(0, 0, SIZE / 2, SIZE);
    },
  },
  stripes: {
    name: 'Stripes',
    draw(g) {
      fill(g, INK.paper);
      g.fillStyle = INK.coral;
      for (let i = 0; i < 6; i += 2) {
        g.fillRect(0, (i * SIZE) / 6, SIZE, SIZE / 6);
      }
      g.fillStyle = INK.indigo;
      g.fillRect(0, SIZE * 0.5 - SIZE / 48, SIZE, SIZE / 24);
    },
  },
  chevron: {
    name: 'Chevron',
    draw(g) {
      fill(g, INK.paper);
      g.lineWidth = SIZE / 9;
      for (let i = -1; i < 5; i++) {
        g.strokeStyle = i % 2 ? INK.indigo : INK.coral;
        g.beginPath();
        g.moveTo(-SIZE * 0.1, (i * SIZE) / 4 + SIZE * 0.3);
        g.lineTo(SIZE / 2, (i * SIZE) / 4);
        g.lineTo(SIZE * 1.1, (i * SIZE) / 4 + SIZE * 0.3);
        g.stroke();
      }
    },
  },
};

export const isSailId = (id: string): id is SailId => id in SAILS;

const canvases: Partial<Record<SailId, HTMLCanvasElement>> = {};

function paint(id: SailId) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  SAILS[id].draw(context2d(canvas));
  return canvas;
}

export const sailCanvas = (id: SailId) => (canvases[id] ??= paint(id));
