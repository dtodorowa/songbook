<script lang="ts">
  import { cn } from "$lib/utils";
  import { PRESS_CARD } from "$lib/utils/press";
  import type { ShowScreens } from "$lib/utils/mix-screens";
  import MixScreenPicture from "./MixScreenPicture.svelte";

  // The start or end screen, a small tile at its end of the timeline.
  type Props = {
    screen: "start" | "end";
    screens: ShowScreens;
    styleName: string;
    selected: boolean;
    onSelect: () => void;
  };
  let { screen, screens, styleName, selected, onSelect }: Props = $props();
</script>

<button
  type="button"
  onclick={onSelect}
  aria-pressed={selected}
  aria-label="{screen === 'start' ? 'Start' : 'End'} screen, {styleName}"
  title="{screen === 'start' ? 'Start' : 'End'} screen: {styleName}"
  class={cn(
    "block w-full cursor-pointer rounded-lg border-none bg-transparent p-0 text-left font-sans",
    PRESS_CARD
  )}
>
  <span
    class={cn(
      "relative block aspect-video overflow-hidden rounded-lg border",
      selected ? "border-accent-purple ring-2 ring-accent-purple/40" : "border-ink/20"
    )}
  >
    <MixScreenPicture {screen} {screens} />
  </span>
  <span class="mt-1.5 block text-center text-sm font-medium text-ink-muted">
    {screen === "start" ? "Start" : "End"}
  </span>
</button>
