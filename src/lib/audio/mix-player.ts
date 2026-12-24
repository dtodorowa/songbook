import { fadeInLevel, fadeOutLevel, levelCurve, steadyStretch } from "$lib/utils/mix-levels";
import { timelineLength, type PlacedClip, type PlacedSound } from "$lib/utils/mix-timeline";
import { fullRecordingFor, SOUND_SECONDS } from "./sound-clips";
import { loadSong } from "./song-buffers";
import { loadClipOfLength } from "./transition-sounds";
import { ensureContext } from "./whoosh";

// Plays a mix timeline. Every clip is handed to Web Audio ahead of time with the exact
// moment it starts, so joins land where they were drawn however busy the page is.

/** Handed over this far ahead: longer than a hidden tab's timers can be held up. */
const SCHEDULE_AHEAD_SECONDS = 8;
const LOAD_AHEAD_SECONDS = 30;
const TICK_MS = 100;
/** Softens the end of a sound that stops partway through its recording. */
const SOUND_END_FADE_SECONDS = 0.15;
/** Breathing room to set up the first clips before their moment comes. */
const START_DELAY_SECONDS = 0.05;
/** Two songs crossing are louder than one. This much headroom keeps them from distorting. */
const MASTER_LEVEL = 0.7;

export type MixTracks = { clips: readonly PlacedClip[]; sounds: readonly PlacedSound[] };

type Playing = { source: AudioBufferSourceNode; nodes: AudioNode[] };

export function createMixPlayer({ onEnd }: { onEnd: () => void }) {
  let tracks: MixTracks = { clips: [], sounds: [] };
  let output: GainNode | null = null;
  let scheduled = new Map<string, Playing>();
  let timer: ReturnType<typeof setInterval> | null = null;
  /** Where the audio clock stood at the timeline's zero. Null while not playing. */
  let zeroAt: number | null = null;
  /** Where it is paused, or while playing, where it started from. */
  let restingAt = 0;
  /** Goes up at every play and pause, so a slow load can tell it has been overtaken. */
  let attempt = 0;

  function position(): number {
    const audio = ensureContext();
    if (!audio || zeroAt == null) return restingAt;
    // What is coming out of the speakers now, which lags behind on Bluetooth.
    const heard = audio.currentTime - zeroAt - (audio.outputLatency || 0);
    return Math.max(restingAt, heard);
  }

  function start(
    audio: AudioContext,
    key: string,
    buffer: AudioBuffer,
    {
      when,
      from,
      length,
      gains,
      repeatEvery,
    }: {
      when: number;
      from: number;
      length: number;
      gains: GainNode[];
      /** Seconds into the buffer to go back to its start, for a sound longer than its recording. */
      repeatEvery?: number;
    }
  ) {
    if (!output) return;
    const source = audio.createBufferSource();
    source.buffer = buffer;
    if (repeatEvery) {
      source.loop = true;
      source.loopEnd = repeatEvery;
    }
    const chain = [source, ...gains, output];
    chain.slice(1).forEach((node, index) => chain[index].connect(node));
    source.start(when, from, length);
    scheduled.set(key, { source, nodes: [source, ...gains] });
  }

  function startClip(audio: AudioContext, zero: number, clip: PlacedClip, buffer: AudioBuffer) {
    const when = Math.max(audio.currentTime, zero + restingAt, zero + clip.at);
    const into = when - zero - clip.at;
    if (into >= clip.length) return;
    const steady = steadyStretch(clip);
    // The fades get a gain each, since one can't hold two curves that touch.
    const rise = audio.createGain();
    if (into < steady.from) {
      const curve = levelCurve((moment) => fadeInLevel(clip, moment), into, steady.from);
      rise.gain.setValueCurveAtTime(curve, when, steady.from - into);
    }
    const fall = audio.createGain();
    const fallFrom = Math.max(into, steady.to);
    const curve = levelCurve((moment) => fadeOutLevel(clip, moment), fallFrom, clip.length);
    fall.gain.setValueCurveAtTime(curve, zero + clip.at + fallFrom, clip.length - fallFrom);
    const volume = audio.createGain();
    volume.gain.value = clip.volume;
    start(audio, `clip:${clip.key}`, buffer, {
      when,
      from: clip.start + into,
      length: clip.length - into,
      gains: [rise, fall, volume],
    });
  }

  function startSound(audio: AudioContext, zero: number, sound: PlacedSound, buffer: AudioBuffer) {
    const when = Math.max(audio.currentTime, zero + restingAt, zero + sound.at);
    const into = when - zero - sound.at;
    if (into >= sound.length) return;
    const full = fullRecordingFor(sound.sound, sound.length);
    const recording = Math.min(full?.seconds ?? SOUND_SECONDS[sound.sound], buffer.duration);
    const volume = audio.createGain();
    volume.gain.value = sound.volume;
    if (sound.length !== recording) {
      const end = zero + sound.at + sound.length;
      const fade = Math.min(SOUND_END_FADE_SECONDS, sound.length / 2);
      volume.gain.setValueAtTime(sound.volume, Math.max(when, end - fade));
      volume.gain.linearRampToValueAtTime(0, end);
    }
    start(audio, `sound:${sound.id}`, buffer, {
      when,
      from: into % recording,
      length: sound.length - into,
      gains: [volume],
      repeatEvery: sound.length > recording ? recording : undefined,
    });
  }

  function tick() {
    const audio = ensureContext();
    if (!audio || zeroAt == null) return;
    const zero = zeroAt;
    const now = audio.currentTime - zero;
    const current = attempt;

    for (const clip of tracks.clips) {
      if (clip.at + clip.length <= now || clip.at > now + LOAD_AHEAD_SECONDS) continue;
      const key = `clip:${clip.key}`;
      if (scheduled.has(key)) continue;
      const song = loadSong(audio, clip.youtubeId);
      if (clip.at > now + SCHEDULE_AHEAD_SECONDS) continue;
      song
        .then((buffer) => {
          if (current === attempt && !scheduled.has(key)) startClip(audio, zero, clip, buffer);
        })
        .catch(() => {});
    }
    for (const sound of tracks.sounds) {
      const key = `sound:${sound.id}`;
      if (sound.at + sound.length <= now || sound.at > now + SCHEDULE_AHEAD_SECONDS) continue;
      if (scheduled.has(key)) continue;
      loadClipOfLength(audio, sound.sound, sound.length).then((buffer) => {
        if (!buffer || current !== attempt || scheduled.has(key)) return;
        startSound(audio, zero, sound, buffer);
      });
    }

    if (position() >= timelineLength(tracks.clips, tracks.sounds)) {
      pause();
      onEnd();
    }
  }

  function silence() {
    for (const { source, nodes } of scheduled.values()) {
      source.stop();
      nodes.forEach((node) => node.disconnect());
    }
    scheduled = new Map();
    output?.disconnect();
    output = null;
  }

  function pause() {
    restingAt = position();
    attempt++;
    zeroAt = null;
    if (timer) clearInterval(timer);
    timer = null;
    silence();
  }

  /** Loads the songs heard at this moment, so playing from it starts at once. */
  async function load(at: number) {
    const audio = ensureContext();
    if (!audio) return;
    const sounding = tracks.clips.filter((clip) => clip.at <= at + 1 && clip.at + clip.length > at);
    await Promise.all(sounding.map((clip) => loadSong(audio, clip.youtubeId).catch(() => null)));
  }

  /** Resolves once it is playing, which waits for the songs at that moment to load. */
  async function play(from = restingAt) {
    const audio = ensureContext();
    if (!audio) return;
    pause();
    restingAt = from;
    const current = attempt;
    // Only from here: a context made outside a click stays suspended until one.
    await Promise.all([audio.resume(), load(from)]);
    if (current !== attempt) return;
    output = audio.createGain();
    output.gain.value = MASTER_LEVEL;
    output.connect(audio.destination);
    zeroAt = audio.currentTime + START_DELAY_SECONDS - from;
    timer = setInterval(tick, TICK_MS);
    tick();
  }

  return {
    position,
    load,
    play,
    pause,
    /** Move without starting. */
    rest(at: number) {
      pause();
      restingAt = at;
    },
    /** Swaps in an edited timeline, carrying on from the same moment if it was playing. */
    setTracks(next: MixTracks) {
      tracks = next;
      if (zeroAt != null) play(position());
    },
    get playing() {
      return zeroAt != null;
    },
  };
}

export type MixPlayer = ReturnType<typeof createMixPlayer>;
