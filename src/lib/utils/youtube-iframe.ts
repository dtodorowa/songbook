const RETRY_MS = 2000;

/** A failed load (a network blip) is tried again, or every player would wait on it forever. */
function injectApiScript() {
  const script = document.createElement("script");
  script.src = "https://www.youtube.com/iframe_api";
  script.dataset.ytApi = "1";
  script.onerror = () => {
    setTimeout(() => {
      script.remove();
      injectApiScript();
    }, RETRY_MS);
  };
  document.head.appendChild(script);
}

/**
 * Load the YouTube IFrame Player API and resolve once `window.YT` is ready.
 *
 * The API is a global singleton delivered by a `<script>` tag: the tag is
 * injected once, and YouTube calls `window.onYouTubeIframeAPIReady` when the
 * `YT` namespace (its `Player` constructor + `PlayerState` enum) is available.
 * Resolves immediately if the API is already loaded. Chains any existing
 * `onYouTubeIframeAPIReady` so multiple players can share one script load.
 *
 * Replaces the per-component `loadYTAPI(): Promise<any>` copies.
 */
export function loadYouTubeIframeAPI(): Promise<typeof YT> {
  return new Promise((resolve) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prev?.();
      // YouTube guarantees `window.YT` is populated before this fires.
      resolve(window.YT as typeof YT);
    };
    if (!document.querySelector("script[data-yt-api]")) {
      injectApiScript();
    }
  });
}

/**
 * Whether two videos can be crossfaded here. iPhones and iPads ignore volume changes
 * from a page, so the silent run-in of a mix would play out loud.
 */
export function canMixVideos(): boolean {
  const { userAgent, maxTouchPoints } = navigator;
  const isTouchMac = userAgent.includes("Macintosh") && maxTouchPoints > 1;
  return !isTouchMac && !/iPhone|iPad|iPod/.test(userAgent);
}
