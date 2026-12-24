<script lang="ts">
  import { onMount, untrack } from "svelte";
  import type { SetlistMix } from "$lib/data/mix";
  import { createMixEditor } from "$lib/stores/mixEditor.svelte";
  import { songAudioState } from "$lib/stores/songAudio.svelte";
  import { savedTimeline, type SavedTimeline, type Timeline } from "$lib/utils/mix-timeline";
  import { anotherKeyFor, type SetlistEntry } from "$lib/utils/setlist";
  import MixBeatsStatus from "./MixBeatsStatus.svelte";
  import type { MixSoundName } from "$lib/data/mix";
  import type { Transition } from "$lib/data/transition";
  import type { SetlistScreens, SetlistTransitionChoices } from "$lib/db/setlists";
  import { handoverMoments } from "$lib/utils/mix-run";
  import { endScreenMoment, transitionsOf, type ShowScreens } from "$lib/utils/mix-screens";
  import { withTransition } from "$lib/utils/transitions";
  import MixHandoverInspector from "./MixHandoverInspector.svelte";
  import MixScreenInspector from "./MixScreenInspector.svelte";
  import MixPreview from "./MixPreview.svelte";
  import MixTimeline from "./MixTimeline.svelte";

  // Mounted once every song is ready. It works from the setlist as it was then, and
  // saves after every edit.
  type Props = {
    initial: Timeline;
    entries: SetlistEntry[];
    mix: SetlistMix;
    transitions: SetlistTransitionChoices;
    screens: ShowScreens;
    /** Something else is playing over the page, so this should be quiet. */
    quiet: boolean;
    onSave: (saved: SavedTimeline) => void;
    onChangeTransitions: (choices: SetlistTransitionChoices) => void;
    onChangeScreens: (screens: Partial<SetlistScreens>) => void;
  };
  let {
    initial,
    entries,
    mix,
    transitions,
    screens,
    quiet,
    onSave,
    onChangeTransitions,
    onChangeScreens,
  }: Props = $props();

  const startingEntries = untrack(() => entries);
  const rangesBefore = untrack(() => mix.rangesBefore);
  /** The setlist as saved, and any clip removed since, which undo can bring back. */
  const knownEntries = $derived([
    ...entries,
    ...startingEntries.filter(({ key }) => !entries.some((entry) => entry.key === key)),
  ]);
  const songs = $derived(knownEntries.map((entry) => entry.song));
  const youtubeIds = $derived(songs.map((song) => song.youtubeId));

  onMount(() => {
    songAudioState.findBeats(youtubeIds);
  });

  const editor = createMixEditor({
    initial: untrack(() => initial),
    onSave: (timeline) => onSave(savedTimeline(timeline, startingEntries, rangesBefore)),
    splitKeyFor: anotherKeyFor,
    beatsOf: (youtubeId) => songAudioState.beats[youtubeId],
    endScreenOf: (clips, length) => {
      const lastClip = clips.at(-1);
      const lastSong = songs.find((song) => song.youtubeId === lastClip?.youtubeId);
      return endScreenMoment(lastClip, lastSong, screens.finale, length);
    },
  });

  const intoClips = $derived(transitionsOf(editor.clips, transitions));

  /** How much is played before a look comes in when watching it. */
  const RUN_UP_SECONDS = 2;

  function handoverStart(index: number): number {
    const moments = handoverMoments(editor.clips, intoClips);
    return moments.find((moment) => moment.index === index)?.at ?? editor.clips[index].at;
  }

  function watchInto(index: number) {
    editor.play(Math.max(0, handoverStart(index) - RUN_UP_SECONDS));
  }

  function saveInto(key: string, transition: Transition | null) {
    if (transition && editor.clips[0].key === key) {
      onChangeTransitions({ ...transitions, opening: transition });
      return;
    }
    const own = withTransition(transitions.transitions, key, transition);
    onChangeTransitions({ ...transitions, transitions: own });
  }

  function chooseLook(index: number, look: Transition["look"]) {
    saveInto(editor.clips[index].key, { ...intoClips[index], look });
    watchInto(index);
  }

  function addSoundInto(index: number, sound: MixSoundName) {
    editor.addSound(sound, handoverStart(index));
  }

  const showInspector = $derived.by(() => {
    if (editor.selectedHandover) return handoverInspector;
    if (editor.selection?.kind === "start-screen") return startInspector;
    if (editor.selection?.kind === "end-screen") return endInspector;
    return null;
  });

  $effect(() => {
    if (quiet) untrack(() => editor.pause());
  });
</script>

{#snippet handoverInspector()}
  {@const clip = editor.selectedHandover}
  {#if clip}
    {@const index = editor.clips.findIndex(({ key }) => key === clip.key)}
    <MixHandoverInspector
      into={index === 0
        ? null
        : (songs.find((song) => song.youtubeId === clip.youtubeId)?.title ?? "Song")}
      transition={intoClips[index]}
      onChooseLook={(look) => chooseLook(index, look)}
      onPlay={() => watchInto(index)}
      onAddSound={(sound) => addSoundInto(index, sound)}
      onReset={index > 0 && transitions.transitions[clip.key]
        ? () => saveInto(clip.key, null)
        : undefined}
    />
  {/if}
{/snippet}

{#snippet startInspector()}
  <MixScreenInspector screen="start" {screens} onChange={onChangeScreens} />
{/snippet}

{#snippet endInspector()}
  <MixScreenInspector screen="end" {screens} onChange={onChangeScreens} />
{/snippet}

<div class="flex w-full flex-1 flex-col gap-3">
  <MixBeatsStatus {youtubeIds} />
  <MixTimeline
    {editor}
    {songs}
    waveforms={songAudioState.waveforms}
    beats={songAudioState.beats}
    transitions={intoClips}
    {screens}
    {showInspector}
    {quiet}
  >
    {#snippet preview()}
      {#if !quiet}<MixPreview {editor} entries={knownEntries} {transitions} {screens} />{/if}
    {/snippet}
  </MixTimeline>
</div>
