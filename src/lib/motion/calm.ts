// someone who's asked their system for less motion gets the end state,
// without the animation that leads to it. everything that moves checks here
export const prefersCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// a random number in [min, max), for animations that shouldn't repeat themselves
export const rand = (min: number, max: number) => min + Math.random() * (max - min);
