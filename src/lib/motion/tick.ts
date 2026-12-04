/*
  how i'd build this: the "+N" moment, like points landing on a game
  score. the number counts up from the old total to the new one, and a
  "+N" pops out beside it, drifts up and fades away. the first one waits
  for the same scroll point as the bounce, so it plays when you can see it.

  from scratch: requestAnimationFrame, an eased 0-to-1 progress, and
  `from + (to - from) * progress` written into the text every frame, plus
  a css transform on the "+N". gsap tweens the progress and the "+N" for
  us, and onUpdate writes the number out.
*/
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// the "+N": pop in a little big, settle, then float up and fade out
function floatAway(pop: HTMLElement) {
  return gsap
    .timeline()
    .fromTo(pop, { autoAlpha: 0, y: 10, scale: 0.6 }, { autoAlpha: 1, y: 0, scale: 1.15, duration: 0.25, ease: 'back.out(3)' })
    .to(pop, { scale: 1, duration: 0.15 })
    .to(pop, { y: -40, autoAlpha: 0, duration: 0.9, ease: 'power1.in' }, '+=0.45');
}

// counting faster for bigger jumps, but never longer than a second and a half
const countTime = (gap: number) => Math.min(1.5, 0.5 + gap * 0.05);

// `show` is called with each in-between number, so the row can redraw (unit and all).
// `to` is read every frame, so a live update that lands mid-count moves the finish line.
export function tickUp(trigger: HTMLElement, show: (n: number) => void, pop: HTMLElement, from: number, to: () => number, delay = 0, done?: () => void) {
  if (reducedMotion()) {
    show(to());
    done?.();
    return;
  }

  const live = { t: 0 };
  const draw = () => show(Math.round(from + (to() - from) * live.t));
  draw();

  const tl = gsap
    .timeline({ paused: true, delay, onComplete: () => done?.() })
    .add(floatAway(pop), 0)
    .to(live, { t: 1, duration: countTime(to() - from), ease: 'power2.out', onUpdate: draw }, 0.1);

  const scroll = ScrollTrigger.create({ trigger, start: 'top 92%', once: true, onEnter: () => tl.play() });
  return () => {
    scroll.kill();
    tl.kill();
  };
}

// the live version: no scroll trigger, the row is already on screen
export function tickNow(show: (n: number) => void, pop: HTMLElement | undefined, from: number, to: number) {
  if (reducedMotion()) return show(to);
  const live = { n: from };
  if (pop) floatAway(pop);
  gsap.to(live, { n: to, duration: countTime(to - from), delay: 0.1, ease: 'power2.out', onUpdate: () => show(Math.round(live.n)) });
}
