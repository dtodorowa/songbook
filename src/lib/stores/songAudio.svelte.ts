import { z } from "zod";
import type { SongBeats } from "$lib/utils/mix-beats";

const ENDPOINT = "/api/audio";

const listSchema = z.object({ downloaded: z.array(z.string()) });
const waveformSchema = z.object({
  seconds: z.number(),
  peaksPerSecond: z.number(),
  peaks: z.array(z.number()),
});

const beatsSchema = z.object({ beats: z.array(z.number()), downbeats: z.array(z.number()) });

export type Waveform = z.infer<typeof waveformSchema>;

type DownloadState = { status: "waiting" | "downloading" } | { status: "failed"; reason: string };

export function songAudioUrl(youtubeId: string): string {
  return `${ENDPOINT}/${youtubeId}`;
}

/** Which songs have their audio on this computer, with their waveforms and beats. */
class SongAudioState {
  /** Whether a dev server is there to download songs. The deployed app has none. */
  available = $state<"checking" | "yes" | "no">("checking");
  waveforms = $state.raw<Record<string, Waveform>>({});
  downloads = $state<Record<string, DownloadState>>({});
  beats = $state.raw<Record<string, SongBeats>>({});
  /** Why a song's beats couldn't be found, per YouTube id. */
  beatFailures = $state<Record<string, string>>({});
  findingBeats = $state(false);
  private checked: Promise<void> | null = null;
  private queue: Promise<void> = Promise.resolve();

  /** Finds what is already downloaded. Safe to call again. */
  check(): Promise<void> {
    this.checked ??= this.findDownloaded();
    return this.checked;
  }

  readonly lengths = $derived(
    Object.fromEntries(Object.entries(this.waveforms).map(([id, { seconds }]) => [id, seconds]))
  );

  missing(youtubeIds: readonly string[]): string[] {
    return [...new Set(youtubeIds)].filter((youtubeId) => !(youtubeId in this.waveforms));
  }

  /** Downloads one at a time, so a long setlist doesn't look like a bot to YouTube. */
  download(youtubeIds: readonly string[]): Promise<void> {
    for (const youtubeId of this.missing(youtubeIds)) {
      const current = this.downloads[youtubeId];
      if (current && current.status !== "failed") continue;
      this.downloads[youtubeId] = { status: "waiting" };
      this.queue = this.queue.then(() => this.fetchSong(youtubeId));
    }
    return this.queue;
  }

  missingBeats(youtubeIds: readonly string[]): string[] {
    return [...new Set(youtubeIds)].filter((youtubeId) => !(youtubeId in this.beats));
  }

  /** One at a time, since each one runs the beat model. Songs done before come straight back. */
  async findBeats(youtubeIds: readonly string[]) {
    if (this.findingBeats) return;
    this.findingBeats = true;
    for (const youtubeId of this.missingBeats(youtubeIds)) await this.fetchBeats(youtubeId);
    this.findingBeats = false;
  }

  private async fetchBeats(youtubeId: string) {
    delete this.beatFailures[youtubeId];
    try {
      const response = await fetch(`${songAudioUrl(youtubeId)}/beats`, { method: "POST" });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error);
      this.beats = { ...this.beats, [youtubeId]: beatsSchema.parse(body) };
    } catch (error) {
      this.beatFailures[youtubeId] = error instanceof Error ? error.message : "Try again.";
    }
  }

  private async findDownloaded() {
    const list = await fetch(ENDPOINT)
      .then((response) => response.json())
      .then((body) => listSchema.parse(body))
      .catch(() => null);
    this.available = list ? "yes" : "no";
    await Promise.all((list?.downloaded ?? []).map((id) => this.readWaveform(id).catch(() => {})));
  }

  private async readWaveform(youtubeId: string) {
    const response = await fetch(`${songAudioUrl(youtubeId)}/waveform`);
    const waveform = waveformSchema.parse(await response.json());
    this.waveforms = { ...this.waveforms, [youtubeId]: waveform };
  }

  private async fetchSong(youtubeId: string) {
    this.downloads[youtubeId] = { status: "downloading" };
    try {
      const response = await fetch(songAudioUrl(youtubeId), { method: "POST" });
      if (!response.ok) throw new Error((await response.json()).error);
      await this.readWaveform(youtubeId);
      delete this.downloads[youtubeId];
    } catch (error) {
      const reason = error instanceof Error ? error.message : "The download failed.";
      this.downloads[youtubeId] = { status: "failed", reason };
    }
  }
}

export const songAudioState = new SongAudioState();
