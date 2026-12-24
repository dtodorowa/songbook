#!/usr/bin/env bash
# Fetches the setlist transition sounds from freesound.org (all CC0), cuts each to
# the stretch picked by ear, levels them to the same loudness and writes them to
# static/sounds. The longer originals also go in static/sounds/full, for sounds stretched
# on the mix timeline. Rerun after changing a pick below. Needs curl and ffmpeg.
# Pass a folder to write somewhere else.
set -euo pipefail

cd "$(dirname "$0")/.."
out=${1:-static/sounds}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$out/full"

# name | freesound id | preview path | start s | length s | title | author
picks=(
  "whoosh|877983|877/877983_19512113|0|1|Whoosh Swirl Spinning|Qvantor"
  "sleigh-bells|478601|478/478601_8472935|0|3|Sleigh Bells Shaking|se2001"
  "sparkle-chime|880771|880/880771_19512113|0|2.6|Sparkle Burst|Qvantor"
  "magical-elf|545833|545/545833_1913984|0|6|Magical Elf Entrance.wav|DynamicAlgorhythm"
  "ho-ho-ho|331333|331/331333_1053041|0|3|Santa Claus Merry Christmas Ho-Ho-Ho.mp3|metaepitome"
  "drumroll|197763|197/197763_3680406|0|1.7|drum roll|owowowwo"
  "slide-whistle|517634|517/517634_8031303|0|3|SLIDE WHISTLE - 4|SamuelGremaud"
  "boing|571119|571/571119_12888521|0|0.2|Boing-SFX.mp3|elfstonepress"
)

# name | seconds of the original worth keeping, up to where it goes quiet
full_lengths=(
  "whoosh|2.3"
  "sleigh-bells|42.4"
  "ho-ho-ho|5"
  "slide-whistle|13"
)

# Integrated loudness in LUFS, of the first seconds of a file.
loudness() {
  ffmpeg -hide_banner -nostats -t "$2" -i "$1" -af "apad=whole_dur=3,ebur128" -f null - 2>&1 |
    awk '/Integrated loudness/ { found = 1 } found && $1 == "I:" { print $2; exit }'
}

credits="$out/CREDITS.md"
{
  echo "# Transition sounds"
  echo
  echo "All from freesound.org under CC0 1.0 (public domain). Cut and levelled by"
  echo "scripts/build-transition-sounds.sh."
  echo
} >"$credits"

for pick in "${picks[@]}"; do
  IFS="|" read -r name id path start length title author <<<"$pick"
  curl -sfL "https://cdn.freesound.org/previews/${path}-hq.mp3" -o "$work/$name.mp3"
  fade_start=$(awk "BEGIN { print ($length > 0.4) ? $length - 0.15 : $length * 0.6 }")
  fade_length=$(awk "BEGIN { print ($length > 0.4) ? 0.15 : $length * 0.4 }")
  # Padded before levelling: loudnorm measures over a 3 s window, longer than some clips.
  ffmpeg -loglevel error -y -ss "$start" -t "$length" -i "$work/$name.mp3" \
    -af "apad=whole_dur=3,loudnorm=I=-16:TP=-1.5,atrim=0:$length,afade=t=out:st=$fade_start:d=$fade_length" \
    -ar 44100 -b:a 128k "$out/$name.mp3"
  echo "- \`$name.mp3\`: [$title](https://freesound.org/s/$id/) by $author" >>"$credits"
  echo "$name.mp3 $(du -h "$out/$name.mp3" | cut -f1)"
done

# As loud as the short version over the stretch they share, so stretching a sound
# doesn't change its volume.
for entry in "${full_lengths[@]}"; do
  IFS="|" read -r name full_length <<<"$entry"
  short_length=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out/$name.mp3")
  gain=$(awk "BEGIN { print $(loudness "$out/$name.mp3" "$short_length") - $(loudness "$work/$name.mp3" "$short_length") }")
  fade_start=$(awk "BEGIN { print $full_length - 0.15 }")
  ffmpeg -loglevel error -y -t "$full_length" -i "$work/$name.mp3" \
    -af "volume=${gain}dB,alimiter=limit=0.84:level=disabled,afade=t=out:st=$fade_start:d=0.15" \
    -ar 44100 -b:a 128k "$out/full/$name.mp3"
  echo "full/$name.mp3 ${gain}dB $(du -h "$out/full/$name.mp3" | cut -f1)"
done
