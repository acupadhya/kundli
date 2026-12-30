// The opening: the logo turns like clockwork into place. It plays once each time the app is started, not on a reload.
import { run } from './orrery.js';

const RUN = 2600, HOLD = 450, FADE = 380; // milliseconds

function play(intro) {
  const canvas = intro.querySelector('canvas');
  canvas.width = canvas.height = Math.round(canvas.clientWidth * Math.min(2, devicePixelRatio || 1));
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches; // the finished logo, for a moment
  const length = still ? 0 : RUN;
  let over = false;
  const finish = () => {
    if (over) return;
    over = true;
    intro.classList.add('over');
    setTimeout(() => { intro.remove(); dispatchEvent(new Event('opened')); }, FADE);
  };
  const begun = () => {
    intro.classList.add('begun');
    setTimeout(() => intro.classList.add('named'), length * .62);
    setTimeout(finish, still ? 900 : length + HOLD);
  };
  if (canvas.transferControlToOffscreen && window.Worker) {
    // On a thread of its own, because the app is loading on this one and would make it stutter.
    const worker = new Worker(new URL('./orrery-worker.js', import.meta.url), { type: 'module' });
    const drawing = canvas.transferControlToOffscreen();
    worker.onmessage = begun;
    worker.onerror = finish;
    addEventListener('opened', () => worker.terminate(), { once: true });
    worker.postMessage({ canvas: drawing, length }, [drawing]);
  } else run(canvas, length, begun);
  setTimeout(finish, RUN + HOLD + 2000); // if the page is hidden, no pictures come
  intro.addEventListener('click', finish);
  addEventListener('keydown', finish, { once: true });
  for (const kind of ['touchstart', 'wheel']) intro.addEventListener(kind, (e) => e.stopPropagation(), { passive: true }); // no swiping of what is behind
}

const intro = document.querySelector('#intro');
if (intro) { if (document.documentElement.dataset.opened) intro.remove(); else play(intro); }
