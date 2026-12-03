/*
  how i'd build this: when a big stat scrolls into view, it stretches past
  its final width, overshoots once, and settles. no pull-back on scroll up.

  from scratch you'd use an IntersectionObserver to notice the element
  entering the viewport, then step the font-stretch value every frame with
  requestAnimationFrame and an easing curve you write yourself. gsap does
  the stepping and easing (a timeline), and ScrollTrigger is the observer.

  your job:
    1. register ScrollTrigger once
    2. build a timeline: from 50% stretch, to (target + overshoot), then to target
    3. trigger it once when the element is ~80% down the viewport
    4. skip straight to the end state if the visitor prefers reduced motion
  the canvas prototype used +18 stretch of overshoot; start there and tune it.
*/
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export function bounceIn(el: HTMLElement, targetStretch: number) {
  // your code here
}
