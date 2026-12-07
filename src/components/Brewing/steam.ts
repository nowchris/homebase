/*
  how i'd build this: steam is a few hundred faint, soft puffs. each one
  leaves the cup's rim, rises, drifts on its own slow curl, grows wider
  and thinner as it goes, and fades out about half a screen up. drawn on
  top of each other, a stream of them reads as wisps rather than dots.

  scrolling pushes on the plume: the page moving is like the cup moving
  through still air, so the puffs get dragged the other way and swirl.
  gust() is a breath from the right: everything in the air is shoved left
  and thins out fast, while new steam waits a beat.

  it only runs while it's on screen and the tab is visible, and every
  puff is one pre-drawn soft circle stamped at a size and opacity, so
  it's cheap.

  from scratch: a particle system. an array of {x, y, vx, vy, age}, a
  loop that moves and draws them, and a few forces (rise, curl, wind).
*/

interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number; // seconds
  life: number; // seconds
  size: number; // starting radius
  phase: number; // where it is in its own curl
}

export interface Steam {
  gust(): void;
  // 1 is a full plume, 0 stops new steam (what's in the air keeps going)
  setFlow(flow: number): void;
  stop(): void;
}

const RISE = 95; // px per second upward, to start
const PER_SECOND = 42; // new puffs per second at full flow
const MAX_PUFFS = 420;

export function startSteam(canvas: HTMLCanvasElement, colour: string): Steam {
  const ctx = canvas.getContext('2d')!;
  const puffs: Puff[] = [];
  let flow = 1;
  let wind = 0; // px per second, sideways (negative is left)
  let drag = 0; // px per second, up/down, from scrolling
  let hold = 0; // seconds until new steam resumes after a gust
  let spawnDebt = 0;
  let width = 0;
  let height = 0;
  let last = 0;
  let frame = 0;
  let visible = false;
  let lastScroll = scrollY;

  // one soft circle, drawn once, stamped for every puff
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 64;
  const s = stamp.getContext('2d')!;
  const glow = s.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, colour);
  glow.addColorStop(0.45, colour.replace(/[\d.]+\)$/, '0.45)'));
  glow.addColorStop(1, colour.replace(/[\d.]+\)$/, '0)'));
  s.fillStyle = glow;
  s.fillRect(0, 0, 64, 64);

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const spawn = () => {
    puffs.push({
      x: width / 2 + (Math.random() - 0.5) * 14,
      y: height - 4,
      vx: (Math.random() - 0.5) * 6,
      vy: -RISE * (0.8 + Math.random() * 0.45),
      age: 0,
      life: 5.5 + Math.random() * 3,
      size: 3.5 + Math.random() * 2.5,
      phase: Math.random() * Math.PI * 2,
    });
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;

    // scrolling: the page moves, the air doesn't, so the plume is pushed back
    const moved = scrollY - lastScroll;
    lastScroll = scrollY;
    drag = Math.max(-160, Math.min(160, drag + moved * 2.2));
    drag *= Math.pow(0.08, dt); // and settles quickly
    wind *= Math.pow(0.35, dt);
    hold = Math.max(0, hold - dt);

    if (!hold && flow > 0) {
      spawnDebt += PER_SECOND * flow * dt;
      while (spawnDebt >= 1 && puffs.length < MAX_PUFFS) {
        spawn();
        spawnDebt -= 1;
      }
    }

    ctx.clearRect(0, 0, width, height);
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1 || p.y < -40 || p.x < -60 || p.x > width + 60) {
        puffs.splice(i, 1);
        continue;
      }
      // the curl: a slow sideways wander that widens the higher it gets
      const curl = Math.sin(p.age * 1.1 + p.phase) * (8 + 42 * t) + Math.sin(p.age * 0.4 + p.phase * 2) * 18 * t;
      p.vx += (curl - p.vx * 0.6) * dt * 1.6;
      p.vy *= Math.pow(0.9, dt); // slows as it cools
      p.x += (p.vx + wind * (0.6 + t)) * dt;
      p.y += (p.vy + drag * (0.4 + t)) * dt;

      // fade in fast, out slow; wind thins it out quicker
      const fade = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
      const alpha = Math.max(0, fade) * 0.15 * (1 - Math.min(Math.abs(wind) / 600, 0.85));
      const r = p.size + t * 24;
      // stretched sideways in the wind
      const stretch = 1 + Math.min(Math.abs(wind) / 120, 2.5);
      ctx.globalAlpha = alpha;
      ctx.drawImage(stamp, p.x - r * stretch, p.y - r, r * 2 * stretch, r * 2);
    }
    ctx.globalAlpha = 1;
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

  return {
    gust() {
      wind = -900;
      hold = 1.4;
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
