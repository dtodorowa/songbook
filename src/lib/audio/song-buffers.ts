import { songAudioUrl } from "$lib/stores/songAudio.svelte";

// Decoded songs, ready to play from any sample. One takes around 80 MB, so only the
// last few used are kept.

const KEPT_SONGS = 6;
const buffers = new Map<string, Promise<AudioBuffer>>();

async function decode(audio: AudioContext, youtubeId: string): Promise<AudioBuffer> {
  const response = await fetch(songAudioUrl(youtubeId));
  if (!response.ok) throw new Error(`No audio for ${youtubeId}`);
  return audio.decodeAudioData(await response.arrayBuffer());
}

export function loadSong(audio: AudioContext, youtubeId: string): Promise<AudioBuffer> {
  const song = buffers.get(youtubeId) ?? decode(audio, youtubeId);
  // Put back at the end, which makes the first key the one unused the longest.
  buffers.delete(youtubeId);
  buffers.set(youtubeId, song);
  song.catch(() => buffers.delete(youtubeId));
  if (buffers.size > KEPT_SONGS) buffers.delete([...buffers.keys()][0]);
  return song;
}
