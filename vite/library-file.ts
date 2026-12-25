import { copyFile, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import type { IncomingMessage, ServerResponse } from "node:http";
import { homedir } from "node:os";
import path from "node:path";
import type { Plugin } from "vite";
import { parseBackup } from "../src/lib/utils/backup";
import { snapshotName, snapshotsToPrune } from "../src/lib/utils/library-snapshots";
import { sharedShowFrom } from "../src/lib/utils/shared-show";
import { fromThisMachine, send } from "./local-endpoint";

// Serves the library file on disk to the app, so songs live in the project folder
// rather than in one browser. Dev server only: the static build has no endpoint
// and the app falls back to IndexedDB alone. Why this exists: docs/library-file.md.

export const LIBRARY_ENDPOINT = "/api/library";
const SHARED_ENDPOINT = "/api/shared";

async function readBody(request: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

async function readIfExists(file: string): Promise<string | null> {
  try {
    return await readFile(file, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

/** The day's first save copies the file as it stood, then old copies are pruned. */
async function snapshot(file: string) {
  const folder = path.join(path.dirname(file), "snapshots");
  const target = path.join(folder, snapshotName(new Date()));
  if ((await readIfExists(target)) != null || (await readIfExists(file)) == null) return;
  await mkdir(folder, { recursive: true });
  await copyFile(file, target);
  const stale = snapshotsToPrune(await readdir(folder));
  await Promise.all(stale.map((name) => rm(path.join(folder, name))));
}

/** Write beside the file and rename over it, so a crash mid-write never leaves half a library. */
async function writeAtomically(file: string, text: string) {
  await mkdir(path.dirname(file), { recursive: true });
  const temporary = `${file}.tmp`;
  await writeFile(temporary, text, "utf8");
  await rename(temporary, file);
}

/** Relative inside the project, otherwise absolute with the home folder as ~. */
function displayPathOf(file: string): string {
  const relative = path.relative(process.cwd(), file);
  if (relative && !relative.startsWith("..") && !path.isAbsolute(relative)) return relative;
  const home = homedir();
  return file.startsWith(home) ? `~${file.slice(home.length)}` : file;
}

export function libraryFile(file: string): Plugin {
  const displayPath = displayPathOf(file);

  async function handle(request: IncomingMessage, response: ServerResponse) {
    if (!fromThisMachine(request)) return send(response, 403, { error: "Not from this machine." });

    if (request.method === "GET") {
      const text = await readIfExists(file);
      if (text == null) return send(response, 200, { path: displayPath, library: null });
      const parsed = parseBackup(text);
      if (!parsed.ok) return send(response, 500, { path: displayPath, error: parsed.error });
      return send(response, 200, { path: displayPath, library: parsed });
    }

    if (request.method === "PUT") {
      const text = await readBody(request);
      const parsed = parseBackup(text);
      if (!parsed.ok) return send(response, 400, { error: parsed.error });
      await snapshot(file);
      await writeAtomically(file, `${JSON.stringify(JSON.parse(text), null, 2)}\n`);
      return send(response, 200, { path: displayPath });
    }

    send(response, 405, { error: "Use GET or PUT." });
  }

  async function handleShared(request: IncomingMessage, response: ServerResponse) {
    const parsed = parseBackup((await readIfExists(file)) ?? "");
    const setlistId = (request.url ?? "").split("?")[0].slice(1);
    const show = parsed.ok ? sharedShowFrom(parsed, setlistId) : null;
    if (!show) return send(response, 404, { error: "Nothing is shared here." });
    send(response, 200, show);
  }

  return {
    name: "songbook-library-file",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(LIBRARY_ENDPOINT, (request, response) => {
        handle(request, response).catch((error: Error) =>
          send(response, 500, { error: error.message })
        );
      });
      server.middlewares.use(SHARED_ENDPOINT, (request, response) => {
        handleShared(request, response).catch((error: Error) =>
          send(response, 500, { error: error.message })
        );
      });
    },
  };
}
