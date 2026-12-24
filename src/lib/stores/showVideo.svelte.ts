import { dev } from "$app/environment";
import { z } from "zod";
import { offlineVideos } from "./offlineVideos.svelte";

const ENDPOINT = "/api/show-video";
const POLL_MS = 1000;
/** Tells this browser's library that a save is pending, which is no business of the recording's. */
const NOT_COPIED = "songbook:library-unsaved";

const statusSchema = z.object({
  status: z.enum(["idle", "recording", "finishing", "ready", "failed"]),
  setlistId: z.string().nullable(),
  seconds: z.number(),
  error: z.string(),
});
type ShowVideoStatus = z.infer<typeof statusSchema>;

const IDLE: ShowVideoStatus = { status: "idle", setlistId: null, seconds: 0, error: "" };

async function ask(init?: RequestInit): Promise<ShowVideoStatus> {
  const response = await fetch(ENDPOINT, init);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error);
  return statusSchema.parse(body);
}

/** What this browser is set to, such as Christmas mode, so the video looks the same. */
function browserSettings(): Record<string, string> {
  return Object.fromEntries(Object.entries(localStorage).filter(([key]) => key !== NOT_COPIED));
}

/** The one video being made of a setlist's show. The dev server makes it in the background. */
class ShowVideoState {
  available = $state(false);
  current = $state.raw<ShowVideoStatus>(IDLE);
  readonly busy = $derived(
    this.current.status === "recording" || this.current.status === "finishing"
  );
  /** The setlist whose songs are being saved, ahead of recording it. */
  preparing = $state<string | null>(null);
  /** Set in the tab that asked, which is the one that saves the file when it's done. */
  private fileName: string | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** Picks up a video already being made, say after a reload. */
  async check() {
    if (!dev) return;
    try {
      this.follow(await ask());
      this.available = true;
    } catch {
      this.available = false;
    }
  }

  /** Saves the songs' videos first, so the recording can't catch YouTube loading. */
  async prepareAndMake(setlistId: string, fileName: string, youtubeIds: readonly string[]) {
    this.preparing = setlistId;
    try {
      await offlineVideos.download(youtubeIds);
    } finally {
      this.preparing = null;
    }
    await this.make(setlistId, fileName);
  }

  async make(setlistId: string, fileName: string) {
    if (this.busy) return;
    this.fileName = fileName;
    this.current = { ...IDLE, status: "recording", setlistId };
    try {
      const body = JSON.stringify({ setlistId, settings: browserSettings() });
      this.follow(await ask({ method: "POST", body }));
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Try again.";
      this.current = { ...IDLE, status: "failed", setlistId, error: reason };
    }
  }

  async cancel() {
    this.fileName = null;
    await ask({ method: "DELETE" }).catch(() => {});
  }

  save(fileName: string) {
    const link = document.createElement("a");
    link.href = `${ENDPOINT}/file`;
    link.download = fileName;
    link.click();
    this.fileName = null;
    this.current = IDLE;
  }

  private follow(status: ShowVideoStatus) {
    this.current = status;
    clearTimeout(this.timer);
    if (this.busy) {
      this.timer = setTimeout(() => {
        ask()
          .then((next) => this.follow(next))
          .catch(() => {
            this.current = { ...status, status: "failed", error: "The dev server stopped." };
          });
      }, POLL_MS);
    } else if (status.status === "ready" && this.fileName) {
      this.save(this.fileName);
    }
  }
}

export const showVideoState = new ShowVideoState();
