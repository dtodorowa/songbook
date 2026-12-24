import { createReadStream } from "node:fs";
import { readdir, rename, stat } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import type { Plugin } from "vite";
import { parseByteRange } from "../src/lib/utils/byte-range";
import { fromThisMachine, send } from "./local-endpoint";
import { downloaderInto, reasonFor, runYtDlp, YOUTUBE_ID } from "./youtube-download";

// Keeps copies of the videos so the app can sing without internet, and serves them.
// Dev server only, like the library file: see docs/offline-videos.md.

const VIDEO_ENDPOINT = "/api/video";

export function songVideo(folder: string): Plugin {
  const videoFile = (youtubeId: string) => path.join(folder, `${youtubeId}.mp4`);
  const stillFile = (youtubeId: string) => path.join(folder, `${youtubeId}.jpg`);

  const download = downloaderInto(folder, async (youtubeId, workspace) => {
    await runYtDlp(youtubeId, workspace, [
      "--format-sort=res:1080,vcodec:h264,acodec:aac",
      "--merge-output-format=mp4",
      "--remux-video=mp4",
      "--write-thumbnail",
      "--convert-thumbnails=jpg",
    ]);
    await rename(path.join(workspace, "song.jpg"), stillFile(youtubeId));
    // Last, because the video being there is what marks the download as done.
    await rename(path.join(workspace, "song.mp4"), videoFile(youtubeId));
  });

  async function downloadedIds(): Promise<string[]> {
    const names = await readdir(folder).catch(() => [] as string[]);
    return names.filter((name) => name.endsWith(".mp4")).map((name) => name.slice(0, -4));
  }

  async function sendFile(
    request: IncomingMessage,
    response: ServerResponse,
    file: string,
    type: string
  ) {
    const details = await stat(file).catch(() => null);
    if (!details) return send(response, 404, { error: "Not downloaded yet." });

    const range = parseByteRange(request.headers.range, details.size);
    response.setHeader("Accept-Ranges", "bytes");
    if (range === "unsatisfiable") {
      response.setHeader("Content-Range", `bytes */${details.size}`);
      return send(response, 416, { error: "Past the end of the file." });
    }
    const { start, end } = range ?? { start: 0, end: details.size - 1 };
    response.statusCode = range ? 206 : 200;
    if (range) response.setHeader("Content-Range", `bytes ${start}-${end}/${details.size}`);
    response.setHeader("Content-Type", type);
    response.setHeader("Content-Length", end - start + 1);
    // Seeking drops the request halfway, which is no failure.
    await pipeline(createReadStream(file, { start, end }), response).catch(() => {});
  }

  async function handle(request: IncomingMessage, response: ServerResponse) {
    if (!fromThisMachine(request)) return send(response, 403, { error: "Not from this machine." });
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    const [youtubeId, detail] = pathname.split("/").filter(Boolean);

    if (!youtubeId) return send(response, 200, { downloaded: await downloadedIds() });
    if (!YOUTUBE_ID.test(youtubeId)) return send(response, 400, { error: "Not a YouTube id." });

    if (request.method === "POST") {
      try {
        await download(youtubeId);
        return send(response, 200, {});
      } catch (error) {
        return send(response, 502, { error: reasonFor(error) });
      }
    }
    if (detail === "still") return sendFile(request, response, stillFile(youtubeId), "image/jpeg");
    return sendFile(request, response, videoFile(youtubeId), "video/mp4");
  }

  return {
    name: "songbook-song-video",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(VIDEO_ENDPOINT, (request, response) => {
        handle(request, response).catch((error: Error) =>
          send(response, 500, { error: error.message })
        );
      });
    },
  };
}
