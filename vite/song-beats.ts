import { execFile } from "node:child_process";
import { access, mkdtemp, rename, rm } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";

// Runs Beat This! over a downloaded song. Setup: docs/beat-detection.md.

/** Tandabase finds beats with the same model, so its Python is used unless told otherwise. */
export const DEFAULT_BEATS_PYTHON = path.join(
  homedir(),
  ".local/share/tandabase/beat-this-venv/bin/python"
);
const DETECT_SCRIPT = path.resolve("scripts/detect-beats.py");
const MODEL_SAMPLE_RATE = "22050";

const run = promisify(execFile);

/** Into a folder of its own first, so a run cut short never looks finished. */
export async function detectBeats(python: string, audioFile: string, beatsFile: string) {
  await access(python).catch(() => {
    throw new Error("Beat This isn't installed. See docs/beat-detection.md.");
  });
  const workspace = await mkdtemp(path.join(path.dirname(beatsFile), ".beats-"));
  try {
    const decoded = path.join(workspace, "song.wav");
    const detected = path.join(workspace, "beats.json");
    const decode = ["-v", "error", "-i", audioFile, "-ac", "1", "-ar", MODEL_SAMPLE_RATE];
    await run("ffmpeg", [...decode, decoded]);
    await run(python, [DETECT_SCRIPT, decoded, detected]);
    await rename(detected, beatsFile);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}
