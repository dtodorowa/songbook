import { json, type RequestHandler } from "@sveltejs/kit";
import { readLibrary, redisConfigured } from "$lib/server/library-redis";
import { parseBackup } from "$lib/utils/backup";
import { sharedShowFrom } from "$lib/utils/shared-show";

// The one part of the library anyone can read without the passphrase: a setlist its owner
// shared. Read only, and never cached, so it closes the moment sharing stops.

const NO_STORE = { "Cache-Control": "no-store" };

export const GET: RequestHandler = async ({ params }) => {
  const text = redisConfigured() ? (await readLibrary()).text : null;
  const parsed = parseBackup(text ?? "");
  const show = parsed.ok ? sharedShowFrom(parsed, params.id ?? "") : null;
  if (!show) return json({ error: "Nothing is shared here." }, { status: 404, headers: NO_STORE });
  return json(show, { headers: NO_STORE });
};
