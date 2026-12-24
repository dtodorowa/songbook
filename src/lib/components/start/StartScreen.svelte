<script lang="ts">
  import type { StartScreenSettings, StartStyle } from "$lib/data/start-screen";
  import { startContent, type StartFacts } from "$lib/utils/start-screen";
  import StartBauble from "./StartBauble.svelte";
  import StartMarquee from "./StartMarquee.svelte";
  import StartRibbon from "./StartRibbon.svelte";
  import StartTicket from "./StartTicket.svelte";

  // The screen with the Start button, in the chosen style. Fills its positioned parent
  // at any size, so the editor's little previews are the real thing.
  type Props = {
    settings: StartScreenSettings;
    facts: StartFacts;
    /** Start was pressed: play the way out. */
    leaving?: boolean;
    onStart?: () => void;
  };
  let { settings, facts, leaving = false, onStart = () => {} }: Props = $props();

  const SCREENS: Record<StartStyle, typeof StartMarquee> = {
    marquee: StartMarquee,
    ribbon: StartRibbon,
    ticket: StartTicket,
    bauble: StartBauble,
  };
  const Screen = $derived(SCREENS[settings.style]);
  const content = $derived(startContent(settings, facts));
</script>

<div class="absolute inset-0 [container-type:size]">
  <Screen {content} {leaving} {onStart} />
</div>
