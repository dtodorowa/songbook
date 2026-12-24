# The mix timeline

The Mix tab of a setlist lays its songs out as audio clips on one timeline. You drag them to overlap, trim their edges, bend their fades and drop sound effects between them. Sing then plays that timeline.

## Where the audio comes from

`vite/song-audio.ts` answers `/api/audio` while `npm run dev` runs. It downloads a song's audio with `yt-dlp`, reads its waveform with `ffmpeg`, and keeps both in `audio/` beside the library file. That folder is gitignored. You need both tools:

```bash
brew install yt-dlp ffmpeg
```

The deployed app has no `/api/audio`, so a setlist with a mix plays its transitions on the YouTube players there. The same happens in dev if a song in the mix isn't downloaded, and the setlist page says so.

## What is saved

- Which part of a song plays is its range, shared with the Songs tab.
- `setlist.mix` holds the rest: the gap before each clip (negative overlaps), its fades and volume, the line its lyrics start on (`firstLineAt`, when not the first one sung), and the sound effects. Each sound is pinned to a clip and moves with it. A sound whose end was dragged saves a `length`. Past its short cut it plays the full original from `static/sounds/full`, and repeats once that runs out.
- `mix.rangesBefore` keeps the parts from before the mix, which come back if you delete it.

## How it plays

`src/lib/audio/mix-player.ts` schedules every clip on the Web Audio clock up to 8 seconds ahead, so a busy page can't make a join late. `src/lib/stores/mixRun.svelte.ts` follows that clock and has the same interface as `karaokeRun.svelte.ts`, so the karaoke screen works with either. A song with its video switched on gets a silent YouTube player that keeps itself in step with the audio.

A fade curves so that two crossing songs stay equally loud together. Dragging the handle on its slope sets how loud it is halfway through.

## Transitions, start and end screens

The timeline shows the whole show, and opens zoomed out to fit it. The start and end screens stand at either end, and a row above the clips has an icon for the transition into each song. Click any of them to change it.

- None of these are part of `setlist.mix`. They save to the same fields the Transitions, "Start screen" and "End screen" tabs use, so Undo on the timeline doesn't reach them.
- In a mix, a transition only draws its look. Its sound is a separate clip on the timeline, which "Add" on the transition puts there.
- The end screen's sound has a dashed outline. It stays where that screen comes up, so it can't be dragged. `endScreenMoment` in `src/lib/utils/mix-screens.ts` works out when that is.
- The start screen waits for a click, so it takes no time on the ruler.

## The layout

The editor covers the whole window, navigation included, the way CapCut does: the preview and the settings of what's selected on top, then one row of tools, then the timeline. `data-window-filled` on the page hides the navigation underneath (the `window-filled` variant in `src/app.css`). The settings panel keeps its size and scrolls, so selecting something never moves the timeline.

Clips show their trim and fade handles only while selected or under the pointer. Space, S, Delete and Undo work wherever the focus is, except in a text field or a dialog.

## The preview

The screen above the toolbar shows karaoke at the playhead. It is `KaraokeStage`, the same component Sing uses, laid out at the size of the window and scaled down. `src/lib/stores/mixPreview.svelte.ts` works out what is on it from the time alone, so it is right wherever you drag to. A line's slot depends on every song before it, which is why `chainedOpenings` counts from the first clip.
