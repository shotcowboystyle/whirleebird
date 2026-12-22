const keyOf = (name: string) => `whirleebird:${name}`;

/** A choice saved on an earlier visit, or the fallback if there is none or it is no longer valid. */
export function loadChoice<T extends string>(name: string, isValid: (v: string) => v is T, fallback: T): T {
  try {
    const value = localStorage.getItem(keyOf(name));
    return value !== null && isValid(value) ? value : fallback;
  } catch {
    // Safe to continue: storage is blocked (private mode), so the defaults are used.
    return fallback;
  }
}

export function saveChoice(name: string, value: string) {
  try {
    localStorage.setItem(keyOf(name), value);
  } catch {
    // Safe to continue: the choice just won't survive a reload.
  }
}
