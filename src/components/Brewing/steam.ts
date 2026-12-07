/*
  how i'd build this: coffee steam isn't puffs, it's a few thin ribbons
  that rise slowly and sway as a whole. so the steam here is strands: each
  strand is a trail of points let off the rim one after another, and every
  point's sideways position comes from its height and the time
  (x = a slow sine of both), so the whole thread bends into lazy s-curves
  that drift. each thread is soft (wide, faint strokes on a blurred
  canvas) and thins out in patches along its length, so it reads as a
  broken wisp rather than a line. a new one starts every couple of
  seconds, so there are only ever a few.

  it knows what's above it: given a ceiling (the bottom of the last stat
  bar), a thread that reaches it flattens out underneath and spreads
  sideways along it, curling and fading, the way smoke pools under a
  shelf. without a ceiling it simply rises until it fades.

  scrolling pushes on it like moving the cup through still air: the
  threads lean back against the scroll, more the higher they are, and
  settle when you stop. gust() is a slow breath from the right: it swells
  and fades over a few seconds, carrying everything in the air off to the
  left (the top first, each thread at its own pace) and thinning it out,
  then new threads grow back from the cup.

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
  side: number; // which way it spreads under a ceiling: -1 or 1
  births: number[]; // when each of its points left the rim
}

export interface SteamOptions {
  // how far above the rim the ceiling is, in px, or null for open air
  ceiling?: () => number | null;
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
const GUST_LASTS = 3.6; // seconds for one breath to come and go

// 0 → 1 with soft ends
const smooth = (t: number) => t * t * (3 - 2 * t);

export function startSteam(canvas: HTMLCanvasElement, rgb: string, options: SteamOptions = {}): Steam {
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
  let gustAge = -1; // seconds since the last gust, -1 when there isn't one
  let stir = 0; // 0..1, how hard the gust is pushing right now
  let hold = 0; // seconds before threads start again after a gust
  let nextThread = 0;
  let ceiling: number | null = null; // px above the rim, refreshed each frame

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
      side: Math.random() < 0.5 ? -1 : 1,
      births: [],
    });

  // let a thread's points off the rim, up to now, while it's still going
  const emit = (s: Strand) => {
    if (clock - s.started >= s.emitFor) return;
    const lastBorn = s.births[s.births.length - 1] ?? s.started - EMIT_EVERY;
    for (let b = lastBorn + EMIT_EVERY; b <= clock; b += EMIT_EVERY) s.births.push(b);
  };

  // where a point is: up by its age, across by a couple of slow waves of
  // height and time (shared along the thread, so it bends as one). past
  // the ceiling, the extra rise turns sideways: it squashes up against the
  // underside and spreads out along it, fading as it goes
  const at = (s: Strand, born: number) => {
    const age = clock - born;
    let h = RISE * age * (1 - age / (LIFE * 2.6)); // eases off as it cools
    let spread = 0;
    let pooled = 0; // 0 in open air, up to 1 once it's spread out under the ceiling
    // it starts to feel the ceiling a little below it, so it bends over in a
    // curve rather than a corner
    const bend = 70;
    if (ceiling !== null && h > ceiling - bend) {
      const over = h - (ceiling - bend);
      h = ceiling - bend + (bend - 10) * (1 - Math.exp(-over / 55));
      spread = s.side * (over * over) / (over + 60) * 1.15;
      pooled = Math.min(over / 170, 1);
    }
    // how tall its world is: the ceiling if there is one, so the sway
    // reaches full width before it gets there
    const room = ceiling ?? height;
    const k = Math.min(h / room, 1); // 0 at the rim, 1 at the top
    const wave =
      Math.sin(h * 0.022 - clock * 0.55 + s.phase) * (3 + 34 * k) +
      Math.sin(h * 0.009 + clock * 0.3 + s.phase * 1.7) * (2 + 22 * k);
    // under the ceiling it billows: rolling down and back as it spreads,
    // thicker the further it's gone, like smoke curling under a shelf
    const roll = pooled * pooled * (10 + 16 * Math.sin(spread * 0.025 + clock * 0.5 + s.phase));
    // a gust doesn't slide the steam over like a sheet: the top goes first,
    // each thread gets its own share, and it tumbles a little as it goes
    const share = 0.75 + 0.5 * Math.sin(s.phase * 5);
    const tumble = stir * 22 * k * Math.sin(h * 0.025 + s.phase * 4 + clock * 1.7);
    const x =
      width / 2 + wave * (1 - pooled * 0.7) + s.drift * k + spread + lean * k * k + swept * share * (0.25 + k * k) + tumble;
    return { x, y: height - 6 - h + roll, k: Math.max(k, pooled) };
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

    // a gust is a breath: it swells, pushes for a moment, and trails off,
    // carrying the steam left and thinning it out as it goes
    if (gustAge >= 0) {
      gustAge += dt;
      const p = Math.min(gustAge / GUST_LASTS, 1);
      stir = Math.pow(Math.sin(Math.PI * p), 1.5);
      swept -= stir * width * 0.3 * dt;
      if (p >= 1) {
        strands.length = 0;
        swept = 0;
        stir = 0;
        gustAge = -1;
      }
    }
    hold = Math.max(0, hold - dt);

    // new threads, now and then
    if (!hold && flow > 0 && clock >= nextThread) {
      newThread();
      nextThread = clock + (NEW_THREAD_EVERY / flow) * (0.7 + Math.random() * 0.6);
    }

    ceiling = options.ceiling?.() ?? null;
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    // a gust thins it out as it carries it off
    const thin = gustAge < 0 ? 1 : 1 - smooth(Math.min(Math.max(gustAge / GUST_LASTS - 0.2, 0) / 0.7, 1));

    for (let i = strands.length - 1; i >= 0; i--) {
      const s = strands[i];
      if (gustAge < 0) emit(s);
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
        if (b.y < -10 || b.x < -40 || b.x > width + 40) continue;
        const k = (a.k + b.k) / 2;
        const fade = Math.min(1, (1 - k) * 8, k * 30 + 0.15);
        // patchy along its length, so it breaks up like real steam
        const patch = 0.55 + 0.45 * Math.sin(j * 0.06 + s.phase * 3 - clock * 0.4);
        const alpha = fade * (1 - k) * 0.4 * thin * patch;
        if (alpha < 0.008) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `rgba(${rgb}, ${alpha * 0.22})`;
        ctx.lineWidth = 9 + 30 * k;
        ctx.stroke();
        ctx.strokeStyle = `rgba(${rgb}, ${alpha * 0.6})`;
        ctx.lineWidth = 2.5 + 7 * k;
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
      gustAge = 0;
      hold = GUST_LASTS * 0.8;
      nextThread = clock + hold;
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
