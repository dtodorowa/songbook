import { json, type RequestHandler } from "@sveltejs/kit";
import { env } from "$env/dynamic/private";
import { revisionFromIfMatch } from "$lib/server/if-match";
import {
  LIBRARY_DISPLAY_PATH,
  readLibrary,
  readRevision,
  redisConfigured,
  writeLibrary,
} from "$lib/server/library-redis";
import { passphraseMatches } from "$lib/server/passphrase";
import { parseBackup } from "$lib/utils/backup";

// The shared library in Upstash Redis, locked behind SONGBOOK_PASSPHRASE. In dev
// without Upstash set up, the Vite plugin (vite/library-file.ts) answers instead.

const NO_STORE = { "Cache-Control": "no-store" };

function refuse(request: Request): Response | null {
  const expected = env.SONGBOOK_PASSPHRASE;
  if (!expected || !redisConfigured()) {
    return json(
      { error: "The server needs SONGBOOK_PASSPHRASE and an Upstash Redis store." },
      { status: 500 }
    );
  }
  if (!passphraseMatches(request.headers.get("authorization"), expected)) {
    return json({ error: "Wrong passphrase." }, { status: 401, headers: NO_STORE });
  }
  return null;
}

async function currentLibrary(status = 200): Promise<Response> {
  const { revision, text } = await readLibrary();
  if (text == null) {
    return json(
      { path: LIBRARY_DISPLAY_PATH, revision, library: null },
      { status, headers: NO_STORE }
    );
  }
  const parsed = parseBackup(text);
  if (!parsed.ok) return json({ path: LIBRARY_DISPLAY_PATH, error: parsed.error }, { status: 500 });
  return json(
    { path: LIBRARY_DISPLAY_PATH, revision, library: parsed },
    { status, headers: NO_STORE }
  );
}

/** `?since=N` answers with just the revision when nothing changed, so polling stays cheap. */
export const GET: RequestHandler = async ({ request, url }) => {
  const refusal = refuse(request);
  if (refusal) return refusal;
  const since = url.searchParams.get("since");
  if (since != null) {
    const revision = await readRevision();
    if (String(revision) === since) {
      return json({ path: LIBRARY_DISPLAY_PATH, revision, unchanged: true }, { headers: NO_STORE });
    }
  }
  return currentLibrary();
};

/** A save carries the revision it was based on; a stale one gets 409 and the latest library. */
export const PUT: RequestHandler = async ({ request }) => {
  const refusal = refuse(request);
  if (refusal) return refusal;
  const text = await request.text();
  const parsed = parseBackup(text);
  if (!parsed.ok) return json({ error: parsed.error }, { status: 400 });
  const baseRevision = revisionFromIfMatch(request.headers.get("if-match"));
  const revision = await writeLibrary(JSON.stringify(JSON.parse(text)), baseRevision);
  if (revision == null) return currentLibrary(409);
  return json({ path: LIBRARY_DISPLAY_PATH, revision }, { headers: NO_STORE });
};
