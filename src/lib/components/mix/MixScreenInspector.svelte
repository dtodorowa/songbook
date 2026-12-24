<script lang="ts">
  import { playTransitionSound } from "$lib/audio/transition-sounds";
  import { primeWhoosh } from "$lib/audio/whoosh";
  import { Button } from "$lib/components/ui/button";
  import { FINALE_STYLE_LABELS, FINALE_STYLES, type FinaleStyle } from "$lib/data/finale";
  import { START_STYLE_LABELS, START_STYLES, type StartStyle } from "$lib/data/start-screen";
  import { SOUND_LABELS, TRANSITION_SOUNDS, type TransitionSound } from "$lib/data/transition";
  import type { SetlistScreens } from "$lib/db/setlists";
  import { cn } from "$lib/utils";
  import { INPUT } from "$lib/utils/form-field";
  import type { ShowScreens } from "$lib/utils/mix-screens";
  import { SETLIST_TAB_PARAM } from "$lib/utils/setlist-tabs";

  // The quick choices for the start or end screen. Its words are on its own tab.
  type Props = {
    screen: "start" | "end";
    screens: ShowScreens;
    onChange: (screens: Partial<SetlistScreens>) => void;
  };
  let { screen, screens, onChange }: Props = $props();

  const finale = $derived(screens.finale);

  const LABEL = "block text-sm font-medium text-ink-muted";
  const SELECT = cn(INPUT, "mt-1.5 cursor-pointer truncate py-2");

  function chooseSound(sound: TransitionSound) {
    primeWhoosh();
    onChange({ finale: { ...finale, sound } });
    playTransitionSound(sound);
  }
</script>

{#if screen === "start"}
  <h3 class="m-0 text-lg text-ink">Start screen</h3>
  <label class={LABEL}>
    Style
    <select
      value={screens.startScreen.style}
      onchange={(event) =>
        onChange({
          startScreen: { ...screens.startScreen, style: event.currentTarget.value as StartStyle },
        })}
      class={SELECT}
    >
      {#each START_STYLES as style (style)}
        <option value={style}>{START_STYLE_LABELS[style]}</option>
      {/each}
    </select>
  </label>
{:else}
  <h3 class="m-0 text-lg text-ink">End screen</h3>
  <label class={LABEL}>
    Style
    <select
      value={finale.style}
      onchange={(event) =>
        onChange({ finale: { ...finale, style: event.currentTarget.value as FinaleStyle } })}
      class={SELECT}
    >
      {#each FINALE_STYLES as style (style)}
        <option value={style}>{FINALE_STYLE_LABELS[style].label}</option>
      {/each}
    </select>
  </label>
  <label class={LABEL}>
    Sound
    <select
      value={finale.sound}
      onchange={(event) => chooseSound(event.currentTarget.value as TransitionSound)}
      class={SELECT}
    >
      {#each TRANSITION_SOUNDS as sound (sound)}
        <option value={sound}>{SOUND_LABELS[sound]}</option>
      {/each}
    </select>
  </label>
  <label class="flex cursor-pointer items-center gap-3 text-base text-ink">
    <input
      type="checkbox"
      checked={finale.overLastSong}
      onchange={(event) =>
        onChange({ finale: { ...finale, overLastSong: event.currentTarget.checked } })}
      class="h-4 w-4 cursor-pointer accent-accent-purple"
    />
    Start over the last song's music
  </label>
{/if}
<Button variant="outline" href="?{SETLIST_TAB_PARAM}={screen}-screen">Edit words and video</Button>
