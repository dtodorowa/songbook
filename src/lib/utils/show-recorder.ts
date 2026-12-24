// Records the page it runs in, for the hidden Chrome that makes a setlist's video.
// It sends the recording to the dev server as it goes, so a long show never has to fit
// in memory.

const CHUNK_ENDPOINT = "/api/show-video/chunk";
const CHUNK_MS = 1000;
const TYPE = "video/mp4;codecs=avc1.640028,mp4a.40.2";

/** What the hidden Chrome calls: `capture` first, then `record` once the size is right. */
export type ShowRecorder = { capture: () => Promise<void>; record: () => Promise<void> };

declare global {
  interface Window {
    songbookRecorder?: ShowRecorder;
  }
}

export function createShowRecorder(playShow: () => Promise<void>): ShowRecorder {
  let stream: MediaStream | null = null;

  async function capture() {
    const options = {
      preferCurrentTab: true,
      video: { width: 1920, height: 1080, frameRate: 30, cursor: "never" },
      // Voice call clean-up is on by default and would silence the music.
      audio: {
        channelCount: 2,
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        suppressLocalAudioPlayback: true,
      },
    };
    stream = await navigator.mediaDevices.getDisplayMedia(options);
  }

  async function record() {
    if (!stream) throw new Error("Nothing is being captured.");
    const recorder = new MediaRecorder(stream, {
      mimeType: TYPE,
      videoBitsPerSecond: 12_000_000,
      audioBitsPerSecond: 192_000,
    });
    // One after another, because the file is these pieces joined in order.
    let sending: Promise<void> = Promise.resolve();
    recorder.ondataavailable = ({ data }) => {
      sending = sending.then(async () => {
        if (!data.size) return;
        const response = await fetch(CHUNK_ENDPOINT, { method: "POST", body: data });
        if (!response.ok) throw new Error("The recording couldn't be saved.");
      });
      sending.catch(() => {});
    };
    recorder.start(CHUNK_MS);
    await playShow();
    await new Promise((resolve) => {
      recorder.onstop = resolve;
      recorder.stop();
    });
    await sending;
  }

  return { capture, record };
}
