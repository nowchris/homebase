<script lang="ts">
  /*
    how i'd build this: one row of the snow report. the props below are the
    whole contract: whatever the monthly summary says, this renders. it never
    calls an api itself, so every number on screen traces back to a summary row.

    from scratch you'd write a function that takes these values and returns
    html. a svelte component is that function, plus reactivity: change a prop
    and only the parts that use it re-render.

    your job (build from the D: Snow report board, one row under "In {month}, I"):
      1. markup: label + note on one line, "% of my busiest month" on the right,
         the big stat under it, the bar under that, the marker at the bar's end
      2. the big stat's width comes from `percent` (see `stretch` below)
      3. state "empty" shows "no data yet" instead of a number;
         state "approx" shows the number with a small "approximate" note
    the one-bounce animation is separate: src/lib/motion/bounce.ts
  */
  import type { StatKey } from '../../stats';
  import './StatRow.css';

  interface Props {
    stat: StatKey;
    label: string;
    unit: readonly [string, string];
    value?: number;          // the month's number; undefined until data exists
    percent?: number;        // value as a share of the busiest month, 0 to 100
    note?: string;           // e.g. "streamed on stats.fm"
    state?: 'ready' | 'empty' | 'approx';
  }

  let { stat, label, unit, value, percent = 0, note = '', state = 'empty' }: Props = $props();

  // font-stretch for the big stat: 50% for a quiet month, up to 150% at the peak
  const stretch = $derived(50 + percent);
</script>

<li class="stat-row" data-stat={stat}>
  <!-- your markup here -->
</li>
