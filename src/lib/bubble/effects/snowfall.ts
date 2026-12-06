// "like the weather!": five flakes drift down past "snow", forever (until
// the next line clears them). each has its own start, lane and speed.
import type { FxKit } from '.';

export function snowfall({ el, box, tl }: FxKit) {
  const sn = box('snow');
  const flakes: [HTMLElement | SVGElement, number, number, number][] = [
    // element, lane (0–1 across the word), start, fall time
    [el.f1, 0.1, 0, 2.6],
    [el.f2, 0.5, 0.7, 3.1],
    [el.f3, 0.85, 1.3, 2.4],
    [el.f4, 0.3, 1.9, 3.4],
    [el.f5, 0.7, 0.35, 2.9],
  ];
  flakes.forEach(([flake, lane, start, fall], i) => {
    const x = sn.x + (sn.w + 24) * lane - 16;
    tl.set(flake, { x: x - 8, y: -38, rotation: 0, opacity: 0 }, start)
      .to(flake, {
        keyframes: { y: [-38, -10, sn.y + sn.h + 20, sn.y + sn.h + 58], opacity: [0, 1, 1, 0], x: [x - 8, x, x + 9, x + 4], easeEach: 'none' },
        duration: fall, ease: 'none', repeat: -1,
      }, start)
      .to(flake, { rotation: i % 2 ? -240 : 240, duration: fall, ease: 'none', repeat: -1 }, start);
  });
}
