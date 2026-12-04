/*
  how i'd build this: the "+N since yesterday" moment. the number counts
  up from yesterday's total to today's, then a small "+N" pops out next
  to it and stays. it waits for the same scroll point as the bounce, so
  it plays when you can see it.

  from scratch: requestAnimationFrame, an eased 0-to-1 progress, and
  `from + (to - from) * progress` written into the text every frame. gsap
  tweens a plain number for us and onUpdate writes it out.
*/
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// `show` is called with each in-between number, so the row can redraw (unit and all)
export function tickUp(trigger: HTMLElement, show: (n: number) => void, pop: HTMLElement, from: number, to: number, delay = 0) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) {
    gsap.set(pop, { autoAlpha: 1 });
    return;
  }

  const live = { n: from };
  const draw = () => show(Math.round(live.n));
  draw();
  gsap.set(pop, { autoAlpha: 0, scale: 0.4, y: 8 });

  const tl = gsap
    .timeline({ paused: true, delay })
    // counting faster for bigger jumps, but never longer than a second and a half
    .to(live, { n: to, duration: Math.min(1.5, 0.5 + (to - from) * 0.05), ease: 'power2.out', onUpdate: draw })
    .to(pop, { autoAlpha: 1, scale: 1, y: 0, duration: 0.5, ease: 'back.out(3)' }, '-=0.15');

  const scroll = ScrollTrigger.create({ trigger, start: 'top 92%', once: true, onEnter: () => tl.play() });
  return () => {
    scroll.kill();
    tl.kill();
  };
}
