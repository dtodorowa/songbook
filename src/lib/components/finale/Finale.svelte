<script lang="ts">
  import { onMount } from "svelte";
  import KaraokeLights from "$lib/components/lyrics/KaraokeLights.svelte";
  import { playTransitionSound } from "$lib/audio/transition-sounds";
  import type { FinaleSettings } from "$lib/data/finale";
  import { useFestive } from "$lib/stores/festive.svelte";
  import type { Credit } from "$lib/utils/finale";
  import FinaleCredits from "./FinaleCredits.svelte";
  import FinaleFireworks from "./FinaleFireworks.svelte";
  import FinaleFrost from "./FinaleFrost.svelte";
  import FinaleParty from "./FinaleParty.svelte";

  // The end of the night in the chosen style. Fills its positioned parent; the close
  // button is the screen's own.
  type Props = {
    settings: FinaleSettings;
    credits: Credit[];
    /** A picture of it on a card: no sound, and no lights but its own. */
    miniature?: boolean;
  };
  let { settings, credits, miniature = false }: Props = $props();

  const christmas = useFestive();
  const message = $derived(settings.message.trim());
  const note = $derived(settings.note.trim());

  onMount(() => {
    if (!miniature) playTransitionSound(settings.sound);
  });
</script>

<div
  class="pointer-events-none absolute inset-0 overflow-hidden [container-type:size]"
  aria-hidden="true"
>
  {#if settings.style === "credits"}
    <FinaleCredits {message} {note} {credits} />
  {:else if settings.style === "frost"}
    <FinaleFrost {message} {note} />
  {:else if settings.style === "fireworks"}
    <FinaleFireworks {message} {note} />
  {:else}
    <FinaleParty {settings} {message} {note} silent={miniature} />
  {/if}
  <!-- Back on top of whatever the ending laid over the screen's own string. -->
  {#if !miniature && christmas.on && settings.style !== "party"}<KaraokeLights />{/if}
</div>
