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
