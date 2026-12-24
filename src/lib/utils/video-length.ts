import { loadYouTubeIframeAPI } from "./youtube-iframe";

const GIVE_UP_MS = 15_000;

/** Seconds per YouTube id. */
export type VideoLengths = Readonly<Record<string, number>>;

function isLength(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

/** Reads the remembered lengths back, dropping anything that isn't one. */
export function parseVideoLengths(stored: string | null): Record<string, number> {
  try {
    const parsed: unknown = JSON.parse(stored ?? "{}");
    if (typeof parsed !== "object" || parsed == null) return {};
    return Object.fromEntries(
      Object.entries(parsed).filter((pair): pair is [string, number] => isLength(pair[1]))
    );
  } catch {
    return {};
  }
}

/** How long a video saved on this computer is. Null when it can't be read. */
export function fetchSavedLength(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => resolve(isLength(video.duration) ? video.duration : null);
    video.onerror = () => resolve(null);
    video.src = url;
  });
}

/**
 * How long a video is, asked of a hidden player that never plays. YouTube has no
 * other way to find out without an API key. Null when the video can't be opened.
 */
export async function fetchVideoLength(youtubeId: string): Promise<number | null> {
  const api = await loadYouTubeIframeAPI();
  const holder = document.createElement("div");
  holder.style.cssText = "position:fixed;left:-9999px;width:200px;height:200px";
  holder.setAttribute("aria-hidden", "true");
  holder.inert = true;
  const mount = document.createElement("div");
  holder.append(mount);
  document.body.append(holder);

  let player: YT.Player | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<number | null>((resolve) => {
      timer = setTimeout(() => resolve(null), GIVE_UP_MS);
      player = new api.Player(mount, {
        videoId: youtubeId,
        events: {
          onReady: ({ target }) => {
            const seconds = target.getDuration();
            resolve(isLength(seconds) ? seconds : null);
          },
          onError: () => resolve(null),
        },
      });
    });
  } finally {
    clearTimeout(timer);
    player?.destroy();
    holder.remove();
  }
}
