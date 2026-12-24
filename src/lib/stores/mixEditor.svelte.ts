import { onDestroy } from "svelte";
import { createMixPlayer } from "$lib/audio/mix-player";
import { longestSeconds, SOUND_SECONDS } from "$lib/audio/sound-clips";
import type { MixSoundName } from "$lib/data/mix";
import {
  addSound,
  changeSound,
  moveClip,
  moveSound,
  removeClip,
  removeSound,
  setClipVolume,
  setFade,
  setFadeMiddle,
  setFirstLine,
  setSoundLength,
  setSoundVolume,
  snapTo,
  splitClip,
  trimEnd,
  trimStart,
  wholeRepeats,
} from "$lib/utils/mix-edit";
import {
  beatMatchedStarts,
  beatsApart,
  onTimeline,
  splitPoint,
  type SongBeats,
} from "$lib/utils/mix-beats";
import { EVEN_MIDDLE } from "$lib/utils/mix-levels";
import {
  placeClips,
  placeSounds,
  timelineLength,
  type PlacedClip,
  type Timeline,
} from "$lib/utils/mix-timeline";
import type { EndScreenMoment } from "$lib/utils/mix-screens";

const MAX_UNDO_STEPS = 100;
/** How much of the song before a join is played when hearing it. */
const JOIN_RUN_UP_SECONDS = 4;

/** A handover goes by the clip it leads into. */
export type Selection =
  | { kind: "clip"; key: string }
  | { kind: "sound"; id: string }
  | { kind: "handover"; key: string }
  | { kind: "start-screen" }
  | { kind: "end-screen" };

type Input = {
  initial: Timeline;
  onSave: (timeline: Timeline) => void;
  /** The entry key for the second half of a clip cut in two. */
  splitKeyFor: (key: string) => string;
  /** A recording's beats, once they have been found. */
  beatsOf: (youtubeId: string) => SongBeats | undefined;
  /** When the end screen comes up over these clips, and the sound it opens with. */
  endScreenOf: (clips: readonly PlacedClip[], length: number) => EndScreenMoment;
};

/**
 * The timeline being edited: its undo history, what's selected, and playback. A drag
 * shows as a preview worked out from where it began, and lands as one step to undo.
 * Call during component init; playback stops with the component.
 */
export function createMixEditor({ initial, onSave, splitKeyFor, beatsOf, endScreenOf }: Input) {
  let timeline = $state.raw(initial);
  let preview = $state.raw<Timeline | null>(null);
  let undoSteps = $state.raw<Timeline[]>([]);
  let redoSteps = $state.raw<Timeline[]>([]);
  let selection = $state.raw<Selection | null>(null);
  let snapsToBeats = $state(true);
  let playing = $state(false);
  let time = $state(0);
  let jumps = $state(0);
  let frame = 0;

  const shown = $derived(preview ?? timeline);
  const clips = $derived(placeClips(shown.clips));
  const sounds = $derived(placeSounds(shown.sounds, clips));
  const length = $derived(timelineLength(clips, sounds));
  const endScreen = $derived(endScreenOf(clips, length));
  const settledLength = $derived.by(() => {
    const placed = placeClips(timeline.clips);
    return timelineLength(placed, placeSounds(timeline.sounds, placed));
  });
  const selectedClip = $derived.by(() => {
    if (selection?.kind !== "clip") return null;
    const { key } = selection;
    return clips.find((clip) => clip.key === key) ?? null;
  });
  const selectedSound = $derived.by(() => {
    if (selection?.kind !== "sound") return null;
    const { id } = selection;
    return sounds.find((sound) => sound.id === id) ?? null;
  });

  const selectedHandover = $derived.by(() => {
    if (selection?.kind !== "handover") return null;
    const { key } = selection;
    return clips.find((clip) => clip.key === key) ?? null;
  });

  const player = createMixPlayer({ onEnd: stop });
  player.setTracks(tracksOf(initial));

  /** The beats an edit can catch on: the ones drawn at this zoom. */
  function catchingBeats(youtubeId: string, snapReach: number): readonly number[] {
    if (!snapsToBeats || snapReach === 0) return [];
    return beatsApart(beatsOf(youtubeId), snapReach);
  }

  function placedSounds(source: Timeline) {
    return placeSounds(source.sounds, placeClips(source.clips));
  }

  /** What is heard: the mix, then the end screen's sound, which isn't part of the mix. */
  function tracksOf(source: Timeline) {
    const placed = placeClips(source.clips);
    const effects = placeSounds(source.sounds, placed);
    const { sound } = endScreenOf(placed, timelineLength(placed, effects));
    return { clips: placed, sounds: sound ? [...effects, sound] : effects };
  }

  function show(next: Timeline) {
    timeline = next;
    preview = null;
    player.setTracks(tracksOf(next));
    onSave(next);
  }

  function commit(next: Timeline) {
    if (next === timeline) return;
    undoSteps = [...undoSteps, timeline].slice(-MAX_UNDO_STEPS);
    redoSteps = [];
    show(next);
  }

  function follow() {
    time = player.position();
    frame = requestAnimationFrame(follow);
  }

  function stop() {
    cancelAnimationFrame(frame);
    player.pause();
    playing = false;
    time = player.position();
  }

  async function play(from = time) {
    jumps += 1;
    playing = true;
    cancelAnimationFrame(frame);
    // Playing from the very end would stop again at once.
    const start = from >= length - 0.1 ? 0 : from;
    time = start;
    follow();
    // The end screen's sound can have changed since the last edit.
    player.setTracks(tracksOf(timeline));
    await player.play(start);
  }

  function seek(seconds: number) {
    const target = Math.max(0, Math.min(length, seconds));
    if (playing) {
      play(target);
      return;
    }
    player.rest(target);
    time = target;
  }

  onDestroy(stop);

  return {
    get clips() {
      return clips;
    },
    get sounds() {
      return sounds;
    },
    get length() {
      return length;
    },
    /** The length without the drag in progress, so the zoom holds still under it. */
    get settledLength() {
      return settledLength;
    },
    get endScreen() {
      return endScreen;
    },
    get selection() {
      return selection;
    },
    get canRemove() {
      return selectedSound != null || (selectedClip != null && clips.length > 1);
    },
    get selectedClip() {
      return selectedClip;
    },
    get selectedSound() {
      return selectedSound;
    },
    /** The clip the selected handover leads into. */
    get selectedHandover() {
      return selectedHandover;
    },
    get snapsToBeats() {
      return snapsToBeats;
    },
    toggleSnapsToBeats() {
      snapsToBeats = !snapsToBeats;
    },
    get playing() {
      return playing;
    },
    get time() {
      return time;
    },
    /** Goes up each time playback starts somewhere, for what follows it to line up again. */
    get jumps() {
      return jumps;
    },
    get canUndo() {
      return undoSteps.length > 0;
    },
    get canRedo() {
      return redoSteps.length > 0;
    },
    select(next: Selection | null) {
      selection = next;
    },
    play,
    pause: stop,
    seek,
    togglePlay() {
      if (playing) stop();
      else play();
    },
    /** Play from a little before a clip comes in, to hear how it joins. */
    hearJoin(key: string) {
      const clip = clips.find((candidate) => candidate.key === key);
      if (clip) play(Math.max(0, clip.at - JOIN_RUN_UP_SECONDS));
    },

    /**
     * Slide a clip, catching on the end of the one before it, on the playhead, and where
     * the two songs' beats line up.
     */
    dragClip(key: string, seconds: number, snapReach: number) {
      const placed = placeClips(timeline.clips);
      const index = placed.findIndex((clip) => clip.key === key);
      if (index < 0) return;
      const clip = placed[index];
      const { at } = clip;
      const targets = [time];
      if (index === 0) {
        targets.push(0);
      } else {
        const previous = placed[index - 1];
        const previousBeats = catchingBeats(previous.youtubeId, snapReach);
        const beats = catchingBeats(clip.youtubeId, snapReach);
        targets.push(previous.at + previous.length);
        targets.push(...beatMatchedStarts(previous, previousBeats, clip, beats));
      }
      preview = moveClip(timeline, key, snapTo(at + seconds, targets, snapReach) - at);
    },
    dragEdge(key: string, edge: "start" | "end", seconds: number, snapReach: number) {
      const clip = placeClips(timeline.clips).find((candidate) => candidate.key === key);
      if (!clip) return;
      const at = edge === "start" ? clip.at : clip.at + clip.length;
      const beats = onTimeline(clip, catchingBeats(clip.youtubeId, snapReach));
      const moved = snapTo(at + seconds, [...beats, time], snapReach) - at;
      preview = (edge === "start" ? trimStart : trimEnd)(timeline, key, moved);
    },
    dragFade(key: string, edge: "fadeIn" | "fadeOut", seconds: number) {
      const clip = timeline.clips.find((candidate) => candidate.key === key);
      if (!clip) return;
      const longer = edge === "fadeIn" ? seconds : -seconds;
      preview = setFade(timeline, key, edge, clip[edge] + longer);
    },
    /** Bend a fade: louder or quieter at its halfway mark. */
    dragFadeMiddle(key: string, edge: "fadeIn" | "fadeOut", louder: number) {
      const clip = timeline.clips.find((candidate) => candidate.key === key);
      if (!clip) return;
      const middle = clip[`${edge}Middle`] ?? EVEN_MIDDLE;
      preview = setFadeMiddle(timeline, key, edge, middle + louder);
    },
    evenOutFade(key: string, edge: "fadeIn" | "fadeOut") {
      commit(setFadeMiddle(timeline, key, edge, undefined));
    },
    dragSound(id: string, seconds: number, snapReach: number) {
      const sound = placedSounds(timeline).find((candidate) => candidate.id === id);
      if (!sound) return;
      const starts = placeClips(timeline.clips).map((clip) => clip.at);
      const target = snapTo(sound.at + seconds, [...starts, time], snapReach);
      preview = moveSound(timeline, id, target - sound.at);
    },
    /** Make a sound longer or shorter, catching where its recording ends, on the songs and the playhead. */
    dragSoundEnd(id: string, seconds: number, snapReach: number) {
      const sound = placedSounds(timeline).find((candidate) => candidate.id === id);
      if (!sound) return;
      const wanted = sound.length + seconds;
      const edges = placeClips(timeline.clips).flatMap((clip) => [clip.at, clip.at + clip.length]);
      const targets = [
        SOUND_SECONDS[sound.sound],
        wholeRepeats(wanted, longestSeconds(sound.sound)),
        ...[...edges, time].map((moment) => moment - sound.at),
      ];
      preview = setSoundLength(timeline, id, snapTo(wanted, targets, snapReach));
    },
    previewVolume(volume: number) {
      if (selection?.kind === "clip") preview = setClipVolume(timeline, selection.key, volume);
      else if (selection?.kind === "sound")
        preview = setSoundVolume(timeline, selection.id, volume);
    },
    /** Set how long the selected clip's fade is. Like a drag, it lands on drop. */
    previewFade(edge: "fadeIn" | "fadeOut", seconds: number) {
      if (selection?.kind === "clip") preview = setFade(timeline, selection.key, edge, seconds);
    },
    setFirstLine(key: string, at: number | undefined) {
      commit(setFirstLine(timeline, key, at));
    },
    /** Lands whatever is being dragged. */
    drop() {
      if (preview) commit(preview);
    },
    cancelDrag() {
      preview = null;
    },

    /** Cuts at the playhead, or on the beat nearest to it. */
    split() {
      const under = selectedClip ?? clips.findLast((clip) => clip.at <= time);
      if (!under) return;
      const newKey = splitKeyFor(under.key);
      const at = snapsToBeats ? splitPoint(under, beatsOf(under.youtubeId), time) : time;
      const cut = splitClip(timeline, under.key, at, newKey);
      if (!cut) return;
      commit(cut);
      selection = { kind: "clip", key: newKey };
    },
    removeSelected() {
      if (selection?.kind === "sound") {
        commit(removeSound(timeline, selection.id));
      } else if (selection?.kind === "clip" && clips.length > 1) {
        // A setlist with nothing in it has no timeline to come back to.
        commit(removeClip(timeline, selection.key));
      } else {
        return;
      }
      selection = null;
    },
    changeSound(id: string, sound: MixSoundName) {
      commit(changeSound(timeline, id, sound));
    },
    /** At the playhead, unless told where. */
    addSound(sound: MixSoundName, at = time) {
      const id = crypto.randomUUID();
      commit(addSound(timeline, sound, at, id));
      selection = { kind: "sound", id };
    },
    undo() {
      const previous = undoSteps.at(-1);
      if (!previous) return;
      undoSteps = undoSteps.slice(0, -1);
      redoSteps = [...redoSteps, timeline];
      show(previous);
    },
    redo() {
      const next = redoSteps.at(-1);
      if (!next) return;
      redoSteps = redoSteps.slice(0, -1);
      undoSteps = [...undoSteps, timeline];
      show(next);
    },
  };
}

export type MixEditor = ReturnType<typeof createMixEditor>;
