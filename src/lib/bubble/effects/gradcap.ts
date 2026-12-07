// "can you believe they mispronounced it at my graduation?": a grad cap
// drops onto the "s" and bounces.
import type { FxKit } from '.';

export function gradcap({ el, box, tl }: FxKit) {
  const s = box('s');
  tl.fromTo(
    el.cap,
    { x: s.x + s.w / 2 - 11, y: -46, rotation: -30, opacity: 1 },
    { y: s.y - 13, rotation: -14, duration: 0.95, ease: 'bounce.out' },
    0.2
  );
}
