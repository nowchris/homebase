/*
  how i'd build this: every big stat shares one font size, picked so the
  widest one, at its widest possible stretch, still fits on one line. that
  keeps rows from wrapping on any screen, and keeps sizes comparable.

  from scratch: measure each word at max stretch, find the widest, then
  scale the font size so it fills ~88% of the list. that's all this does;
  a ResizeObserver reruns it when the window changes size.
*/
export function fitValues(list: HTMLElement, values: HTMLElement[], fill = 0.88) {
  const box = list.getBoundingClientRect().width;
  if (!box || !values.length) return;

  // measure at a known size with every word pushed to its widest
  const saved = values.map((v) => [v.style.fontVariationSettings, v.style.transform]);
  list.style.setProperty('--fit', '100px');
  let widest = 0;
  for (const v of values) {
    v.style.fontVariationSettings = '"wdth" 150, "wght" 900';
    v.style.transform = 'none';
    widest = Math.max(widest, v.getBoundingClientRect().width);
  }
  values.forEach((v, i) => {
    v.style.fontVariationSettings = saved[i][0];
    v.style.transform = saved[i][1];
  });

  if (widest) {
    const size = Math.max(36, Math.min(220, ((box * fill) / widest) * 100));
    list.style.setProperty('--fit', `${size}px`);
  }
}
