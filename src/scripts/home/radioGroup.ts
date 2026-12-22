import { closest } from '~/lib/dom';

const STEP: Record<string, number | undefined> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export const radioHtml = (className: string, value: string, label: string, inner = label) =>
  `<button type="button" class="${className}" role="radio" aria-checked="false" tabindex="-1" data-value="${value}" aria-label="${label}" title="${label}">${inner}</button>`;

export function setChecked(group: HTMLElement, value: string | null) {
  const radios = [...group.querySelectorAll<HTMLElement>('[role="radio"]')];
  for (const b of radios) {
    const on = b.dataset.value === value;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
  }
  // With nothing checked, the first one still has to be reachable by keyboard.
  if (radios.length && !radios.some((b) => b.tabIndex === 0)) {
    radios[0].tabIndex = 0;
  }
}

/** Click or arrow keys pick a radio inside the group. The caller updates the checked state. */
export function bindRadioGroup<T extends string>(group: HTMLElement, onPick: (value: T) => void) {
  group.addEventListener('click', (e) => {
    const b = closest<HTMLButtonElement>(e, '[role="radio"]');
    if (b && !b.disabled) {
      onPick(b.dataset.value as T);
    }
  });
  group.addEventListener('keydown', (e) => {
    const step = STEP[e.key];
    if (!step) {
      return;
    }
    const all = [...group.querySelectorAll<HTMLElement>('[role="radio"]:not([disabled])')];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const next = all[(at + step + all.length) % all.length];
    if (!next) {
      return;
    }
    e.preventDefault();
    next.focus();
    onPick(next.dataset.value as T);
  });
}
