import { byId } from '~/lib/dom';

/** Tell screen readers about a change. */
export function announce(message: string) {
  byId('live').textContent = message;
}
