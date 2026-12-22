// The Details layer: facts for the current chapter, split into pages so nothing inside it ever scrolls.
import { byId } from '~/lib/dom';
import { clamp } from '~/lib/math';

import type { Stage } from './stage';
import { chapter, state } from './state';

const MIN_FONT_PX = 11;

interface Page {
  nodes: HTMLElement[];
  /** Set when a unit is too tall at the normal size. */
  fontSize: string;
}

/** A unit is HTML for one paragraph or figure; a leading '#' makes it a heading. */
function unitNode(unit: string) {
  const heading = unit.startsWith('#');
  const block = unit.startsWith('<figure') ? 'div' : 'p';
  const node = document.createElement(heading ? 'h3' : block);
  node.innerHTML = heading ? unit.slice(1) : unit;
  return node;
}

export function createSheet(stage: Stage | null) {
  const sheet = byId('sheet');
  const body = byId('sheetBody');
  const pageEl = byId('sheetPage');
  const toggle = byId<HTMLButtonElement>('detailsBtn');
  let open = false;
  let pages: Page[] = [];
  let current = 0;

  function showPage(i: number) {
    current = clamp(i, 0, pages.length - 1);
    const { nodes, fontSize } = pages[current];
    pageEl.replaceChildren(...nodes);
    pageEl.style.fontSize = fontSize;
    byId('pgNum').textContent = `${current + 1} / ${pages.length}`;
    byId<HTMLButtonElement>('pgPrev').disabled = current === 0;
    byId<HTMLButtonElement>('pgNext').disabled = current === pages.length - 1;
    byId('pager').hidden = pages.length < 2;
  }

  /** Fill pages one unit at a time, starting a new page whenever the last unit doesn't fit. */
  function split(units: string[], room: number) {
    let page: Page = { nodes: [], fontSize: '' };
    const result = [page];
    pageEl.replaceChildren();
    for (const node of units.map(unitNode)) {
      const { nodes } = page;
      pageEl.append(node);
      nodes.push(node);
      if (pageEl.offsetHeight <= room || nodes.length === 1) {
        continue;
      }
      const carry = nodes.splice(-1);
      // Keep a heading with what follows it.
      if (nodes.length > 1 && nodes.at(-1)?.tagName === 'H3') {
        carry.unshift(...nodes.splice(-1));
      }
      page = { nodes: carry, fontSize: '' };
      result.push(page);
      pageEl.replaceChildren(...carry);
    }
    return result;
  }

  /** A unit too tall for the layer on its own (a long caption on a small phone) is set smaller rather than clipped. */
  function shrinkToFit(page: Page, room: number) {
    pageEl.replaceChildren(...page.nodes);
    pageEl.style.fontSize = '';
    let px = Number.parseFloat(getComputedStyle(pageEl).fontSize);
    while (pageEl.offsetHeight > room && px > MIN_FONT_PX) {
      px -= 0.5;
      page.fontSize = `${px}px`;
      pageEl.style.fontSize = page.fontSize;
    }
  }

  function layOut() {
    const { details = [] } = chapter();
    sheet.classList.remove('fit');
    const room = body.clientHeight - Number.parseFloat(getComputedStyle(body).paddingTop);
    pages = split(typeof details === 'function' ? details(state) : details, room);
    for (const page of pages) {
      shrinkToFit(page, room);
    }
    sheet.classList.toggle('fit', pages.length === 1);
    showPage(current);
  }

  function show() {
    const { id, rail, details } = chapter();
    if (open || !details) {
      return;
    }
    open = true;
    current = 0;
    byId('sheetTitle').textContent = `Details · ${rail}`;
    byId<HTMLAnchorElement>('sheetClassic').href = `/classic.html#${id === 'hero' ? 'top' : id}`;
    sheet.inert = false;
    sheet.classList.add('open');
    toggle.setAttribute('aria-expanded', 'true');
    layOut();
    sheet.focus();
    stage?.makeRoomFor(sheet);
  }

  function close() {
    if (!open) {
      return;
    }
    open = false;
    if (sheet.contains(document.activeElement)) {
      toggle.focus();
    }
    sheet.inert = true;
    sheet.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
    stage?.makeRoomFor(null);
  }

  const turnPage = (step: number) => showPage(current + step);

  toggle.addEventListener('click', () => (open ? close() : show()));
  byId('sheetClose').addEventListener('click', () => {
    toggle.focus();
    close();
  });
  byId('pgPrev').addEventListener('click', () => turnPage(-1));
  byId('pgNext').addEventListener('click', () => turnPage(1));
  document.addEventListener('pointerdown', (e) => {
    const target = e.target as Node;
    if (open && !sheet.contains(target) && !toggle.contains(target)) {
      close();
    }
  });
  addEventListener('resize', () => {
    if (open) {
      layOut();
    }
  });

  return { close, turnPage, isOpen: () => open };
}

export type Sheet = ReturnType<typeof createSheet>;
