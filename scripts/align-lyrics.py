#!/usr/bin/env python3
# Turns Whisper word timestamps into lyric syncs for songs in the library file.
# Expects <transcripts>/<youtubeId>.json from `mlx_whisper --word-timestamps True
# --output-format json`. Prints a report; --write saves the syncs into the library.
import argparse
import difflib
import json
import re
import time
import unicodedata
from pathlib import Path

GAP_FOR_SILENCE = 6.0
SILENCE_AFTER_LAST_WORD = 1.2
SECONDS_PER_UNHEARD_WORD = 0.35


def fold(text):
    """Same as foldAlnum in src/lib/utils/fold.ts."""
    text = unicodedata.normalize("NFD", text)
    text = "".join(char for char in text if unicodedata.category(char) != "Mn")
    return re.sub(r"[^a-z0-9]+", "", text.lower())


def lyric_lines(lyrics):
    """Same as lyricLines in src/lib/data/lyrics-sync.ts."""
    return [line.strip() for line in re.split(r"\n+", lyrics) if line.strip()]


def hash_lines(lines):
    """Same djb2 over UTF-16 code units as hashLines in src/lib/utils/fold.ts."""
    joined = "\n".join(lines).encode("utf-16-le")
    hash_value = 5381
    for index in range(0, len(joined), 2):
        code_unit = joined[index] | (joined[index + 1] << 8)
        hash_value = ((hash_value << 5) + hash_value + code_unit) & 0xFFFFFFFF
    return format(hash_value, "x")


def word_similarity(lyric_word, heard_word):
    if lyric_word == heard_word:
        return 3.0
    ratio = difflib.SequenceMatcher(None, lyric_word, heard_word).ratio()
    if ratio >= 0.75:
        return 2.0
    if ratio >= 0.5:
        return 0.5
    return -2.0


def align_words(lyric_words, heard_words):
    """Global alignment; skipping heard words is cheap because Whisper adds ad-libs."""
    skip_lyric, skip_heard = -1.0, -0.6
    rows, columns = len(lyric_words), len(heard_words)
    score = [[0.0] * (columns + 1) for _ in range(rows + 1)]
    move = [[0] * (columns + 1) for _ in range(rows + 1)]
    for row in range(1, rows + 1):
        score[row][0], move[row][0] = score[row - 1][0] + skip_lyric, 1
    for column in range(1, columns + 1):
        score[0][column], move[0][column] = score[0][column - 1] + skip_heard, 2
    for row in range(1, rows + 1):
        for column in range(1, columns + 1):
            pair = word_similarity(lyric_words[row - 1]["word"], heard_words[column - 1]["word"])
            options = (
                score[row - 1][column - 1] + pair,
                score[row - 1][column] + skip_lyric,
                score[row][column - 1] + skip_heard,
            )
            best = max(options)
            score[row][column], move[row][column] = best, options.index(best)

    matches = {}
    row, column = rows, columns
    while row > 0 or column > 0:
        step = move[row][column]
        if step == 0:
            pair = word_similarity(lyric_words[row - 1]["word"], heard_words[column - 1]["word"])
            if pair > 0:
                matches[row - 1] = column - 1
            row, column = row - 1, column - 1
        elif step == 1:
            row -= 1
        else:
            column -= 1
    return matches


def heard_words_of(transcript):
    words = []
    for segment in transcript["segments"]:
        for word in segment.get("words", []):
            folded = fold(word["word"])
            if folded:
                words.append({"word": folded, "start": word["start"], "end": word["end"]})
    return words


def sync_song(song, transcript):
    lines = lyric_lines(song["lyrics"])
    lyric_words = [
        {"word": word, "line": line_index, "position": position}
        for line_index, line in enumerate(lines)
        for position, word in enumerate(folded for folded in map(fold, line.split()) if folded)
    ]
    heard_words = heard_words_of(transcript)
    matches = align_words(lyric_words, heard_words)

    count = len(lines)
    starts, ends, hits = [None] * count, [None] * count, [0] * count
    totals = [0] * count
    for index, lyric_word in enumerate(lyric_words):
        line_index = lyric_word["line"]
        totals[line_index] += 1
        if index not in matches:
            continue
        heard = heard_words[matches[index]]
        hits[line_index] += 1
        if starts[line_index] is None:
            back_off = SECONDS_PER_UNHEARD_WORD * lyric_word["position"]
            starts[line_index] = max(0.0, heard["start"] - back_off)
        ends[line_index] = heard["end"]

    # One stray hit in a long line is noise, and so is a time that runs backwards.
    latest = -1.0
    for line_index in range(count):
        weak = totals[line_index] >= 4 and hits[line_index] / totals[line_index] < 0.34
        backwards = starts[line_index] is not None and starts[line_index] <= latest
        if weak or backwards:
            starts[line_index] = ends[line_index] = None
        elif starts[line_index] is not None:
            latest = starts[line_index]

    # Unheard lines between two heard ones are spread evenly. Unheard lines after the
    # last heard one are left unstamped: usually an outro this video doesn't sing.
    guessed, skipped = [], []
    for line_index in range(count):
        if starts[line_index] is not None:
            continue
        previous = next((p for p in range(line_index - 1, -1, -1) if starts[p] is not None), None)
        following = next((n for n in range(line_index + 1, count) if starts[n] is not None), None)
        if previous is not None and following is not None:
            share = (line_index - previous) / (following - previous)
            starts[line_index] = starts[previous] + (starts[following] - starts[previous]) * share
        elif previous is not None:
            skipped.append(line_index)
            continue
        elif following is not None:
            starts[line_index] = max(0.0, starts[following] - 3.0 * (following - line_index))
        else:
            starts[line_index] = 0.0
        guessed.append(line_index)

    events = []
    for line_index, line in enumerate(lines):
        if line_index in skipped:
            continue
        events.append(
            {"kind": "line", "lineIndex": line_index, "lineText": line, "t": round(starts[line_index], 2)}
        )
        next_start = starts[line_index + 1] if line_index + 1 < count else None
        end = ends[line_index]
        if end is not None and (next_start is None or next_start - end > GAP_FOR_SILENCE):
            events.append({"kind": "silence", "t": round(end + SILENCE_AFTER_LAST_WORD, 2)})

    return {
        "events": events,
        "hash": hash_lines(lines),
        "matched": f"{sum(hits)}/{len(lyric_words)} words",
        "guessed": [(index, lines[index]) for index in guessed],
        "skipped": [(index, lines[index]) for index in skipped],
    }


def main():
    parser = argparse.ArgumentParser(description="Sync lyrics from Whisper word timestamps.")
    parser.add_argument("transcripts", type=Path, help="folder of <youtubeId>.json files")
    parser.add_argument("--library", type=Path, default=Path("library/songbook.json"))
    parser.add_argument("--category", help="only songs in this category")
    parser.add_argument("--write", action="store_true", help="save the syncs into the library")
    arguments = parser.parse_args()

    library = json.loads(arguments.library.read_text())
    now = int(time.time() * 1000)
    synced = 0
    for song in library["songs"]:
        if arguments.category and arguments.category not in song["categories"]:
            continue
        transcript_path = arguments.transcripts / f"{song['youtubeId']}.json"
        if not transcript_path.exists():
            continue
        result = sync_song(song, json.loads(transcript_path.read_text()))
        print(
            f"{song['title']}: {result['matched']}, {len(result['guessed'])} guessed, "
            f"{len(result['skipped'])} unstamped at the end"
        )
        for line_index, text in result["guessed"]:
            print(f"    guessed {line_index}: {text}")
        if arguments.write:
            song["syncEvents"] = result["events"]
            song["syncHash"] = result["hash"]
            song["updatedAt"] = now
            synced += 1

    if arguments.write:
        # Matches the dev server's JSON.stringify(library, null, 2) so diffs stay small.
        text = json.dumps(library, indent=2, ensure_ascii=False) + "\n"
        arguments.library.write_text(text)
        print(f"Wrote {synced} syncs to {arguments.library}. Reload the app before editing.")


if __name__ == "__main__":
    main()
