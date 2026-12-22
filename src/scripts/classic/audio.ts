/** Ambient wind, off by default (autoplay rules); loudness follows the wind at the kite. */
export function createWindSound(button: HTMLElement) {
  const audio = new Audio(`${import.meta.env.BASE_URL}assets/wind-loop.mp3`);
  audio.loop = true;
  audio.volume = 0;
  const show = (on: boolean) => button.setAttribute('aria-pressed', String(on));

  button.addEventListener('click', async () => {
    const on = button.getAttribute('aria-pressed') !== 'true';
    show(on);
    if (!on) {
      audio.pause();
      return;
    }
    try {
      await audio.play();
    } catch {
      // Safe to continue: the browser refused playback, so the button goes back to off.
      show(false);
    }
  });

  return {
    follow(mph: number) {
      if (audio.paused) {
        return;
      }
      audio.volume = Math.min(1, 0.12 + mph / 28);
      audio.playbackRate = 0.85 + Math.min(mph, 30) / 80;
    },
  };
}
