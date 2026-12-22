// The text panel: numeral, heading, the two lines and the chapter's one control.
import { gsap } from 'gsap';

import { byId, closest, query } from '~/lib/dom';

import type { ButtonsControl, ChoiceControl, RangeControl } from './chapters/types';
import { announce } from './live';
import { bindRadioGroup, radioHtml, setChecked } from './radioGroup';
import type { Stage } from './stage';
import { LAST, chapter, chapterIndex, state } from './state';

/** Up to this many choices are shown as chips; more become a select. */
const MAX_CHIPS = 4;

const plainText = (html: string) => {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.textContent;
};

const selectHtml = ({ key, label, options }: ChoiceControl) => {
  const items = options.map(
    ([v, name]) => `<option value="${v}"${v === state[key] ? ' selected' : ''}>${name}</option>`
  );
  return `<label class="field"><span class="label">${label}</span><select>${items.join('')}</select></label>`;
};

const rangeHtml = ({ key, label, min, max, unit }: RangeControl) =>
  `<label class="field"><span class="label">${label} <output>${state[key]} ${unit}</output></span><input type="range" min="${min}" max="${max}" step="1" value="${state[key]}" /></label>`;

const buttonsHtml = ({ buttons, link }: ButtonsControl) => {
  const items = buttons.map(({ name }, i) => `<button type="button" class="chip" data-act="${i}">${name}</button>`);
  return items.join('') + (link ? `<a class="chip" href="${link.href}">${link.name}</a>` : '');
};

export function createPanel(stage: Stage | null) {
  const slot = byId('slot');
  const swapped = [...document.querySelectorAll('.swap')];

  function updateLines({ speak = false } = {}) {
    const [first, second = ''] = chapter().lines(state);
    byId('line1').innerHTML = first;
    byId('line2').innerHTML = second;
    if (speak) {
      announce(plainText(first));
    }
  }

  function pick({ key, replay }: ChoiceControl, value: string) {
    Object.assign(state, { [key]: value });
    if (replay) {
      stage?.replay();
    }
    updateLines({ speak: true });
  }

  // ---------- the control ----------
  function renderRange(control: RangeControl) {
    slot.innerHTML = rangeHtml(control);
    const input = query<HTMLInputElement>(slot, 'input');
    input.addEventListener('input', () => {
      state[control.key] = Number(input.value);
      query(slot, 'output').textContent = `${input.value} ${control.unit}`;
      updateLines();
    });
    input.addEventListener('change', () => updateLines({ speak: true }));
  }

  function renderChoice(control: ChoiceControl) {
    if (control.options.length > MAX_CHIPS) {
      slot.innerHTML = selectHtml(control);
      const select = query<HTMLSelectElement>(slot, 'select');
      select.addEventListener('change', () => pick(control, select.value));
      return;
    }
    slot.setAttribute('role', 'radiogroup');
    slot.setAttribute('aria-label', control.label);
    slot.innerHTML = control.options.map(([v, name]) => radioHtml('chip', v, name)).join('');
    setChecked(slot, state[control.key]);
  }

  function renderSlot() {
    const { control } = chapter();
    slot.innerHTML = '';
    slot.removeAttribute('role');
    slot.removeAttribute('aria-label');
    if (control?.type === 'range') {
      renderRange(control);
    } else if (control?.type === 'choice') {
      renderChoice(control);
    } else if (control?.type === 'buttons') {
      slot.innerHTML = buttonsHtml(control);
    }
  }

  bindRadioGroup(slot, (value) => {
    const { control } = chapter();
    if (control?.type !== 'choice') {
      return;
    }
    setChecked(slot, value);
    pick(control, value);
  });
  slot.addEventListener('click', (e) => {
    const { control } = chapter();
    const button = closest(e, '[data-act]');
    if (!button || control?.type !== 'buttons') {
      return;
    }
    const { act } = control.buttons[Number(button.dataset.act)];
    if (act === 'replay') {
      stage?.replay();
    } else {
      act(state);
    }
  });

  // ---------- changing chapter ----------
  function fill() {
    const { label, note, title, details } = chapter();
    const n = chapterIndex();
    byId('numeral').innerHTML = `${String(n).padStart(2, '0')}<sup>/${LAST}</sup>`;
    byId('stepOf').textContent = (label ?? `Chapter ${n} of ${LAST}`) + (note ? ` · ${note}` : '');
    byId('stepName').textContent = title;
    byId('detailsBtn').hidden = !details;
    byId('escKey').hidden = !details;
    renderSlot();
    updateLines();
  }

  return {
    updateLines,
    /** Swap in the current chapter's text. */
    show(instant: boolean) {
      gsap.killTweensOf(swapped);
      if (instant) {
        fill();
        gsap.set(swapped, { opacity: 1, y: 0 });
        return;
      }
      gsap.to(swapped, {
        opacity: 0,
        y: 8,
        duration: 0.2,
        ease: 'power1.in',
        onComplete() {
          fill();
          gsap.fromTo(
            swapped,
            { opacity: 0, y: 14 },
            { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.04 }
          );
        },
      });
    },
  };
}

export type Panel = ReturnType<typeof createPanel>;
