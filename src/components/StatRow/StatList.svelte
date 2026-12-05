<script lang="ts">
  /*
    how i'd build this: the list owns the one thing rows can't do alone,
    a shared font size. it waits for the fonts to load (or the measurement
    is wrong), fits the widest stat, and refits whenever the list resizes.
    it renders the rows itself so the whole report hydrates as one island.
  */
  import { onMount, type ComponentProps } from 'svelte';
  import { ScrollTrigger } from 'gsap/ScrollTrigger';
  import { fitValues } from '../../lib/motion/fit';
  import { watchPresence } from '../../lib/presence/socket';
  import StatRow from './StatRow.svelte';

  let { rows }: { rows: ComponentProps<typeof StatRow>[] } = $props();
  let listEl: HTMLUListElement;

  onMount(() => {
    const values = () => [...listEl.querySelectorAll<HTMLElement>('.stat-row__value')];
    const refit = () => {
      fitValues(listEl, values());
      ScrollTrigger.refresh(); // trigger points move when the type resizes
    };

    document.fonts.ready.then(refit);
    const ro = new ResizeObserver(refit);
    ro.observe(listEl);
    // the played row's live marker: lanyard pushes what i'm playing
    const stopPresence = watchPresence();
    return () => {
      ro.disconnect();
      stopPresence();
    };
  });
</script>

<ul class="stat-list" bind:this={listEl}>
  {#each rows as row, i (row.stat)}
    <StatRow {...row} order={i} />
  {/each}
</ul>

<style>
  .stat-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: calc(var(--spacing) * 5.5);
  }
</style>
