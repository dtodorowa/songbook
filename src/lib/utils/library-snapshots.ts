// The dev server keeps one copy of the library file per day it changed, so a bad
// save can always be walked back. Pure naming and pruning, shared with the plugin.

const SNAPSHOT_PATTERN = /^songbook-\d{4}-\d{2}-\d{2}\.json$/;

/** How many daily copies to keep. */
export const SNAPSHOTS_KEPT = 30;

export function snapshotName(now: Date): string {
  return `songbook-${now.toISOString().slice(0, 10)}.json`;
}

/** The snapshot files past the newest `keep`, oldest first. Other files are left alone. */
export function snapshotsToPrune(fileNames: readonly string[], keep = SNAPSHOTS_KEPT): string[] {
  const snapshots = fileNames.filter((name) => SNAPSHOT_PATTERN.test(name)).sort();
  return snapshots.slice(0, Math.max(0, snapshots.length - keep));
}
