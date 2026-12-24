<script lang="ts">
  import { onMount } from "svelte";
  import { prefersReducedMotion } from "svelte/motion";
  import type { TransitionLook } from "$lib/data/transition";
  import { cn } from "$lib/utils";
  import { lookSprites, TRANSITION_COVERED_MS, TRANSITION_MS } from "$lib/utils/transitions";
  import Sprites from "./Sprites.svelte";

  // Plays one handover, over everything unless placed with `class`, then calls onDone.
  // Key it on something that changes per cut so each handover gets fresh confetti.
  type Props = {
    look: TransitionLook;
    class?: string;
    /** The screen is hidden: time to put the next thing underneath. */
    onCovered?: () => void;
    onDone?: () => void;
  };
  let { look, class: className = "fixed inset-0 z-[110]", onCovered, onDone }: Props = $props();

  const sprites = $derived(prefersReducedMotion.current ? [] : lookSprites(look));

  onMount(() => {
    const coveredTimer = setTimeout(() => onCovered?.(), TRANSITION_COVERED_MS);
    const doneTimer = setTimeout(() => onDone?.(), TRANSITION_MS);
    return () => {
      clearTimeout(coveredTimer);
      clearTimeout(doneTimer);
    };
  });
</script>

<div class={cn("pointer-events-none overflow-hidden", className)} aria-hidden="true">
  <Sprites {sprites} />
</div>
