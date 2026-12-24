import { loadYouTubeIframeAPI } from "./youtube-iframe";

// The one player the app talks to, whether the picture comes from YouTube or from a
// copy on this computer.

/** The parts of YouTube's player the app uses. A saved video gets the same ones. */
export type VideoPlayer = Pick<
  YT.Player,
  "playVideo" | "pauseVideo" | "getCurrentTime" | "getDuration" | "destroy"
> & {
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  setVolume: (volume: number) => void;
  loadVideoById: (video: { videoId: string; startSeconds: number }) => void;
};

/** YouTube's own numbers for the states the app cares about. */
export const PLAYER_STATE = { ended: 0, playing: 1, paused: 2 } as const;

export type PlayerOptions = {
  youtubeId: string;
  start: number;
  hideCaptions: boolean;
  onReady: () => void;
  onStateChange: (state: number) => void;
};

export async function openYouTubePlayer(
  mount: HTMLElement,
  { youtubeId, start, hideCaptions, onReady, onStateChange }: PlayerOptions
): Promise<VideoPlayer | null> {
  const api = await loadYouTubeIframeAPI();
  if (!mount.isConnected) return null;
  return new api.Player(mount, {
    height: "100%",
    width: "100%",
    videoId: youtubeId,
    playerVars: {
      controls: 1,
      rel: 0,
      playsinline: 1,
      iv_load_policy: 3,
      start: Math.floor(start),
      ...(hideCaptions ? { cc_load_policy: 0 as YT.ClosedCaptionsLoadPolicy } : {}),
    },
    events: { onReady, onStateChange: ({ data }) => onStateChange(data) },
  });
}

/** Plays a saved copy in a plain video element, behind the same controls. */
export function openSavedPlayer(
  mount: HTMLElement,
  urlOf: (youtubeId: string) => string,
  { youtubeId, start, onReady, onStateChange, onError }: PlayerOptions & { onError: () => void }
): VideoPlayer {
  const video = document.createElement("video");
  video.controls = true;
  video.playsInline = true;
  video.preload = "auto";
  video.className = "h-full w-full";

  const listeners = new AbortController();
  const { signal } = listeners;
  video.addEventListener("loadedmetadata", onReady, { signal, once: true });
  video.addEventListener("playing", () => onStateChange(PLAYER_STATE.playing), { signal });
  video.addEventListener("pause", () => onStateChange(PLAYER_STATE.paused), { signal });
  video.addEventListener("ended", () => onStateChange(PLAYER_STATE.ended), { signal });
  video.addEventListener("error", onError, { signal });

  function open(nextId: string, startSeconds: number) {
    video.src = urlOf(nextId);
    video.currentTime = startSeconds;
  }
  open(youtubeId, start);
  mount.replaceChildren(video);

  // Rejects when a pause or another video cuts it off, which is what was asked for.
  const play = () => void video.play().catch(() => {});

  return {
    playVideo: play,
    pauseVideo: () => video.pause(),
    getCurrentTime: () => video.currentTime,
    getDuration: () => video.duration || 0,
    seekTo: (seconds) => {
      video.currentTime = seconds;
    },
    setPlaybackRate: (rate) => {
      video.playbackRate = rate;
    },
    setVolume: (volume) => {
      video.volume = Math.min(100, Math.max(0, volume)) / 100;
    },
    loadVideoById: ({ videoId, startSeconds }) => {
      open(videoId, startSeconds);
      play();
    },
    destroy: () => {
      listeners.abort();
      video.pause();
      // An element left with a source keeps its download going.
      video.removeAttribute("src");
      video.load();
      video.remove();
    },
  };
}
