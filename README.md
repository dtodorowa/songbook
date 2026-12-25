# songbook

A music library that lives in your browser. Save songs as YouTube links, add their lyrics, tap the lyrics in time once, and from then on they follow the video so you can sing along. Each song also keeps notes on how to play it: key, capo, tempo, chords.

Quick demo. There is no account. Deployed, the library lives in Upstash Redis and every device sees changes within a few seconds. In dev it does too once you've pulled the env vars; otherwise every change is saved to `library/songbook.json` in the project folder. The browser keeps a working copy in IndexedDB. The Backup page saves everything, setlists included, to a JSON file and restores from one. See [docs/library-file.md](docs/library-file.md).

<img width="1464" height="604" alt="image" src="https://github.com/user-attachments/assets/741471e2-33ea-4509-9c79-b37d6c026873" />

## What it does

- **Add a song** from any YouTube link (watch, youtu.be, Shorts, Music). The title and artist fill in from the video.
- **Categories** you type yourself. Filter the library by category, or search titles, artists and lyrics.
- **Sync the lyrics**: play the song and press Enter as each line starts. Mark instrumental gaps with S, nudge any stamp by a tenth of a second, and shift the whole take if you tapped late.
- **Sing**: the lyrics light up as the video plays. Fullscreen karaoke holds the current line and the next in two fixed spots, lighting each in place, with a countdown bar through instrumental breaks. Sing along in the nav opens it on a random synced song.
- **Setlists**: put songs in the order you want to sing them and play the run in fullscreen karaoke. Each synced song plays only its sung part, from just before the first line to just after the last, and hands over to the next with a title card and a quick fade. Songs that aren't synced yet play in full.
- **Share a setlist**: make a link that opens just that karaoke, for anyone, with the rest of the library still locked. See [docs/library-file.md](docs/library-file.md#sharing-one-setlist).
- **Mix a setlist**: arrange its songs on one audio timeline. Drag them into each other, trim them, shape the fades and add sound effects. Works while the dev server runs, since it plays downloaded audio. See [docs/mix-timeline.md](docs/mix-timeline.md).
- **Sing offline**: press Save for offline on a song or setlist, or save the whole library from the Backup page. Works while the dev server runs. See [docs/offline-videos.md](docs/offline-videos.md).
- **Download the show**: turn a whole setlist into one MP4 with its lyrics, transitions and mix. Works while the dev server runs. See [docs/show-video.md](docs/show-video.md).
- **How to play it**: key, capo, tempo, a chord chart and free notes. With a capo set, it tells you which chord shapes to play.

The sync editor, karaoke screen and visual design come from [tandabase](https://tandabase.com).

<img width="1185" height="774" alt="image" src="https://github.com/user-attachments/assets/2635e7cc-3940-4627-8b32-a43769dd97c7" />
<img width="1512" height="982" alt="image" src="https://github.com/user-attachments/assets/3e14d62f-8cc8-4350-9d2b-316a088fc7bf" />

## Running it

```bash
npm install
npm run dev
```

It opens on http://localhost:5196.

```bash
npm run test:unit   # vitest
npm run check       # svelte-check
npm run build       # static site in build/
```

Built with SvelteKit (Svelte 5), Tailwind v4, Dexie and bits-ui. The build is a static SPA, so any static host works.
