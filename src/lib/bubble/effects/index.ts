/*
  how i'd build this: each phrase plays a little gsap timeline on my name
  (crossed swords between "chris" and "snow", snow falling on "snow", and
  so on). every effect gets the same toolkit: the overlay elements, where
  each piece of the name sits, and a timeline to add to. clearing is
  shared: fade every overlay out and put the name back.

  from scratch: a timeline is a list of tweens with start times. gsap's
  version lets one effect be written as a short chain instead of a pile
  of setTimeouts.
*/
import { gsap } from 'gsap';
import { swords } from './swords';
import { snowfall } from './snowfall';
import { sunrise } from './sunrise';
import { snowden } from './snowden';
import { gradcap } from './gradcap';
import { brittany } from './brittany';

// the name's own pieces, and every overlay an effect can show
export type Part = 'chris' | 'gap' | 'snow' | 's' | 'endgap';
type Overlay =
  | 'glow' | 'sun' | 'cap' | 'swordA' | 'swordB' | 'spark'
  | 'f1' | 'f2' | 'f3' | 'f4' | 'f5' | 'strike' | 'britt' | 'caret' | 'den';

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface FxKit {
  el: Record<Part | Overlay, HTMLElement | SVGElement>;
  box: (part: Part) => Box;
  gap0: number; // the normal space between "chris" and "snow"
  tl: gsap.core.Timeline;
  typing: number; // how long the line takes to type, in seconds
}

// phones put the nav beside the name, so some effects take less room there
// (the same width Wordmark.css switches at)
export const PHONE = '(max-width: 40rem)';
export const onPhone = () => matchMedia(PHONE).matches;

const EFFECTS = { swords, snowfall, sunrise, snowden, gradcap, brittany };
export type EffectName = keyof typeof EFFECTS;

const OVERLAYS: Overlay[] = ['glow', 'sun', 'cap', 'swordA', 'swordB', 'spark', 'f1', 'f2', 'f3', 'f4', 'f5', 'strike', 'britt', 'caret', 'den'];

export function playEffect(name: EffectName, kit: Omit<FxKit, 'tl'>) {
  const tl = gsap.timeline();
  EFFECTS[name]({ ...kit, tl });
  return tl;
}

export function clearEffects(el: FxKit['el'], gap0: number) {
  const overlays = OVERLAYS.map((n) => el[n]);
  gsap.killTweensOf(overlays);
  gsap.to(overlays, { opacity: 0, duration: 0.3, ease: 'power1.out' });
  gsap.to(el.cap, { y: '-=24', rotation: 25, duration: 0.35, ease: 'power2.in' });
  gsap.to(el.sun, { y: '+=18', duration: 0.4, ease: 'power2.in' });
  gsap.to(el.endgap, { width: 0, duration: 0.4, ease: 'power2.inOut', delay: 0.15 });
  gsap.to(el.gap, { width: gap0, duration: 0.4, ease: 'power2.inOut', delay: 0.15 });
  // back to the name's own color (cobalt on the snowfield, white elsewhere),
  // then let the stylesheet have it again
  const name = [el.snow, el.chris];
  const ink = getComputedStyle(el.chris.parentElement!).color;
  gsap.to(name, { color: ink, opacity: 1, duration: 0.4, onComplete: () => gsap.set(name, { clearProps: 'color,opacity' }) });
}
