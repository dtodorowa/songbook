# The library file

Songs used to live only in the browser's IndexedDB, which is tied to one browser, one profile and one exact address. Open the app in another browser, or clear site data, and the songs seem gone. The library file fixes that: while `npm run dev` runs, the dev server keeps the whole library in `library/songbook.json`, and the file is the real copy.

## How it works

- `vite/library-file.ts` adds `GET` and `PUT` on `/api/library`. It only answers requests from this machine, writes atomically (a temp file, then a rename), and keeps one snapshot per day it changed in `library/snapshots/`, the last 30.
- `src/lib/stores/libraryFile.svelte.ts` syncs once when the app opens (the root layout awaits it), then saves the whole library after every write in `src/lib/db`.
- IndexedDB stays as the browser's working copy, so the app still works in the static build, where there is no endpoint.

## Startup

`startupPlan` in `src/lib/utils/library-sync.ts` decides:

- No file yet: this browser's library becomes the file.
- This browser synced with this file before, and its last save landed: the file replaces the browser's copy. That is what makes a delete in one browser stick everywhere.
- Otherwise (a browser meeting the file for the first time, or a save that never landed): merge, keeping every song and setlist from both, and the later edit where both have one.

## Where the file lives

`library/` is gitignored: the repo is public and the file holds full lyrics. To keep it somewhere else, such as iCloud Drive or a private git repo, set `SONGBOOK_LIBRARY_FILE`:

```bash
SONGBOOK_LIBRARY_FILE=~/Library/Mobile\ Documents/com~apple~CloudDocs/songbook.json npm run dev
```

## Shared through Upstash

Deployed, there is no disk, so `src/routes/api/library/+server.ts` answers the same `GET` and `PUT` from Upstash Redis (`src/lib/server/library-redis.ts`). Every device and browser reads and writes that one copy.

- Each save bumps a revision. An open, visible tab asks `GET /api/library?since=<revision>` every 5 seconds and when it comes back into view, and adopts the new library when it changed. That is how a change on your phone shows up on your laptop without a reload.
- A save names the revision it was based on (`If-Match`). If another device saved in between, the server answers `409` with the latest library; the browser merges the two and saves again.
- The day's first save keeps the previous copy under `songbook:snapshot:YYYY-MM-DD` for 30 days.

The route needs these environment variables in the Vercel project:

- `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` (or the `KV_REST_API_URL` and `KV_REST_API_TOKEN` pair), added for you when an Upstash Redis store is connected to the project under Storage.
- `SONGBOOK_PASSPHRASE`, any phrase you choose. Without it anyone with the URL could read or replace the library.

Each browser asks for the passphrase once, on the Backup page, and keeps it in `localStorage`. Until then it works from IndexedDB alone, and edits made meanwhile are merged in when it unlocks.

### Sharing one setlist

Share on a setlist makes a public link, `/share/<setlist id>`, with a preview, its songs and a Sing button. `GET /api/shared/<setlist id>` answers without the passphrase, but only for a setlist that is shared, and only with that setlist and its songs. Chords, notes and categories are left out. Stop sharing closes the link right away.

Guests hear the YouTube videos with the setlist's transitions, because a mix plays audio files that only exist on your computer. Whether it looks like Christmas is the setlist's own setting. The font for every song is saved when you make the link.

### In dev

Pull the variables with `vercel env pull .env.local` and `npm run dev` uses the same Upstash library as the deployed app: the Vite plugin steps aside whenever an Upstash URL is set. Without them, dev keeps the file on disk described above, a separate copy you move with a backup file.

Polling costs one Redis command and one function call per open tab every 5 seconds, only while the tab is visible. That fits the free tiers for one person's devices.
