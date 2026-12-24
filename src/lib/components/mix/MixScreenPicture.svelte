<script lang="ts">
  import FinaleMiniature from "$lib/components/finale/FinaleMiniature.svelte";
  import StartScreen from "$lib/components/start/StartScreen.svelte";
  import { keepsVideoBright } from "$lib/data/start-screen";
  import { offlineVideos } from "$lib/stores/offlineVideos.svelte";
  import { cn } from "$lib/utils";
  import type { ShowScreens } from "$lib/utils/mix-screens";

  // The show's start or end screen over a still of its video. Fills its positioned parent
  // at any size, and makes no sound.
  type Props = {
    screen: "start" | "end";
    screens: ShowScreens;
    /** See-through: the last song still has the screen underneath. */
    overSong?: boolean;
  };
  let { screen, screens, overSong = false }: Props = $props();

  const backdrop = $derived(screen === "start" ? screens.lobby : screens.ending);
  const bright = $derived(screen === "start" && keepsVideoBright(screens.startScreen.style));
</script>

<div
  class={cn(
    "absolute inset-0 overflow-hidden",
    !overSong && "bg-[radial-gradient(circle_at_70%_40%,#6b4720,#1f1509_75%)]"
  )}
  inert
>
  {#if backdrop && !overSong}
    <img
      src={offlineVideos.thumbnail(backdrop.youtubeId)}
      alt=""
      class={cn("absolute inset-0 h-full w-full object-cover", !bright && "brightness-55")}
    />
  {/if}
  {#if screen === "start"}
    <StartScreen settings={screens.startScreen} facts={screens.facts} />
  {:else}
    <FinaleMiniature settings={screens.finale} credits={screens.credits} />
  {/if}
</div>
