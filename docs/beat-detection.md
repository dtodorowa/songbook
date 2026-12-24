# Beat detection

The mix timeline marks every beat of every song, so cuts can land on them. [Beat This!](https://github.com/CPJKU/beat_this) finds them on this computer, about two seconds a song. It runs the first time a mix opens with a song it hasn't seen, and keeps the result in `library/audio/<youtubeId>.beats.json`. Delete that file to run it again.

## How it works

- `vite/song-beats.ts` decodes the song with ffmpeg and runs `scripts/detect-beats.py`. The dev server answers `POST /api/audio/<youtubeId>/beats` with the beats and downbeats, in seconds.
- `src/lib/utils/mix-beats.ts` decides what an edit catches on. Dragging only catches on the beats drawn at the current zoom: all of them close up, one per bar further out, none when bars would run together.
- Split uses the nearest beat at any zoom.
- Moving a clip over the one before it lines its first beat up with that song's beats. It doesn't change either song's speed, so two different tempos drift apart during a long crossfade.

## Setup

It uses tandabase's Python environment, `~/.local/share/tandabase/beat-this-venv`. Without that, make one and point `SONGBOOK_BEATS_PYTHON` in `.env` at it:

```bash
python3.12 -m venv ~/.local/share/songbook/beat-this-venv
~/.local/share/songbook/beat-this-venv/bin/pip install beat-this soundfile
```

```bash
SONGBOOK_BEATS_PYTHON=/Users/you/.local/share/songbook/beat-this-venv/bin/python
```

The model is an 80 MB download the first time it runs.
