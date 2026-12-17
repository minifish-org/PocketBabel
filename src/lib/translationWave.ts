import {
  defaultStyle,
  duration,
  hexToRgb,
  lightStyle,
  makeParticles,
  newFront,
  particleAt,
  rimLumps,
  waveFront,
  type RGB,
} from '../vendor/liquid-glass/glass-wave-model';
import { WaveRenderer } from '../vendor/liquid-glass/glass-wave-renderer';

// Liquid Glass's Action Button demo, using the center sweep over the live page.
// Without a screen texture the renderer draws just the wave, rim and particles.
const [deep, vivid, light, pale] = ['#0b3fb8', '#0a6cff', '#5aa9ff', '#d6e9ff'].map(hexToRgb);
const mix = (a: RGB, b: RGB): RGB => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
const palette = {
  colors: [vivid, light, deep, pale, vivid, mix(light, pale), mix(vivid, deep)],
  ahead: pale,
  behind: deep,
};

// Keep the shader programs between translations, but release the full-size buffer on idle.
let surface: { canvas: HTMLCanvasElement; renderer: WaveRenderer } | null | undefined;
function getSurface() {
  if (surface?.renderer.lost) surface = undefined;
  if (surface !== undefined) return surface;
  const canvas = document.createElement('canvas');
  surface = null;
  try {
    const renderer = new WaveRenderer(canvas, { alpha: true });
    if (renderer.ok) surface = { canvas, renderer };
  } catch (error) {
    console.warn('Could not initialize the glass wave. Using the CSS ring.', error);
  }
  return surface;
}

function overlay(element: HTMLElement, cleanup: () => void) {
  element.className = 'translation-wave';
  element.setAttribute('aria-hidden', 'true');
  element.setAttribute('data-glass-skip', '');
  document.body.appendChild(element);

  // Let the next interaction through immediately, even if the wave is still fading.
  const events = new AbortController();
  function stop() {
    if (events.signal.aborted) return;
    events.abort();
    element.remove();
    cleanup();
  }
  const options = { signal: events.signal, capture: true, passive: true };
  for (const event of ['pointerdown', 'wheel', 'keydown', 'resize', 'visibilitychange']) {
    window.addEventListener(event, stop, options);
  }
  window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener('change', stop, options);
  return stop;
}

// Browsers without WebGL2 still get a ring opening at the action.
function cssRing(box: DOMRect) {
  if (!Element.prototype.animate) return;
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;
  const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const layer = document.createElement('div');
  const ring = document.createElement('div');
  Object.assign(ring.style, {
    left: `${x - radius}px`,
    top: `${y - radius}px`,
    width: `${2 * radius}px`,
    height: `${2 * radius}px`,
  });
  layer.appendChild(ring);
  const wave = ring.animate(
    [
      { transform: 'scale(0.03)', opacity: 0 },
      { opacity: 1, offset: 0.26 },
      { transform: 'scale(1.46)', opacity: 0 },
    ],
    { duration: 1150, easing: 'cubic-bezier(.2,.55,.28,1)' },
  );
  const edge = layer.animate(
    [
      { boxShadow: 'none' },
      { boxShadow: 'inset 0 0 40px 3px #0a6cff70', offset: 0.35 },
      { boxShadow: 'none' },
    ],
    { duration: 1650 },
  );
  const stop = overlay(layer, () => {
    wave.cancel();
    edge.cancel();
  });
  edge.onfinish = stop;
  return stop;
}

export function playTranslationWave(button: HTMLButtonElement) {
  if (document.hidden || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const box = button.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const layer = getSurface();
  if (!layer) return cssRing(box);
  const { canvas, renderer } = layer;

  // Scale the kit's point-based geometry to the viewport, as in glass-sweep.ts.
  const scale = Math.min(2.2, Math.max(0.6, Math.sqrt((innerWidth * innerHeight) / (393 * 852))));
  const w = innerWidth / scale;
  const h = innerHeight / scale;
  const source = {
    x: box.left / scale,
    y: box.top / scale,
    w: box.width / scale,
    h: box.height / scale,
  };
  const base = defaultStyle('center');
  base.palette = palette;
  base.cornerRadius = 0;
  base.hairlineWidth /= Math.sqrt(scale);
  base.particleSize /= Math.sqrt(scale);
  const onLight = !button.closest('.dark');
  const style = onLight ? lightStyle(base) : base;
  const seconds = duration(style);
  const particles = makeParticles(style);
  const dots = { data: new Float32Array(particles.length * 3), count: 0 };
  const spot = { x: 0, y: 0, a: 0 };
  const front = newFront();
  const ratio = Math.min(
    devicePixelRatio || 1,
    2,
    Math.sqrt(2_500_000 / (innerWidth * innerHeight)),
  );
  canvas.width = Math.round(innerWidth * ratio);
  canvas.height = Math.round(innerHeight * ratio);
  renderer.setSize(w, h);
  let frame = 0;
  const start = performance.now();
  const stop = overlay(canvas, () => {
    cancelAnimationFrame(frame);
    canvas.width = canvas.height = 1;
  });
  function draw(now: number) {
    const elapsed = Math.max(0, (now - start) / 1000);
    if (elapsed >= seconds || renderer.lost) return stop();
    waveFront(elapsed / seconds, source, w, h, style, null, front);
    dots.count = 0;
    for (const particle of particles) {
      particleAt(particle, front, source, style, spot);
      if (spot.a <= 0.002) continue;
      const i = dots.count++ * 3;
      dots.data[i] = spot.x;
      dots.data[i + 1] = spot.y;
      dots.data[i + 2] = Math.floor(particle.size * 10) + Math.min(spot.a, 0.999);
    }
    renderer.render(front, style, rimLumps(elapsed, w, h, 0, style.rimPulse), dots, {
      round: true,
      light: onLight,
    });
    frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  return stop;
}
