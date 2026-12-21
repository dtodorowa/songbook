import { json, type RequestHandler } from "@sveltejs/kit";
import { env } from "$env/dynamic/private";
import { LIBRARY_DISPLAY_PATH, readLibraryText, writeLibraryText } from "$lib/server/library-blob";
import { passphraseMatches } from "$lib/server/passphrase";
import { parseBackup } from "$lib/utils/backup";

// The deployed twin of the dev server's /api/library (vite/library-file.ts): the
// same GET and PUT, backed by Vercel Blob and locked behind SONGBOOK_PASSPHRASE.

const NO_STORE = { "Cache-Control": "no-store" };

function refuse(request: Request): Response | null {
  const expected = env.SONGBOOK_PASSPHRASE;
  if (!expected) return json({ error: "SONGBOOK_PASSPHRASE isn't set on the server." }, { status: 500 });
  if (!passphraseMatches(request.headers.get("authorization"), expected)) {
    return json({ error: "Wrong passphrase." }, { status: 401, headers: NO_STORE });
  }
  return null;
}

export const GET: RequestHandler = async ({ request }) => {
  const refusal = refuse(request);
  if (refusal) return refusal;
  const text = await readLibraryText();
  if (text == null) return json({ path: LIBRARY_DISPLAY_PATH, library: null }, { headers: NO_STORE });
  const parsed = parseBackup(text);
  if (!parsed.ok) return json({ path: LIBRARY_DISPLAY_PATH, error: parsed.error }, { status: 500 });
  return json({ path: LIBRARY_DISPLAY_PATH, library: parsed }, { headers: NO_STORE });
};

export const PUT: RequestHandler = async ({ request }) => {
  const refusal = refuse(request);
  if (refusal) return refusal;
  const text = await request.text();
  const parsed = parseBackup(text);
  if (!parsed.ok) return json({ error: parsed.error }, { status: 400 });
  await writeLibraryText(`${JSON.stringify(JSON.parse(text), null, 2)}\n`);
  return json({ path: LIBRARY_DISPLAY_PATH }, { headers: NO_STORE });
};
