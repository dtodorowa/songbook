import { browser } from "$app/environment";
import { offlineVideos, savedVideoUrl } from "$lib/stores/offlineVideos.svelte";
import { fetchSavedLength, fetchVideoLength, parseVideoLengths } from "$lib/utils/video-length";

const STORAGE_KEY = "video-lengths";

/** How long videos are, looked up once each and remembered per device. */
class VideoLengthsState {
  // Read right away: a page asks for lengths before the layout's onMount could load them.
  byId = $state(parseVideoLengths(browser ? localStorage.getItem(STORAGE_KEY) : null));
  private requested = new Set<string>();
  /** One lookup at a time, so a long setlist doesn't open a player per song at once. */
  private queue: Promise<void> = Promise.resolve();

  request(youtubeIds: readonly string[]) {
    for (const youtubeId of youtubeIds) {
      if (youtubeId in this.byId || this.requested.has(youtubeId)) continue;
      this.requested.add(youtubeId);
      this.queue = this.queue.then(() => this.lookUp(youtubeId));
    }
  }

  private async lookUp(youtubeId: string) {
    await offlineVideos.check();
    const length = offlineVideos.has(youtubeId)
      ? fetchSavedLength(savedVideoUrl(youtubeId))
      : fetchVideoLength(youtubeId);
    const seconds = await length.catch(() => null);
    this.requested.delete(youtubeId);
    if (seconds == null) return;
    this.byId[youtubeId] = seconds;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.byId));
  }
}

export const videoLengthsState = new VideoLengthsState();
