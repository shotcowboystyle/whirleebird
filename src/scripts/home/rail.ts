import { byId, closest } from '~/lib/dom';

import { LAST } from './state';

/** The row of chapter dots under the stage. */
export function createRail(onPick: (index: number) => void) {
  const rail = byId('rail');
  const dots = rail.querySelectorAll('.dot');

  rail.addEventListener('click', (e) => {
    const dot = closest(e, '.dot');
    if (dot) {
      onPick(Number(dot.dataset.i));
    }
  });

  return {
    mark(index: number) {
      for (const [n, dot] of dots.entries()) {
        dot.classList.toggle('done', n < index);
        if (n === index) {
          dot.setAttribute('aria-current', 'step');
        } else {
          dot.removeAttribute('aria-current');
        }
      }
      byId('railFill').style.width = `${(index / LAST) * (100 - 100 / dots.length)}%`;
    },
  };
}
