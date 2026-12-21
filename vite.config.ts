import path from "node:path";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, loadEnv } from "vite";
import { libraryFile } from "./vite/library-file";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // With Upstash set up (vercel env pull), dev shares the deployed library through the
  // server route. Without it, the library is a file on disk.
  const sharesUpstash = Boolean(env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL);
  // SONGBOOK_LIBRARY_FILE moves the file, e.g. into iCloud Drive or a private repo.
  const libraryFilePath = path.resolve(env.SONGBOOK_LIBRARY_FILE ?? "library/songbook.json");

  return {
    plugins: [tailwindcss(), sveltekit(), ...(sharesUpstash ? [] : [libraryFile(libraryFilePath)])],
    server: { host: "localhost", port: 5196 },
  };
});
