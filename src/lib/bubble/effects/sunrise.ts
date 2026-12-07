// "weirdly enough my favorite season is not winter": a sun rises behind
// "snow", the word warms up, and the glow breathes.
import type { FxKit } from '.';

export function sunrise({ el, box, tl, typing }: FxKit) {
  const sn = box('snow');
  const cx = sn.x + sn.w / 2;
  const rise = Math.max(1.2, typing * 0.7);
  tl.fromTo(el.sun, { x: cx - 14, y: sn.y + 8, scale: 0.6, opacity: 0 }, { y: sn.y - 24, scale: 1, opacity: 1, duration: rise, ease: 'power2.out' }, 0)
    .fromTo(el.glow, { x: cx - 42, y: sn.y - 52, scale: 0.3, opacity: 0 }, { scale: 1, opacity: 1, duration: rise, ease: 'power2.out' }, 0)
    .to(el.snow, { color: '#ffe08a', duration: 1, ease: 'sine.inOut' }, 0.5)
    .to(el.glow, { scale: 1.15, opacity: 0.75, duration: 1.2, yoyo: true, repeat: -1, ease: 'sine.inOut' }, '>');
}
