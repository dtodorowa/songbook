# Offline videos

"Save for offline" on a song or a setlist saves a copy of its videos, a setlist's lobby and ending backdrops included. The Backup page saves everything in the library at once. A saved video plays from this computer, so singing works without internet.

`vite/song-video.ts` answers `/api/video` while `npm run dev` runs. It downloads with `yt-dlp` at up to 1080p, with the thumbnail, into `videos/` beside the library file. That folder is gitignored. It needs the same tools as the mix timeline:

```bash
brew install yt-dlp ffmpeg
```

## How it plays

`YouTubePlayer.svelte` uses the saved copy whenever there is one, online or not, so weak wifi can't interrupt a song. Otherwise it opens YouTube. `src/lib/utils/video-player.ts` gives both the same controls, so nothing else needs to know which one is playing. A copy that won't play falls back to YouTube.

## What still needs internet

- Adding a song (its title comes from YouTube) and playing one that isn't saved.
- The deployed app, which has no `/api/video`.

A setlist with a mix plays the audio in `audio/`, which the Mix tab downloads separately. See [mix-timeline.md](mix-timeline.md).
