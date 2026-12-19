import path from "node:path";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { libraryFile } from "./vite/library-file";

// SONGBOOK_LIBRARY_FILE moves the library, e.g. into iCloud Drive or a private repo.
const LIBRARY_FILE = path.resolve(process.env.SONGBOOK_LIBRARY_FILE ?? "library/songbook.json");

export default defineConfig({
  plugins: [tailwindcss(), sveltekit(), libraryFile(LIBRARY_FILE)],
  server: { host: "localhost", port: 5196 },
});
