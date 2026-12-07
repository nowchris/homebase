// "unfortunately not related to brittany": "chris" gets a scribbled
// strike-through and "brittany" is handwritten above it.
import type { FxKit } from '.';
import { gsap } from 'gsap';

export function brittany({ el, box, tl }: FxKit) {
  const c = box('chris');
  const w = c.w + 8;
  const h = c.h;
  const r = (n: number) => Math.round(n * 10) / 10;
  const svg = el.strike as SVGSVGElement;
  const stroke = svg.firstElementChild as SVGPathElement;
  svg.setAttribute('width', String(w));
  svg.setAttribute('height', String(h));
  // there and back, like a pen that doesn't lift
  const there = `M -1 ${r(h * 0.56)} C ${r(w * 0.3)} ${r(h * 0.38)}, ${r(w * 0.62)} ${r(h * 0.72)}, ${w + 1} ${r(h * 0.46)}`;
  const back = `M ${w - 1} ${r(h * 0.62)} C ${r(w * 0.62)} ${r(h * 0.5)}, ${r(w * 0.34)} ${r(h * 0.8)}, 1 ${r(h * 0.64)}`;
  stroke.setAttribute('d', `${there} ${back}`);
  const length = stroke.getTotalLength?.() ?? 200;
  gsap.set(stroke, { strokeDasharray: length, strokeDashoffset: length });

  tl.set(el.strike, { x: c.x - 4, y: c.y, opacity: 1 }, 0.2)
    .to(stroke, { strokeDashoffset: 0, duration: 0.55, ease: 'power1.inOut' }, 0.2)
    .to(el.chris, { color: 'rgb(245 247 255 / 0.55)', duration: 0.4 }, 0.45)
    // clip-path from the right edge reads like it's being written left to right
    .fromTo(
      el.britt,
      { x: c.x - 4, y: c.y - 21, rotation: -7, opacity: 1, clipPath: 'inset(0 100% 0 0)' },
      { clipPath: 'inset(0 0% 0 0)', duration: 0.9, ease: 'power1.inOut', onComplete: () => gsap.set(el.britt, { clipPath: 'none' }) },
      0.8
    )
    .fromTo(el.britt, { scale: 0.9 }, { scale: 1, duration: 0.5, ease: 'back.out(3)' }, 1.5);
}
