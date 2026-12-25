<script lang="ts">
  import { longestSeconds } from "$lib/audio/sound-clips";
  import { playTransitionSound } from "$lib/audio/transition-sounds";
  import { MAX_CLIP_VOLUME, MIX_SOUNDS, type MixSoundName } from "$lib/data/mix";
  import { SOUND_LABELS } from "$lib/data/transition";
  import type { MixEditor } from "$lib/stores/mixEditor.svelte";
  import { cn } from "$lib/utils";
  import { INPUT } from "$lib/utils/form-field";
  import type { PlacedSound } from "$lib/utils/mix-timeline";
  import LabeledSlider from "$lib/components/shared/LabeledSlider.svelte";

  type Props = { editor: MixEditor; sound: PlacedSound };
  let { editor, sound }: Props = $props();

  function change(name: MixSoundName) {
    editor.changeSound(sound.id, name);
    if (!editor.playing) playTransitionSound(name);
  }
</script>

<h3 class="m-0 text-lg text-ink">Sound effect</h3>
<select
  aria-label="Sound"
  value={sound.sound}
  onchange={(event) => change(event.currentTarget.value as MixSoundName)}
  class={cn(INPUT, "cursor-pointer truncate py-2")}
>
  {#each MIX_SOUNDS as choice (choice)}
    <option value={choice}>{SOUND_LABELS[choice]}</option>
  {/each}
</select>
<LabeledSlider
  label="Volume"
  shown="{Math.round(sound.volume * 100)}%"
  value={sound.volume}
  min={0}
  max={MAX_CLIP_VOLUME}
  step={0.05}
  onSlide={editor.previewVolume}
  onDrop={editor.drop}
/>
<p class="m-0 text-base text-ink-muted">
  {sound.length.toFixed(1)} seconds. Drag its end to make it longer. After {longestSeconds(
    sound.sound
  )} seconds it repeats.
</p>
