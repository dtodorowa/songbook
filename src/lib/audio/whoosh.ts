// The whoosh that covers the cut between two setlist songs, ported from tandabase.
// Synthesized with Web Audio, so there is no asset to load. Browsers start an
// AudioContext suspended, so the run primes it from the click that starts it and
// later whooshes can play without a gesture of their own.

let context: AudioContext | null = null;

/** The one AudioContext every synthesized sound in the app shares. */
export function ensureContext(): AudioContext | null {
  if (typeof window === "undefined" || !window.AudioContext) return null;
  context ??= new AudioContext();
  return context;
}

/** Call from inside a user gesture, e.g. the Sing click. Safe to call repeatedly. */
export function primeWhoosh(): void {
  const audio = ensureContext();
  if (audio?.state === "suspended") audio.resume().catch(() => {});
}

/** Air rushing past, then a short low thump as the next song lands. */
export function playWhoosh(): void {
  const audio = ensureContext();
  if (!audio) return;
  if (audio.state === "suspended") audio.resume().catch(() => {});

  const now = audio.currentTime;
  const whooshEnd = now + 0.32;

  const noise = audio.createBuffer(1, Math.ceil(audio.sampleRate * 0.4), audio.sampleRate);
  const samples = noise.getChannelData(0);
  for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
  const air = audio.createBufferSource();
  air.buffer = noise;

  const filter = audio.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(350, now);
  filter.frequency.exponentialRampToValueAtTime(4000, whooshEnd);

  const airGain = audio.createGain();
  airGain.gain.setValueAtTime(0.0001, now);
  airGain.gain.exponentialRampToValueAtTime(0.3, now + 0.24);
  airGain.gain.exponentialRampToValueAtTime(0.0001, whooshEnd + 0.05);

  const thump = audio.createOscillator();
  thump.type = "sine";
  thump.frequency.setValueAtTime(110, whooshEnd - 0.04);
  thump.frequency.exponentialRampToValueAtTime(45, whooshEnd + 0.2);
  const thumpGain = audio.createGain();
  thumpGain.gain.setValueAtTime(0.0001, now);
  thumpGain.gain.setValueAtTime(0.0001, whooshEnd - 0.04);
  thumpGain.gain.exponentialRampToValueAtTime(0.45, whooshEnd);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, whooshEnd + 0.2);

  air.connect(filter);
  filter.connect(airGain);
  airGain.connect(audio.destination);
  thump.connect(thumpGain);
  thumpGain.connect(audio.destination);

  air.start(now);
  air.stop(whooshEnd + 0.08);
  thump.start(now);
  thump.stop(whooshEnd + 0.25);
  thump.onended = () => {
    for (const node of [air, filter, airGain, thump, thumpGain]) node.disconnect();
  };
}
