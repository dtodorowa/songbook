import path from "node:path";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import { libraryFile } from "./vite/library-file";
import { songAudio } from "./vite/song-audio";
import { DEFAULT_CHROME, showVideo } from "./vite/show-video";
import { DEFAULT_BEATS_PYTHON } from "./vite/song-beats";
import { songVideo } from "./vite/song-video";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // With Upstash set up (vercel env pull), dev shares the deployed library through the
  // server route. Without it, the library is a file on disk.
  const sharesUpstash = Boolean(env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL);
  // SONGBOOK_LIBRARY_FILE moves the file, e.g. into iCloud Drive or a private repo.
  const libraryFilePath = path.resolve(env.SONGBOOK_LIBRARY_FILE ?? "library/songbook.json");

  return {
    plugins: [
      tailwindcss(),
      sveltekit(),
      songAudio(
        path.join(path.dirname(libraryFilePath), "audio"),
        env.SONGBOOK_BEATS_PYTHON ?? DEFAULT_BEATS_PYTHON
      ),
      songVideo(path.join(path.dirname(libraryFilePath), "videos")),
      showVideo(
        path.join(path.dirname(libraryFilePath), "shows"),
        env.SONGBOOK_CHROME ?? DEFAULT_CHROME
      ),
      ...(sharesUpstash ? [] : [libraryFile(libraryFilePath)]),
    ],
    server: { host: "localhost", port: 5196 },
  };
});
