import { Redis } from "@upstash/redis";
import { env } from "$env/dynamic/private";

// The shared library, kept in Upstash Redis so every device and the dev server read
// and write one copy. A revision number counts the saves, so a device can ask "has
// anything changed?" cheaply and a save based on an old copy is refused, not lost.

export const LIBRARY_DISPLAY_PATH = "Upstash Redis";

const LIBRARY_KEY = "songbook:library";
const REVISION_KEY = "songbook:revision";
const SNAPSHOT_PREFIX = "songbook:snapshot:";
const SNAPSHOT_SECONDS = 30 * 24 * 60 * 60;

// One round trip, run atomically: refuse a stale save, keep the day's first copy as
// a snapshot, write, and bump the revision. Returns -1 when the save was stale.
const SAVE_SCRIPT = `
local revision = tonumber(redis.call('GET', KEYS[2]) or '0')
if ARGV[1] ~= '' and tonumber(ARGV[1]) ~= revision then return -1 end
local previous = redis.call('GET', KEYS[1])
if previous then redis.call('SET', KEYS[3], previous, 'NX', 'EX', ARGV[3]) end
redis.call('SET', KEYS[1], ARGV[2])
return redis.call('INCR', KEYS[2])
`;

let client: Redis | null = null;

export function redisConfigured(): boolean {
  return Boolean(
    (env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL) &&
    (env.UPSTASH_REDIS_REST_TOKEN ?? env.KV_REST_API_TOKEN)
  );
}

function redis(): Redis {
  client ??= new Redis({
    url: env.UPSTASH_REDIS_REST_URL ?? env.KV_REST_API_URL,
    token: env.UPSTASH_REDIS_REST_TOKEN ?? env.KV_REST_API_TOKEN,
    // The library is stored as JSON text and checked with parseBackup, not parsed here.
    automaticDeserialization: false,
  });
  return client;
}

export async function readRevision(): Promise<number> {
  return Number((await redis().get<string>(REVISION_KEY)) ?? 0);
}

export async function readLibrary(): Promise<{ revision: number; text: string | null }> {
  const [text, revision] = await redis().mget<[string | null, string | null]>(
    LIBRARY_KEY,
    REVISION_KEY
  );
  return { revision: Number(revision ?? 0), text };
}

/** The new revision, or null when `baseRevision` is no longer the latest. */
export async function writeLibrary(
  text: string,
  baseRevision: number | null
): Promise<number | null> {
  const snapshotKey = `${SNAPSHOT_PREFIX}${new Date().toISOString().slice(0, 10)}`;
  const result = await redis().eval<string[], number>(
    SAVE_SCRIPT,
    [LIBRARY_KEY, REVISION_KEY, snapshotKey],
    [baseRevision == null ? "" : String(baseRevision), text, String(SNAPSHOT_SECONDS)]
  );
  const revision = Number(result);
  return revision < 0 ? null : revision;
}
