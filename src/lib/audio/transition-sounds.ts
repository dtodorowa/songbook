// The sounds a setlist can play on the cut between songs. Most are short CC0
// recordings from freesound.org (see static/sounds/CREDITS.md). The synthesized
// versions below stay as the fallback while a clip loads or if it fails to.

import type { MixSoundName } from "$lib/data/mix";
import type { TransitionSound } from "$lib/data/transition";
import { fullRecordingFor, SOUND_CLIPS } from "./sound-clips";
import { ensureContext, playWhoosh } from "./whoosh";

type Wave = OscillatorType;

/** A pitched note with a quick attack and an exponential tail. */
function tone(
  audio: AudioContext,
  output: AudioNode,
  {
    frequency,
    to,
    start,
    length,
    wave = "sine",
    level = 0.2,
    attack = 0.01,
  }: {
    frequency: number;
    to?: number;
    start: number;
    length: number;
    wave?: Wave;
    level?: number;
    attack?: number;
  }
): OscillatorNode {
  const oscillator = audio.createOscillator();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (to) oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(level, start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain).connect(output);
  oscillator.start(start);
  oscillator.stop(start + length + 0.05);
  return oscillator;
}

/** A burst of filtered white noise: hats, snares, cymbals, jingles. */
function noise(
  audio: AudioContext,
  output: AudioNode,
  {
    start,
    length,
    filter = "highpass",
    frequency = 5000,
    level = 0.2,
  }: {
    start: number;
    length: number;
    filter?: BiquadFilterType;
    frequency?: number;
    level?: number;
  }
) {
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const shaping = audio.createBiquadFilter();
  shaping.type = filter;
  shaping.frequency.value = frequency;
  const gain = audio.createGain();
  gain.gain.setValueAtTime(level, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  source.connect(shaping).connect(gain).connect(output);
  source.start(start);
}

function sleighBells(audio: AudioContext, out: AudioNode, now: number) {
  for (let shake = 0; shake < 12; shake++) {
    const start = now + shake * 0.11 + (shake % 2) * 0.02;
    const level = shake < 9 ? 0.12 : (0.12 * (12 - shake)) / 3;
    noise(audio, out, { start, length: 0.08, frequency: 7000, level: level * 0.8 });
    for (const partial of [2637, 3136, 3951, 4699]) {
      tone(audio, out, {
        frequency: partial * (0.98 + Math.random() * 0.04),
        start,
        length: 0.18,
        level: level * 0.25,
        attack: 0.002,
      });
    }
  }
}

function sparkleChime(audio: AudioContext, out: AudioNode, now: number) {
  const notes = [1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637, 3136, 3520, 4186, 4699];
  notes.forEach((frequency, index) => {
    const start = now + index * 0.05;
    tone(audio, out, { frequency, start, length: 0.6, wave: "triangle", level: 0.09 });
    tone(audio, out, { frequency: frequency * 2.01, start, length: 0.3, level: 0.03 });
  });
  noise(audio, out, { start: now, length: 1, frequency: 9000, level: 0.03 });
}

/** A jolly low "ho": a buzzy voice pushed through two vowel-ish formants. */
function hoHoHo(audio: AudioContext, out: AudioNode, now: number) {
  [0, 0.34, 0.68].forEach((offset, index) => {
    const start = now + offset;
    const length = index === 2 ? 0.55 : 0.28;
    const voice = audio.createOscillator();
    voice.type = "sawtooth";
    voice.frequency.setValueAtTime(118, start);
    voice.frequency.exponentialRampToValueAtTime(index === 2 ? 82 : 98, start + length);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.5, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    for (const [frequency, q] of [
      [450, 6],
      [800, 8],
    ]) {
      const formant = audio.createBiquadFilter();
      formant.type = "bandpass";
      formant.frequency.value = frequency;
      formant.Q.value = q;
      voice.connect(formant).connect(gain);
    }
    gain.connect(out);
    noise(audio, out, { start, length: 0.06, filter: "bandpass", frequency: 1200, level: 0.08 });
    voice.start(start);
    voice.stop(start + length + 0.05);
  });
}

function drumroll(audio: AudioContext, out: AudioNode, now: number) {
  const hits = 24;
  for (let hit = 0; hit < hits; hit++) {
    const level = 0.05 + (hit / hits) * 0.2;
    noise(audio, out, {
      start: now + hit * 0.045,
      length: 0.06,
      filter: "bandpass",
      frequency: 2200,
      level,
    });
  }
  const crash = now + hits * 0.045 + 0.04;
  noise(audio, out, { start: crash, length: 1.5, frequency: 4500, level: 0.35 });
  tone(audio, out, { frequency: 120, to: 40, start: crash, length: 0.4, level: 0.6 });
}

function slideWhistle(audio: AudioContext, out: AudioNode, now: number) {
  const whistle = audio.createOscillator();
  whistle.type = "sine";
  whistle.frequency.setValueAtTime(500, now);
  whistle.frequency.exponentialRampToValueAtTime(2200, now + 0.45);
  whistle.frequency.exponentialRampToValueAtTime(380, now + 1.05);
  const wobble = audio.createOscillator();
  wobble.frequency.value = 7;
  const wobbleDepth = audio.createGain();
  wobbleDepth.gain.value = 25;
  wobble.connect(wobbleDepth).connect(whistle.frequency);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.18, now + 0.05);
  gain.gain.setValueAtTime(0.18, now + 0.95);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
  whistle.connect(gain).connect(out);
  for (const node of [whistle, wobble]) {
    node.start(now);
    node.stop(now + 1.15);
  }
}

function boing(audio: AudioContext, out: AudioNode, now: number) {
  const spring = audio.createOscillator();
  spring.type = "triangle";
  spring.frequency.setValueAtTime(110, now);
  spring.frequency.exponentialRampToValueAtTime(330, now + 0.5);
  const wobble = audio.createOscillator();
  wobble.frequency.value = 16;
  const wobbleDepth = audio.createGain();
  wobbleDepth.gain.setValueAtTime(90, now);
  wobbleDepth.gain.exponentialRampToValueAtTime(1, now + 0.7);
  wobble.connect(wobbleDepth).connect(spring.frequency);
  const gain = audio.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.35, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
  spring.connect(gain).connect(out);
  for (const node of [spring, wobble]) {
    node.start(now);
    node.stop(now + 0.8);
  }
}

const SOUNDS: Record<
  Exclude<TransitionSound, "none" | "whoosh">,
  (audio: AudioContext, out: AudioNode, now: number) => void
> = {
  "sleigh-bells": sleighBells,
  "sparkle-chime": sparkleChime,
  "magical-elf": sparkleChime,
  "ho-ho-ho": hoHoHo,
  drumroll,
  "slide-whistle": slideWhistle,
  boing,
};

function synthesize(audio: AudioContext, out: AudioNode, sound: Exclude<TransitionSound, "none">) {
  if (sound === "whoosh") {
    playWhoosh();
    return;
  }
  const master = audio.createGain();
  master.gain.value = 0.9;
  master.connect(out);
  SOUNDS[sound](audio, master, audio.currentTime + 0.02);
}

const clips = new Map<string, Promise<AudioBuffer | null>>();

/** A sound's recording, or null when it has none or it failed to load. */
export function loadClip(audio: AudioContext, sound: TransitionSound): Promise<AudioBuffer | null> {
  const file = SOUND_CLIPS[sound];
  return file ? loadFile(audio, file) : Promise.resolve(null);
}

/** What a sound of this length plays: more of the original when its short cut runs out. */
export async function loadClipOfLength(
  audio: AudioContext,
  sound: MixSoundName,
  length: number
): Promise<AudioBuffer | null> {
  const full = fullRecordingFor(sound, length);
  return (full && (await loadFile(audio, full.file))) ?? loadClip(audio, sound);
}

function loadFile(audio: AudioContext, file: string): Promise<AudioBuffer | null> {
  let clip = clips.get(file);
  if (!clip) {
    clip = fetch(file)
      .then((response) => (response.ok ? response.arrayBuffer() : Promise.reject()))
      .then((bytes) => audio.decodeAudioData(bytes))
      .catch(() => null);
    clips.set(file, clip);
  }
  return clip;
}

/** Starts fetching every recorded clip, so the first cut doesn't wait on the network. */
export function preloadTransitionSounds(): void {
  const audio = ensureContext();
  if (!audio) return;
  for (const sound of Object.keys(SOUND_CLIPS) as TransitionSound[]) loadClip(audio, sound);
}

/** A sound that is playing, so it can be faded away before its clip runs out. */
export type PlayingSound = { fadeOut: (seconds: number) => void };

const SILENT: PlayingSound = { fadeOut: () => {} };

/** Plays a handover sound. Prime the audio from a click first (primeWhoosh). */
export function playTransitionSound(sound: TransitionSound): PlayingSound {
  if (sound === "none") return SILENT;
  const audio = ensureContext();
  if (!audio) return SILENT;
  if (audio.state === "suspended") audio.resume().catch(() => {});
  const volume = audio.createGain();
  volume.connect(audio.destination);
  loadClip(audio, sound).then((buffer) => {
    if (!buffer) {
      synthesize(audio, volume, sound);
      return;
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(volume);
    source.start();
  });
  return {
    fadeOut(seconds) {
      const now = audio.currentTime;
      volume.gain.cancelScheduledValues(now);
      volume.gain.setValueAtTime(volume.gain.value, now);
      volume.gain.linearRampToValueAtTime(0, now + seconds);
    },
  };
}
