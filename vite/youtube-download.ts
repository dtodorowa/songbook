import { execFile } from "node:child_process";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";

// What the audio and the video downloads share.

export const run = promisify(execFile);
export const YOUTUBE_ID = /^[\w-]{11}$/;

/** What went wrong, in words for the app rather than a stack trace. */
export function reasonFor(error: unknown): string {
  const { code, stderr, path: program } = error as NodeJS.ErrnoException & { stderr?: string };
  if (code === "ENOENT" && program) {
    return `${program} isn't installed. Run: brew install yt-dlp ffmpeg`;
  }
  const lastLine = String(stderr ?? "")
    .split("\n")
    .filter((line) => /^\w*Error\b/i.test(line))
    .at(-1);
  return lastLine ?? (error as Error).message;
}

/** Runs yt-dlp for one video, writing `song.<extension>` files into the workspace. */
export async function runYtDlp(youtubeId: string, workspace: string, options: readonly string[]) {
  await run("yt-dlp", [
    ...options,
    "--no-playlist",
    `--output=${path.join(workspace, "song.%(ext)s")}`,
    "--",
    `https://www.youtube.com/watch?v=${youtubeId}`,
  ]);
}

/**
 * Downloads each video once however often it's asked for. The work happens in a folder
 * of its own, so a download cut short never looks finished.
 */
export function downloaderInto(
  folder: string,
  download: (youtubeId: string, workspace: string) => Promise<void>
): (youtubeId: string) => Promise<void> {
  const downloads = new Map<string, Promise<void>>();

  async function start(youtubeId: string) {
    await mkdir(folder, { recursive: true });
    const workspace = await mkdtemp(path.join(folder, ".download-"));
    try {
      await download(youtubeId, workspace);
    } finally {
      await rm(workspace, { recursive: true, force: true });
    }
  }

  return (youtubeId) => {
    const running = downloads.get(youtubeId);
    if (running) return running;
    const started = start(youtubeId).finally(() => downloads.delete(youtubeId));
    downloads.set(youtubeId, started);
    return started;
  };
}
