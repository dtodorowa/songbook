# The show as a video

"Download video" on a setlist makes one 1080p MP4 of the whole show: the lyrics, the videos behind them, transitions, effects, the mix and the first 10 seconds of the end screen (or the credits all the way through). The lobby and the on-screen buttons are left out.

Each click makes one video. It's recorded as it plays, so it takes as long as the setlist, plus a minute or two to finish. That happens in the background: the app and the laptop stay usable, and no sound comes out. The dev server has to keep running. It needs Google Chrome and `ffmpeg`.

## How it works

1. The button saves any video that isn't on this computer yet, then asks `/api/show-video` (`vite/show-video.ts`) for a recording.
2. `vite/hidden-chrome.ts` starts a Chrome with no window and an empty profile, and gives it this browser's settings, such as Christmas mode and the lyrics font.
3. It opens `/setlists/<id>/record`, which plays the show without buttons. `src/lib/utils/show-recorder.ts` captures that tab with its sound and sends it to the dev server a second at a time.
4. `ffmpeg` evens out the frames and shrinks the file. The browser downloads it, and the copy in `shows/` beside the library file is deleted.

Editing the app's code while it records can reload the hidden page and end the recording.

`SONGBOOK_CHROME` points at Chrome when it isn't in `/Applications`.
