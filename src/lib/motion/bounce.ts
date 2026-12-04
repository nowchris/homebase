/*
  how i'd build this: when a big stat scrolls into view, it stretches past
  its final width, overshoots once, and settles. it stays put after that,
  with no pull-back when you scroll up.

  from scratch you'd use an IntersectionObserver to notice the row entering
  the viewport, then step the font's width and weight every frame with
  requestAnimationFrame and an easing curve you write yourself. gsap does the
  stepping and easing (a timeline), and ScrollTrigger is the observer.

  the trick: css can't tween font-variation-settings smoothly on its own, so
  gsap tweens a plain object ({ stretch, weight }) and we write it onto the
  element on every frame (onUpdate).
*/
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export interface BounceParts {
  value: HTMLElement;   // the big stat text
  bar: HTMLElement;     // the filled part of the bar
  marker?: HTMLElement; // the round marker at the bar's end
}

export interface Shape {
  stretch: number; // font-stretch, 50 to 150
  weight: number;  // font-weight, 100 to 900
}

// how far past the target the first swing goes
const overshoot = { stretch: 18, weight: 90 };

export function paint(el: HTMLElement, shape: Shape) {
  const s = Math.min(150, Math.max(50, shape.stretch));
  el.style.fontVariationSettings = `"wdth" ${s.toFixed(1)}, "wght" ${Math.round(shape.weight)}`;
}

export function bounceIn(parts: BounceParts, target: Shape, delay = 0) {
  const { value, bar, marker } = parts;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduced) {
    paint(value, target);
    return;
  }

  // the "charged" start: narrow, light, a little squashed, bar empty
  const live: Shape = { stretch: 50, weight: 300 };
  paint(value, live);
  gsap.set(value, { scaleX: 0.94, scaleY: 1.06 });
  gsap.set(bar, { scaleX: 0.04 });
  if (marker) gsap.set(marker, { scale: 0 });

  const draw = () => paint(value, live);

  const tl = gsap.timeline({ paused: true, delay })
    // swing out past the target...
    .to(live, {
      stretch: target.stretch + overshoot.stretch,
      weight: Math.min(900, target.weight + overshoot.weight),
      duration: 0.45, ease: 'power3.out', onUpdate: draw,
    }, 0)
    // ...and settle back onto it
    .to(live, { ...target, duration: 0.55, ease: 'sine.inOut', onUpdate: draw }, 0.45)
    // a squash and stretch on the whole word sells the spring
    .fromTo(value, { scaleX: 0.86, scaleY: 1.12 }, { scaleX: 1.1, scaleY: 0.94, duration: 0.45, ease: 'power3.out' }, 0)
    .to(value, { scaleX: 1, scaleY: 1, duration: 0.55, ease: 'sine.inOut' }, 0.45)
    // the bar fills in step with the word
    .fromTo(bar, { scaleX: 0.04 }, { scaleX: 1.08, duration: 0.45, ease: 'power3.out' }, 0)
    .to(bar, { scaleX: 1, duration: 0.55, ease: 'sine.inOut' }, 0.45);

  // clearProps hands the marker's transform back to css afterwards, so its hover grow works
  if (marker) tl.fromTo(marker, { scale: 0 }, { scale: 1, duration: 0.5, ease: 'back.out(3)', clearProps: 'transform' }, 0.75);

  const trigger = ScrollTrigger.create({
    trigger: value,
    start: 'top 92%',
    once: true,
    onEnter: () => tl.play(),
  });

  return () => {
    trigger.kill();
    tl.kill();
  };
}
