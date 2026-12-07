// "yes, i've seen game of thrones": two swords clash in the gap between
// chris and snow. sword B is sword A mirrored, set apart so the handles
// don't touch.
import type { FxKit } from '.';

export function swords({ el, box, tl }: FxKit) {
  const c = box('chris');
  // a little narrower on phones, where the nav shares the row
  // (the swords are drawn smaller there too, see Wordmark.css)
  const gapWidth = innerWidth < 640 ? 34 : 50;
  const half = (el.swordA as SVGSVGElement).clientWidth / 2 || 16;
  const mid = c.x + c.w + gapWidth / 2;
  const sx = mid - half, sy = c.y + 7 - half, ax = sx - 6 * (half / 16), bx = sx + 6 * (half / 16);

  tl.to(el.gap, { width: gapWidth, duration: 0.35, ease: 'power2.out' }, 0)
    .fromTo(el.swordA, { x: ax - 20, y: sy + 2, rotation: -45, scaleX: 1, opacity: 0 }, { x: ax, y: sy, rotation: 0, opacity: 1, duration: 0.38, ease: 'power3.in' }, 0.25)
    .fromTo(el.swordB, { x: bx + 20, y: sy + 2, rotation: -45, scaleX: -1, opacity: 0 }, { x: bx, y: sy, rotation: 0, opacity: 1, duration: 0.38, ease: 'power3.in' }, 0.25)
    // the clash: a spark, a recoil, a wobble back
    .fromTo(el.spark, { x: mid - 9, y: sy + 2, scale: 0, opacity: 1 }, { scale: 2.4, opacity: 0, duration: 0.4, ease: 'power2.out' }, 0.63)
    .to(el.swordA, { x: ax - 3, rotation: -12, duration: 0.1, ease: 'power2.out' }, 0.63)
    .to(el.swordB, { x: bx + 3, rotation: -12, duration: 0.1, ease: 'power2.out' }, 0.63)
    .to(el.swordA, { x: ax, rotation: 0, duration: 0.45, ease: 'back.out(3)' }, 0.73)
    .to(el.swordB, { x: bx, rotation: 0, duration: 0.45, ease: 'back.out(3)' }, 0.73);
}
