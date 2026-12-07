/*
  how i'd build this: coffee steam isn't puffs, it's a few thin ribbons
  that rise slowly and sway as a whole. so the steam here is strands: each
  strand is a trail of points let off the rim one after another, and every
  point's sideways position comes from its height and the time
  (x = a slow sine of both), so the whole thread bends into lazy s-curves
  that drift. a thread is thin and bright near the cup and gets wider and
  fainter as it climbs, until it's gone about half a screen up. a new one
  starts every couple of seconds, so there are only ever a few.

  scrolling pushes on it like moving the cup through still air: the
  threads lean back against the scroll, more the higher they are, and
  settle when you stop. gust() is a breath from the right: everything
  in the air is swept left and thins out, then new threads grow back from
  the cup.

  it only runs while it's on screen and the tab is visible.

  from scratch: an array of strands, each an array of birth times; a loop
  that turns each birth time into a point (height from age, x from a
  couple of sines) and strokes a line through them.
*/

interface Strand {
  started: number; // seconds
  emitFor: number; // how long it keeps leaving the rim
  phase: number;
  drift: number; // which way, and how much, it leans as it rises
  births: number[]; // when each of its points left the rim
}

export interface Steam {
  gust(): void;
  // 1 is a full plume, 0 lets no new threads start
  setFlow(flow: number): void;
  stop(): void;
}

const RISE = 26; // px per second: slow, like steam, not a kettle
const LIFE = 32; // seconds a point lasts (long enough to climb the canvas)
const EMIT_EVERY = 0.09; // seconds between points on a thread
const NEW_THREAD_EVERY = 2.2; // seconds between threads at full flow
const THREAD_LASTS = [4, 8]; // seconds a thread keeps rising from the rim

export function startSteam(canvas: HTMLCanvasElement, rgb: string): Steam {
  const ctx = canvas.getContext('2d')!;
  const strands: Strand[] = [];
  let flow = 1;
  let width = 0;
  let height = 0;
  let clock = 0; // seconds of steam time
  let last = 0;
  let frame = 0;
  let visible = false;
  let lastScroll = scrollY;
  let lean = 0; // from scrolling, px at the top of the canvas
  let swept = 0; // from a gust: how far left everything has been blown
  let sweepSpeed = 0;
  let hold = 0; // seconds before threads start again after a gust
  let nextThread = 0;

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const newThread = () =>
    strands.push({
      started: clock,
      emitFor: THREAD_LASTS[0] + Math.random() * (THREAD_LASTS[1] - THREAD_LASTS[0]),
      phase: Math.random() * Math.PI * 2,
      drift: (Math.random() - 0.5) * 50,
      births: [],
    });

  // let a thread's points off the rim, up to now, while it's still going
  const emit = (s: Strand) => {
    if (clock - s.started >= s.emitFor) return;
    const lastBorn = s.births[s.births.length - 1] ?? s.started - EMIT_EVERY;
    for (let b = lastBorn + EMIT_EVERY; b <= clock; b += EMIT_EVERY) s.births.push(b);
  };

  // where a point is: up by its age, across by a couple of slow waves of
  // height and time (shared along the thread, so it bends as one)
  const at = (s: Strand, born: number) => {
    const age = clock - born;
    const h = RISE * age * (1 - age / (LIFE * 2.6)); // eases off as it cools
    const k = h / height; // 0 at the rim, 1 at the top
    const wave =
      Math.sin(h * 0.022 - clock * 0.55 + s.phase) * (3 + 34 * k) +
      Math.sin(h * 0.009 + clock * 0.3 + s.phase * 1.7) * (2 + 22 * k);
    const x = width / 2 + wave + s.drift * k + lean * k * k + swept * (0.4 + k);
    return { x, y: height - 6 - h, k };
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    clock += dt;

    // scroll: lean against it, then ease back upright
    const moved = scrollY - lastScroll;
    lastScroll = scrollY;
    lean = Math.max(-90, Math.min(90, lean + moved * 0.8));
    lean *= Math.pow(0.25, dt);

    // a gust carries everything off to the left, then lets go
    if (sweepSpeed) {
      swept += sweepSpeed * dt;
      sweepSpeed *= Math.pow(0.5, dt);
      if (swept < -width) {
        strands.length = 0;
        swept = 0;
        sweepSpeed = 0;
      }
    }
    hold = Math.max(0, hold - dt);

    // new threads, now and then
    if (!hold && flow > 0 && clock >= nextThread) {
      newThread();
      nextThread = clock + (NEW_THREAD_EVERY / flow) * (0.7 + Math.random() * 0.6);
    }

    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    const thin = 1 - Math.min(Math.abs(swept) / (width * 0.5), 1); // a gust thins it out

    for (let i = strands.length - 1; i >= 0; i--) {
      const s = strands[i];
      if (!sweepSpeed) emit(s);
      // drop points that have risen out or faded
      while (s.births.length && clock - s.births[0] > LIFE) s.births.shift();
      if (!s.births.length && clock - s.started >= s.emitFor) {
        strands.splice(i, 1);
        continue;
      }

      // stroke it a segment at a time: wider and fainter the higher it is,
      // a soft wide pass under a thin bright one
      const pts = s.births.map((b) => at(s, b));
      for (let j = 1; j < pts.length; j++) {
        const a = pts[j - 1];
        const b = pts[j];
        if (b.y < -10) continue;
        const k = (a.k + b.k) / 2;
        const fade = Math.min(1, (1 - k) * 8, k * 30 + 0.15);
        const alpha = fade * (1 - k) * 0.38 * thin;
        if (alpha < 0.01) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `rgba(${rgb}, ${alpha * 0.16})`;
        ctx.lineWidth = 6 + 22 * k;
        ctx.stroke();
        ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
        ctx.lineWidth = 0.8 + 3.5 * k;
        ctx.stroke();
      }
    }
  };

  const run = () => {
    if (visible && !document.hidden && !frame) {
      last = 0;
      lastScroll = scrollY;
      frame = requestAnimationFrame(tick);
    } else if ((!visible || document.hidden) && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };

  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  });
  seen.observe(canvas);
  document.addEventListener('visibilitychange', run);
  const resized = new ResizeObserver(resize);
  resized.observe(canvas);
  resize();

  // start with the plume already up, as if it's been steaming a while
  for (; clock < LIFE; clock += 1 / 20) {
    if (clock >= nextThread) {
      newThread();
      nextThread = clock + NEW_THREAD_EVERY * (0.7 + Math.random() * 0.6);
    }
    for (const s of strands) {
      emit(s);
      while (s.births.length && clock - s.births[0] > LIFE) s.births.shift();
    }
  }

  return {
    gust() {
      sweepSpeed = -width * 2.2;
      hold = 1.6;
      nextThread = clock + 1.6;
    },
    setFlow(next) {
      flow = next;
    },
    stop() {
      cancelAnimationFrame(frame);
      seen.disconnect();
      resized.disconnect();
      document.removeEventListener('visibilitychange', run);
    },
  };
}
