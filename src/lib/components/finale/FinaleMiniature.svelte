<script lang="ts">
  import type { FinaleSettings } from "$lib/data/finale";
  import type { Credit } from "$lib/utils/finale";
  import Finale from "./Finale.svelte";

  // An end screen as a small picture. The party is laid out for the whole window, so it
  // is drawn at that size and shrunk; the others fit whatever they're put in.
  type Props = { settings: FinaleSettings; credits: Credit[] };
  let { settings, credits }: Props = $props();

  let width = $state(0);
  let windowWidth = $state(0);
  const shrink = $derived(windowWidth ? width / windowWidth : 0);
</script>

<svelte:window bind:innerWidth={windowWidth} />

<div class="absolute inset-0 overflow-hidden" bind:clientWidth={width}>
  {#if settings.style === "party"}
    <div
      class="absolute bottom-0 left-0 h-screen w-screen origin-bottom-left"
      style="scale: {shrink};"
    >
      <Finale {settings} {credits} miniature />
    </div>
  {:else}
    <Finale {settings} {credits} miniature />
  {/if}
</div>
