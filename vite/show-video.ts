import { spawn, type ChildProcess } from "node:child_process";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { text } from "node:stream/consumers";
import { pipeline } from "node:stream/promises";
import type { Plugin } from "vite";
import { openHiddenChrome, type HiddenChrome } from "./hidden-chrome";
import { fromThisMachine, send } from "./local-endpoint";
import { reasonFor } from "./youtube-download";

// Turns a setlist's whole karaoke show into one MP4, by playing it in a hidden Chrome
// and recording that. Dev server only: see docs/show-video.md.

const SHOW_VIDEO_ENDPOINT = "/api/show-video";
export const DEFAULT_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const WIDTH = 1920;
const HEIGHT = 1080;
const PAGE_READY_TIMEOUT_MS = 30_000;
/** Chrome's "sharing this tab" bar slides in and takes some height with it. */
const SHARING_BAR_MS = 1000;

const SETLIST_ID = /^[\w-]+$/;

type Status = "idle" | "recording" | "finishing" | "ready" | "failed";
type Job = {
  setlistId: string;
  status: Status;
  startedAt: number | null;
  error: string;
  cancelled: boolean;
  chrome: HiddenChrome | null;
  encoder: ChildProcess | null;
};

/** The page's own settings, such as Christmas mode, and no fullscreen to resize it. */
function preparePage(settings: Record<string, string>): string {
  return `
    delete Element.prototype.requestFullscreen;
    if (location.protocol === "http:") {
      for (const [key, value] of Object.entries(${JSON.stringify(settings)})) {
        localStorage.setItem(key, value);
      }
    }`;
}

export function showVideo(folder: string, chromeProgram: string): Plugin {
  const recordingFile = path.join(folder, "recording.mp4");
  const finishedFile = path.join(folder, "show.mp4");
  let job: Job | null = null;

  async function waitForPage(chrome: HiddenChrome) {
    const ready = await chrome.evaluate(`new Promise((resolve) => {
      const giveUpAt = Date.now() + ${PAGE_READY_TIMEOUT_MS};
      const look = () => {
        if (window.songbookRecorder) resolve(true);
        else if (Date.now() > giveUpAt) resolve(false);
        else setTimeout(look, 100);
      };
      look();
    })`);
    if (!ready) throw new Error("The setlist didn't open.");
  }

  /** Even frames and a smaller file, which is what phones and chat apps expect. */
  async function encode(current: Job) {
    const encoder = spawn(
      "ffmpeg",
      [
        ...["-v", "error", "-y", "-i", recordingFile],
        ...["-vf", `fps=30,scale=${WIDTH}:${HEIGHT}`],
        ...["-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p"],
        ...["-c:a", "copy", "-movflags", "+faststart", finishedFile],
      ],
      { stdio: ["ignore", "ignore", "pipe"] }
    );
    current.encoder = encoder;
    let problems = "";
    encoder.stderr.on("data", (chunk: Buffer) => (problems = (problems + chunk).slice(-2000)));
    const code = await new Promise<number | null>((resolve, reject) => {
      encoder.once("error", reject);
      encoder.once("exit", resolve);
    });
    if (code !== 0) throw new Error(problems.trim() || "The video couldn't be finished.");
  }

  async function make(current: Job, origin: string, settings: Record<string, string>) {
    let keepAwake: ChildProcess | null = null;
    try {
      await mkdir(folder, { recursive: true });
      await Promise.all([rm(recordingFile, { force: true }), rm(finishedFile, { force: true })]);
      if (process.platform === "darwin") {
        keepAwake = spawn("caffeinate", ["-i"], { stdio: "ignore" });
        keepAwake.once("error", () => {});
      }
      const chrome = await openHiddenChrome(chromeProgram);
      current.chrome = chrome;
      if (current.cancelled) return;
      await chrome.runFirst(preparePage(settings));
      await chrome.open(`${origin}/setlists/${current.setlistId}/record`);
      await waitForPage(chrome);
      await chrome.evaluate("window.songbookRecorder.capture()");
      await new Promise((resolve) => setTimeout(resolve, SHARING_BAR_MS));
      await chrome.resizePage(WIDTH, HEIGHT);
      current.startedAt = Date.now();
      await chrome.evaluate("window.songbookRecorder.record()");
      await chrome.close();
      current.status = "finishing";
      if (!current.cancelled) await encode(current);
      current.status = "ready";
    } catch (error) {
      current.status = "failed";
      current.error = reasonFor(error);
    } finally {
      keepAwake?.kill();
      await current.chrome?.close();
      await rm(recordingFile, { force: true });
      if (current.cancelled) await rm(finishedFile, { force: true });
      if (current.cancelled && job === current) job = null;
    }
  }

  function isBusy(): boolean {
    return job?.status === "recording" || job?.status === "finishing";
  }

  async function start(request: IncomingMessage, response: ServerResponse) {
    if (isBusy()) return send(response, 409, { error: "Another video is still being made." });
    const { setlistId, settings } = JSON.parse(await text(request));
    if (!SETLIST_ID.test(setlistId)) return send(response, 400, { error: "Not a setlist." });
    // Checked again, since reading the request let another one in.
    if (isBusy()) return send(response, 409, { error: "Another video is still being made." });
    job = {
      setlistId,
      status: "recording",
      startedAt: null,
      error: "",
      cancelled: false,
      chrome: null,
      encoder: null,
    };
    make(job, `http://${request.headers.host}`, settings);
    return send(response, 202, statusNow());
  }

  function statusNow() {
    if (!job) return { status: "idle", setlistId: null, seconds: 0, error: "" };
    const { status, setlistId, startedAt, error } = job;
    const seconds = startedAt == null ? 0 : (Date.now() - startedAt) / 1000;
    return { status, setlistId, seconds, error };
  }

  function cancel() {
    if (!job || !isBusy()) return;
    job.cancelled = true;
    job.encoder?.kill();
    job.chrome?.close();
  }

  /** The finished video, which is deleted here once the browser has all of it. */
  async function hand(response: ServerResponse) {
    const finished = job;
    const details = await stat(finishedFile).catch(() => null);
    if (finished?.status !== "ready" || !details) {
      return send(response, 404, { error: "There is no video to save." });
    }
    response.setHeader("Content-Type", "video/mp4");
    response.setHeader("Content-Length", details.size);
    try {
      await pipeline(createReadStream(finishedFile), response);
    } catch {
      return; // The download was stopped, so the video stays for another try.
    }
    await rm(finishedFile, { force: true });
    if (job === finished) job = null;
  }

  async function handle(request: IncomingMessage, response: ServerResponse) {
    if (!fromThisMachine(request)) return send(response, 403, { error: "Not from this machine." });
    const { pathname } = new URL(request.url ?? "/", "http://localhost");

    if (pathname === "/file") return hand(response);
    if (pathname === "/chunk" && request.method === "POST") {
      if (job?.status !== "recording") return send(response, 409, { error: "Not recording." });
      await pipeline(request, createWriteStream(recordingFile, { flags: "a" }));
      return send(response, 200, {});
    }
    if (request.method === "POST") return start(request, response);
    if (request.method === "DELETE") cancel();
    return send(response, 200, statusNow());
  }

  return {
    name: "songbook-show-video",
    apply: "serve",
    configureServer(server) {
      server.httpServer?.once("close", cancel);
      server.middlewares.use(SHOW_VIDEO_ENDPOINT, (request, response) => {
        handle(request, response).catch((error: Error) =>
          send(response, 500, { error: error.message })
        );
      });
    },
  };
}
