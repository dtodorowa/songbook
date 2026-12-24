import { dev } from "$app/environment";
import { z } from "zod";
import { youTubeThumbnail } from "$lib/utils/youtube-id";

const ENDPOINT = "/api/video";

const listSchema = z.object({ downloaded: z.array(z.string()) });

type DownloadState = { status: "waiting" | "downloading" } | { status: "failed"; reason: string };

export function savedVideoUrl(youtubeId: string): string {
  return `${ENDPOINT}/${youtubeId}`;
}

/** Which videos have a copy on this computer, so they play without internet. */
class OfflineVideosState {
  /** Whether a dev server is there to keep copies. The deployed app has none. */
  available = $state<"checking" | "yes" | "no">("checking");
  downloads = $state<Record<string, DownloadState>>({});
  private saved = $state.raw<ReadonlySet<string>>(new Set());
  private checked: Promise<void> | null = null;
  private queue: Promise<void> = Promise.resolve();

  /** Finds what is already saved. Safe to call again. */
  check(): Promise<void> {
    this.checked ??= this.findSaved();
    return this.checked;
  }

  has(youtubeId: string): boolean {
    return this.saved.has(youtubeId);
  }

  thumbnail(youtubeId: string): string {
    return this.has(youtubeId) ? `${savedVideoUrl(youtubeId)}/still` : youTubeThumbnail(youtubeId);
  }

  missing(youtubeIds: readonly string[]): string[] {
    return youtubeIds.filter((youtubeId) => !this.has(youtubeId));
  }

  isSaving(youtubeIds: readonly string[]): boolean {
    return youtubeIds.some((youtubeId) => {
      const status = this.downloads[youtubeId]?.status;
      return status === "waiting" || status === "downloading";
    });
  }

  /** Why the first of these that failed couldn't be saved, or null. */
  failureOf(youtubeIds: readonly string[]): string | null {
    for (const youtubeId of youtubeIds) {
      const download = this.downloads[youtubeId];
      if (download?.status === "failed") return download.reason;
    }
    return null;
  }

  /** Stops using a copy that won't play, until the app is opened again. */
  giveUpOn(youtubeId: string) {
    this.saved = new Set([...this.saved].filter((saved) => saved !== youtubeId));
  }

  /** Downloads one at a time, so a long library doesn't look like a bot to YouTube. */
  download(youtubeIds: readonly string[]): Promise<void> {
    for (const youtubeId of this.missing(youtubeIds)) {
      const current = this.downloads[youtubeId];
      if (current && current.status !== "failed") continue;
      this.downloads[youtubeId] = { status: "waiting" };
      this.queue = this.queue.then(() => this.fetchVideo(youtubeId));
    }
    return this.queue;
  }

  private async findSaved() {
    const list = dev
      ? await fetch(ENDPOINT)
          .then((response) => response.json())
          .then((body) => listSchema.parse(body))
          .catch(() => null)
      : null;
    this.available = list ? "yes" : "no";
    this.saved = new Set(list?.downloaded);
  }

  private async fetchVideo(youtubeId: string) {
    this.downloads[youtubeId] = { status: "downloading" };
    try {
      const response = await fetch(savedVideoUrl(youtubeId), { method: "POST" });
      if (!response.ok) throw new Error((await response.json()).error);
      this.saved = new Set([...this.saved, youtubeId]);
      delete this.downloads[youtubeId];
    } catch (error) {
      const reason = error instanceof Error ? error.message : "The download failed.";
      this.downloads[youtubeId] = { status: "failed", reason };
    }
  }
}

export const offlineVideos = new OfflineVideosState();
