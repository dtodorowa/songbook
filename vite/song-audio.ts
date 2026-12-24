import { existsSync } from "node:fs";
import { readdir, readFile, rename, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import type { Plugin } from "vite";
import { peaksOf, PEAKS_PER_SECOND, SAMPLE_RATE } from "../src/lib/utils/audio-peaks";
import { fromThisMachine, send } from "./local-endpoint";
import { detectBeats } from "./song-beats";
import { downloaderInto, reasonFor, run, runYtDlp, YOUTUBE_ID } from "./youtube-download";

// Downloads the songs' audio for the mix timeline and serves it, with its waveform and beats.
// Dev server only, like the library file: see docs/mix-timeline.md.

export const AUDIO_ENDPOINT = "/api/audio";

const MAX_DECODED_BYTES = 512 * 1024 * 1024;

export function songAudio(folder: string, beatsPython: string): Plugin {
  const audioFile = (youtubeId: string) => path.join(folder, `${youtubeId}.m4a`);
  const waveformFile = (youtubeId: string) => path.join(folder, `${youtubeId}.json`);
  const beatsFile = (youtubeId: string) => path.join(folder, `${youtubeId}.beats.json`);

  async function downloadedIds(): Promise<string[]> {
    const names = await readdir(folder).catch(() => [] as string[]);
    return names.filter((name) => name.endsWith(".m4a")).map((name) => name.slice(0, -4));
  }

  async function writeWaveform(youtubeId: string, source: string) {
    const decode = ["-v", "error", "-i", source, "-ac", "1", "-ar", String(SAMPLE_RATE)];
    const { stdout } = await run("ffmpeg", [...decode, "-f", "s16le", "-"], {
      encoding: "buffer",
      maxBuffer: MAX_DECODED_BYTES,
    });
    const samples = new Int16Array(
      stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + (stdout.length & ~1))
    );
    const waveform = {
      seconds: samples.length / SAMPLE_RATE,
      peaksPerSecond: PEAKS_PER_SECOND,
      peaks: peaksOf(samples),
    };
    await writeFile(waveformFile(youtubeId), JSON.stringify(waveform));
  }

  const download = downloaderInto(folder, async (youtubeId, workspace) => {
    await runYtDlp(youtubeId, workspace, [
      "--format=bestaudio[ext=m4a]/bestaudio",
      "--extract-audio",
      "--audio-format=m4a",
    ]);
    const downloaded = path.join(workspace, "song.m4a");
    await writeWaveform(youtubeId, downloaded);
    await rename(downloaded, audioFile(youtubeId));
  });

  async function sendBeats(response: ServerResponse, youtubeId: string) {
    const file = beatsFile(youtubeId);
    if (!existsSync(file)) await detectBeats(beatsPython, audioFile(youtubeId), file);
    return sendFile(response, file, "application/json");
  }

  async function sendFile(response: ServerResponse, file: string, type: string) {
    const bytes = await readFile(file).catch(() => null);
    if (!bytes) return send(response, 404, { error: "Not downloaded yet." });
    response.setHeader("Content-Type", type);
    response.setHeader("Content-Length", bytes.length);
    response.end(bytes);
  }

  async function handle(request: IncomingMessage, response: ServerResponse) {
    if (!fromThisMachine(request)) return send(response, 403, { error: "Not from this machine." });
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    const [youtubeId, detail] = pathname.split("/").filter(Boolean);

    if (!youtubeId) return send(response, 200, { downloaded: await downloadedIds() });
    if (!YOUTUBE_ID.test(youtubeId)) return send(response, 400, { error: "Not a YouTube id." });

    if (request.method === "POST") {
      try {
        if (detail === "beats") return await sendBeats(response, youtubeId);
        await download(youtubeId);
        return send(response, 200, {});
      } catch (error) {
        return send(response, 502, { error: reasonFor(error) });
      }
    }
    if (detail === "waveform") {
      return sendFile(response, waveformFile(youtubeId), "application/json");
    }
    return sendFile(response, audioFile(youtubeId), "audio/mp4");
  }

  return {
    name: "songbook-song-audio",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(AUDIO_ENDPOINT, (request, response) => {
        handle(request, response).catch((error: Error) =>
          send(response, 500, { error: error.message })
        );
      });
    },
  };
}
