// "fun fact: family trees show it used to be snowden": a proofreader's
// caret after "snow", and "den?" handwritten in. on phones the nav shares
// the row, so there's no room to push it in after the name: "den?" goes
// just above the end of "snow" instead, like a correction in the margin.
import { onPhone, type FxKit } from '.';
import { gsap } from 'gsap';

export function snowden({ el, box, tl }: FxKit) {
  const sn = box('snow');
  const end = sn.x + sn.w;
  const narrow = onPhone();
  const stroke = el.caret.firstElementChild as SVGPathElement;
  const length = stroke.getTotalLength?.() ?? 20;
  gsap.set(stroke, { strokeDasharray: length, strokeDashoffset: length });

  if (!narrow) tl.to(el.endgap, { width: 50, duration: 0.4, ease: 'power2.out' }, 0);
  tl
    .set(el.caret, { x: end - 3, y: sn.y + sn.h - 7, opacity: 1 }, 0.3)
    .to(stroke, { strokeDashoffset: 0, duration: 0.3, ease: 'power1.inOut' }, 0.3)
    // clip-path from the right edge reads like it's being written left to right
    .fromTo(
      el.den,
      { x: narrow ? end - 22 : end + 1, y: narrow ? sn.y - 24 : sn.y - 12, rotation: -6, opacity: 1, clipPath: 'inset(0 100% 0 0)' },
      { clipPath: 'inset(0 0% 0 0)', duration: 0.75, ease: 'power1.inOut', onComplete: () => gsap.set(el.den, { clipPath: 'none' }) },
      0.6
    )
    .fromTo(el.den, { scale: 0.9 }, { scale: 1, duration: 0.45, ease: 'back.out(3)' }, 1.25);
}
