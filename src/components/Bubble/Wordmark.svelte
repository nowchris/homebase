<!--
  how i'd build this: my name in the header, with a speech bubble that
  types out a line about it. each line plays its own little effect on the
  name (see src/lib/bubble/effects). every 30 seconds, or on a click, the
  line erases itself and the next one types in. lines come out of a
  shuffled bag, so all six show before any repeats.

  the overlays (swords, flakes, the sun…) sit hidden on top of the name
  and only the running effect shows them. the bubble's outline is an svg
  path redrawn whenever the bubble changes size, with a wobble so it
  looks hand-drawn rather than a css border.

  reduced motion: no effects, no typing, the line just appears.

  from scratch: a typewriter is a timer that shows one more character
  each tick. everything else here is decoration on top of that.
-->
<script lang="ts">
  import { onMount } from 'svelte';
  import { gsap } from 'gsap';
  import { PHRASES, TYPE_EVERY, ERASE_EVERY, CYCLE_EVERY } from '../../lib/bubble/phrases';
  import { prefersCalm } from '../../lib/motion/calm';
  import { clearEffects, playEffect, PHONE, type FxKit, type Part } from '../../lib/bubble/effects';
  import './Wordmark.css';

  // every piece of the name and every overlay, filled in by bind:this below
  const el = $state({}) as FxKit['el'];
  let bubble: HTMLButtonElement;
  let outline: SVGSVGElement;

  let index = $state(Math.floor(Math.random() * PHRASES.length));
  let typed = $state('');
  let busy = false;
  let calm = false;
  let gap0 = 6;
  let bag: number[] = [];
  let typeTimer: ReturnType<typeof setInterval> | undefined;
  let cycleTimer: ReturnType<typeof setInterval> | undefined;
  let effect: gsap.core.Timeline | undefined;

  // where a piece of the name sits, relative to the link it's in
  const box = (part: Part) => {
    const e = el[part] as HTMLElement;
    return { x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight };
  };

  function typeIn(next: number) {
    const { text, effect: name } = PHRASES[next];
    busy = true;
    index = next;
    clearInterval(typeTimer);
    if (calm) {
      typed = text;
      busy = false;
      return;
    }
    effect?.kill();
    effect = playEffect(name, { el, box, gap0, typing: (text.length * TYPE_EVERY) / 1000 });
    let shown = 0;
    typed = '';
    typeTimer = setInterval(() => {
      typed = text.slice(0, ++shown);
      if (shown >= text.length) {
        clearInterval(typeTimer);
        busy = false;
      }
    }, TYPE_EVERY);
  }

  function nextPhrase() {
    if (busy) return;
    // a shuffled bag: every line once before any repeats
    if (!bag.length) {
      bag = PHRASES.map((_, i) => i).filter((i) => i !== index);
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
    }
    const next = bag.shift()!;
    if (calm) return typeIn(next);

    busy = true;
    effect?.kill();
    clearEffects(el, gap0);
    clearInterval(typeTimer);
    typeTimer = setInterval(() => {
      if (!typed.length) {
        clearInterval(typeTimer);
        typeIn(next);
        return;
      }
      typed = typed.slice(0, -1);
    }, ERASE_EVERY);
  }

  function restartCycle() {
    clearInterval(cycleTimer);
    cycleTimer = setInterval(nextPhrase, CYCLE_EVERY);
  }

  function onClick() {
    if (busy) return;
    restartCycle();
    if (!calm) gsap.fromTo(bubble, { scale: 0.92 }, { scale: 1, duration: 0.45, ease: 'back.out(3)' });
    nextPhrase();
  }

  // phones put the bubble under the name, so its tail points up instead
  const phone = typeof matchMedia === 'function' ? matchMedia(PHONE) : null;

  // the bubble's outline: a rounded box with slightly wobbly sides and a
  // tail pointing back at the name (left on wide screens, up on phones)
  function drawOutline() {
    const w = bubble.offsetWidth;
    const h = bubble.offsetHeight;
    if (!w || !h) return;
    const r = 14; // corner radius
    const f = (n: number) => Math.round(n * 10) / 10;
    const ty = Math.min(25, h / 2); // where the left tail sits, down the side
    const tx = 30; // where the up-tail sits, under the name
    // both shapes share the right side, the bottom and the bottom-left corner
    const rightAndBottom = [
      'Q', w - 0.6, 0.6, w - 1, r,
      'C', f(w + 0.8), f(h * 0.4), f(w - 1.3), f(h * 0.7), w - 0.6, h - r,
      'Q', w - 1.1, h - 0.5, w - r, h - 1,
      'C', f(w * 0.65), h + 0.8, f(w * 0.3), h - 1.3, r + 1, h - 0.6,
      'Q', 0.6, h - 1.1, 1, h - r,
    ];
    const up = [
      'M', r + 1, 1.2,
      'L', tx - 8, 1.3,
      'C', tx - 7, -4, tx - 2.5, -11, tx + 1, -17.5,
      'C', tx + 2.5, -10.5, tx + 5, -4.5, tx + 8, 1.6,
      'C', f(w * 0.45), -0.4, f(w * 0.75), 2.2, w - r, 1.1,
      ...rightAndBottom,
      'C', 1.6, f(h * 0.6), 0.4, f(h * 0.3), 1, r,
      'Q', 1.4, 1.9, r + 1, 1.2,
    ];
    const left = [
      'M', r + 2, 1.6,
      'C', f(w * 0.35), -0.4, f(w * 0.7), 2.2, w - r, 1.1,
      ...rightAndBottom,
      'L', 1.3, f(ty + 9),
      'C', -4, f(ty + 7), -11, f(ty + 2.5), -17.5, f(ty - 1),
      'C', -10.5, f(ty - 2.5), -4.5, f(ty - 5), 1.6, f(ty - 8),
      'L', 1, r,
      'Q', 1.4, 1.9, r + 9, 1.2,
    ];
    const d = (phone?.matches ? up : left).join(' ');
    outline.setAttribute('width', String(w));
    outline.setAttribute('height', String(h));
    outline.setAttribute('viewBox', `0 0 ${w} ${h}`);
    outline.firstElementChild!.setAttribute('d', d);
  }

  onMount(() => {
    calm = prefersCalm();
    gap0 = (el.gap as HTMLElement).offsetWidth;
    const resize = new ResizeObserver(drawOutline);
    resize.observe(bubble);
    phone?.addEventListener('change', drawOutline);

    // wait for the fonts, or the effects measure the fallback font's letters
    document.fonts.ready.then(() => {
      gap0 = (el.gap as HTMLElement).offsetWidth;
      if (!calm) {
        const settled = { scale: 1, rotation: phone?.matches ? 1 : 2.2 }; // the tilt Wordmark.css gives it
        gsap.fromTo(bubble, { scale: 0, rotation: 12 }, { ...settled, duration: 0.7, delay: 0.3, ease: 'back.out(2.4)' });
      }
      typeIn(index);
      restartCycle();
    });

    return () => {
      resize.disconnect();
      phone?.removeEventListener('change', drawOutline);
      clearInterval(typeTimer);
      clearInterval(cycleTimer);
      effect?.kill();
    };
  });
</script>

<div class="wordmark">
  <!-- overlays behind the name -->
  <span class="wordmark__glow" bind:this={el.glow} aria-hidden="true"></span>
  <svg class="wordmark__fx wordmark__sun" bind:this={el.sun} viewBox="0 0 28 28" aria-hidden="true">
    <circle cx="14" cy="14" r="6.5" fill="#ffc93c" />
    <g stroke="#ffc93c" stroke-width="2" stroke-linecap="round">
      <path d="M14 1.5v3.5M14 23v3.5M1.5 14h3.5M23 14h3.5M5.2 5.2l2.4 2.4M20.4 20.4l2.4 2.4M5.2 22.8l2.4-2.4M20.4 7.6l2.4-2.4" />
    </g>
  </svg>

  <!-- the pieces touch on purpose: a line break between them would show up as a space in the name -->
  <a class="wordmark__name" href="/" aria-label="chris snow, home">
    <span bind:this={el.chris}>chris</span><span class="wordmark__gap" bind:this={el.gap}></span><span bind:this={el.snow}><span bind:this={el.s}>s</span>now</span><span class="wordmark__endgap" bind:this={el.endgap}></span>
  </a>

  <!-- overlays on top of the name -->
  <svg class="wordmark__fx wordmark__cap" bind:this={el.cap} viewBox="0 0 22 22" aria-hidden="true">
    <path d="M11 4 21 8.5 11 13 1 8.5Z" fill="#0f1677" stroke="#e3e8ff" stroke-width="1.2" stroke-linejoin="round" />
    <path d="M5.5 10.6v4.2c0 1.4 2.5 2.6 5.5 2.6s5.5-1.2 5.5-2.6v-4.2" fill="#0f1677" stroke="#e3e8ff" stroke-width="1.2" />
    <path d="M18.6 9.6v5.2" stroke="#ffc93c" stroke-width="1.2" stroke-linecap="round" />
    <circle cx="18.6" cy="15.6" r="1.1" fill="#ffc93c" />
  </svg>
  {#each ['swordA', 'swordB'] as const as sword}
    <svg class="wordmark__fx wordmark__sword" bind:this={el[sword]} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8.6 15.4 L20.6 3.4 L21.2 2.8 L20.9 4.1 Z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round" />
      <path d="M9.6 14.4 L19.4 4.6" stroke="#9aa8f0" stroke-width="0.5" stroke-linecap="round" />
      <path d="M5.9 12.6 L11.4 18.1" stroke="#ffc93c" stroke-width="1.8" stroke-linecap="round" />
      <path d="M8.2 15.8 L4.9 19.1" stroke="#ff8f4a" stroke-width="2" stroke-linecap="round" />
      <circle cx="4.2" cy="19.8" r="1.25" fill="#ffc93c" />
    </svg>
  {/each}
  <span class="wordmark__fx wordmark__spark" bind:this={el.spark} aria-hidden="true"></span>
  {#each [['f1', 11], ['f2', 9], ['f3', 12], ['f4', 8], ['f5', 10]] as const as [flake, size]}
    <svg class="wordmark__fx wordmark__flake" bind:this={el[flake]} viewBox="0 0 12 12" width={size} height={size} aria-hidden="true">
      <path d="M6 .5v11M1.2 3.25l9.6 5.5M1.2 8.75l9.6-5.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" />
    </svg>
  {/each}
  <svg class="wordmark__fx wordmark__ink" bind:this={el.strike} aria-hidden="true"><path /></svg>
  <span class="wordmark__fx wordmark__scribble" bind:this={el.britt} aria-hidden="true">brittany</span>
  <svg class="wordmark__fx wordmark__ink" bind:this={el.caret} width="10" height="9" viewBox="0 0 10 9" aria-hidden="true">
    <path d="M1 8.2 C2.6 5.6 3.8 3 5.1 0.9 C6.2 3.2 7.4 5.6 9 8" stroke-width="2" />
  </svg>
  <span class="wordmark__fx wordmark__scribble" bind:this={el.den} aria-hidden="true">den?</span>

  <button
    type="button"
    class="wordmark__bubble"
    bind:this={bubble}
    onclick={onClick}
    aria-label={`${PHRASES[index].text}. Show another`}
  >
    <svg class="wordmark__outline" bind:this={outline} aria-hidden="true"><path /></svg>
    <span class="wordmark__typed" aria-hidden="true">{typed}<span class="wordmark__caret"></span></span>
  </button>
</div>
