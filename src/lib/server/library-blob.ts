import { copy, del, get, list, put } from "@vercel/blob";
import { snapshotName, snapshotsToPrune } from "$lib/utils/library-snapshots";

// The deployed app's library file, kept in a private Vercel Blob store. Same shape
// and daily snapshots as the dev server's file on disk (vite/library-file.ts).

const LIBRARY_PATH = "songbook.json";
const SNAPSHOT_FOLDER = "snapshots/";

export const LIBRARY_DISPLAY_PATH = `Vercel Blob: ${LIBRARY_PATH}`;

export async function readLibraryText(): Promise<string | null> {
  const result = await get(LIBRARY_PATH, { access: "private", useCache: false });
  if (!result || result.statusCode !== 200) return null;
  return new Response(result.stream).text();
}

/** The day's first save copies the library as it stood, then old copies are pruned. */
async function snapshot() {
  const { blobs } = await list({ prefix: SNAPSHOT_FOLDER });
  const names = blobs.map((blob) => blob.pathname.slice(SNAPSHOT_FOLDER.length));
  const today = snapshotName(new Date());
  if (names.includes(today)) return;
  const current = await readLibraryText();
  if (current == null) return;
  await copy(LIBRARY_PATH, `${SNAPSHOT_FOLDER}${today}`, { access: "private" });
  const stale = snapshotsToPrune([...names, today]);
  if (stale.length > 0) await del(stale.map((name) => `${SNAPSHOT_FOLDER}${name}`));
}

export async function writeLibraryText(text: string): Promise<void> {
  await snapshot();
  await put(LIBRARY_PATH, text, {
    access: "private",
    allowOverwrite: true,
    addRandomSuffix: false,
    contentType: "application/json",
  });
}
