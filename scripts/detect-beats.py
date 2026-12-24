#!/usr/bin/env python3
# Finds a recording's beats and downbeats with Beat This! (CPJKU).
# Usage: detect-beats.py <audio.wav> <out.json>. Setup: docs/beat-detection.md.
import json
import sys

import torch
from beat_this.inference import File2Beats


def main():
    if len(sys.argv) != 3:
        sys.exit("usage: detect-beats.py <audio.wav> <out.json>")
    device = "mps" if torch.backends.mps.is_available() else "cpu"
    # Without the DBN, which would force one meter on the whole song.
    detect = File2Beats(checkpoint_path="final0", device=device, dbn=False)
    beats, downbeats = detect(sys.argv[1])
    # A file, since torch prints its download progress to stdout on the first run.
    with open(sys.argv[2], "w") as out:
        json.dump({"beats": beats.tolist(), "downbeats": downbeats.tolist()}, out)


if __name__ == "__main__":
    main()
