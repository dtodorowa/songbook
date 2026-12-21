import { invalidateAll } from "$app/navigation";
import { readLibrary, replaceLibrary } from "$lib/db/library";
import { buildBackup } from "$lib/utils/backup";
import { mergeLibraries, startupPlan, type Library } from "$lib/utils/library-sync";

const ENDPOINT = "/api/library";
/** The library this browser last synced with. */
const LINKED_KEY = "songbook:library-file";
/** Set while a save is in flight, so a tab closed mid-save merges next time. */
const UNSAVED_KEY = "songbook:library-unsaved";
/** The shared library asks for this; the dev server's file on disk ignores it. */
const PASSPHRASE_KEY = "songbook:passphrase";
/** How often an open, visible tab asks whether another device saved. */
const PULL_EVERY_MS = 5000;
/** A save racing another device merges and retries; past this, something is wrong. */
const MAX_SAVE_ATTEMPTS = 3;

type Status = "checking" | "saving" | "saved" | "error" | "unavailable" | "locked";

/** `revision` is only there for the shared library; the file on disk has none. */
type LibraryResponse = {
  path: string;
  revision?: number;
  library?: Library | null;
  unchanged?: boolean;
};

class WrongPassphrase extends Error {}

function authorization(): Record<string, string> {
  const passphrase = localStorage.getItem(PASSPHRASE_KEY);
  return passphrase ? { Authorization: `Bearer ${passphrase}` } : {};
}

async function readError(response: Response, fallback: string): Promise<Error> {
  const body = await response.json().catch(() => ({}));
  if (response.status === 401) return new WrongPassphrase(body.error);
  return new Error(body.error ?? fallback);
}

/** Null when there is no endpoint, e.g. `vite preview` or a host without the server route. */
async function fetchLibrary(since: number | null = null): Promise<LibraryResponse | null> {
  const url = since == null ? ENDPOINT : `${ENDPOINT}?since=${since}`;
  let response: Response;
  try {
    response = await fetch(url, { cache: "no-store", headers: authorization() });
  } catch {
    return null;
  }
  if (!response.headers.get("content-type")?.includes("application/json")) return null;
  if (!response.ok) throw await readError(response, "Couldn't read the library.");
  return response.json();
}

/**
 * Keeps the shared library and this browser's IndexedDB in step. The shared copy is
 * the real one: it's read when the app opens, written after every change, and, when
 * it is the Upstash one, checked every few seconds for other devices' saves. In dev
 * without Upstash it's a file on disk. With neither, IndexedDB is all there is.
 */
class LibraryFileState {
  status = $state<Status>("checking");
  path = $state<string | null>(null);
  error = $state("");
  savedAt = $state<number | null>(null);
  /** True when other devices' saves arrive while the app is open. */
  live = $state(false);

  private started: Promise<void> | null = null;
  private queue: Promise<void> = Promise.resolve();
  private savePending = false;
  private pullPending = false;
  private writable = false;
  private revision: number | null = null;
  private pulling = false;
  /** The first load is still waiting on startup, so rerunning loads then would wait on itself. */
  private startupDone = false;

  /** Runs the startup sync once per page load; every load awaits it before reading. */
  ready(): Promise<void> {
    this.started ??= this.syncOnStartup().catch((error: Error) => this.fail(error));
    return this.started;
  }

  /** Store the passphrase and sync again. The caller reloads the library afterwards. */
  async unlock(passphrase: string): Promise<void> {
    localStorage.setItem(PASSPHRASE_KEY, passphrase);
    this.status = "checking";
    this.started = this.syncOnStartup().catch((error: Error) => this.fail(error));
    await this.started;
  }

  /** Queue a save of the whole library. Saves coalesce, and each writes the latest state. */
  save(): void {
    // Edits made while locked never reached the library, so the next sync must merge them in.
    if (this.status === "locked") localStorage.setItem(UNSAVED_KEY, "1");
    if (!this.writable || this.savePending) return;
    this.savePending = true;
    this.enqueue(async () => {
      this.savePending = false;
      await this.write(await readLibrary());
    });
  }

  private enqueue(task: () => Promise<void>) {
    this.queue = this.queue.then(task).catch((error: Error) => this.fail(error));
  }

  private async syncOnStartup() {
    const response = await fetchLibrary();
    if (!response) {
      this.status = "unavailable";
      return;
    }
    this.path = response.path;
    this.revision = response.revision ?? null;
    this.writable = true;

    const remote = response.library ?? null;
    const plan = startupPlan({
      fileExists: remote != null,
      linked: localStorage.getItem(LINKED_KEY) === response.path,
      unsaved: localStorage.getItem(UNSAVED_KEY) != null,
    });
    const local = await readLibrary();

    if (plan === "adopt-file" && remote) {
      await replaceLibrary(remote);
      this.status = "saved";
    } else if (plan === "merge" && remote) {
      const merged = mergeLibraries(local, remote);
      await replaceLibrary(merged);
      await this.write(merged);
    } else {
      await this.write(local);
    }
    localStorage.setItem(LINKED_KEY, response.path);
    this.startupDone = true;
    if (this.revision != null) this.startPulling();
  }

  private async write(library: Library) {
    this.status = "saving";
    localStorage.setItem(UNSAVED_KEY, "1");
    let attempt = library;
    for (let tries = 1; tries <= MAX_SAVE_ATTEMPTS; tries++) {
      const response = await fetch(ENDPOINT, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...authorization(),
          ...(this.revision == null ? {} : { "If-Match": String(this.revision) }),
        },
        body: JSON.stringify(buildBackup(attempt.songs, attempt.setlists, Date.now())),
      });
      if (response.status === 409) {
        // Another device saved since this one last looked: keep both, then try again.
        const latest: LibraryResponse = await response.json();
        this.revision = latest.revision ?? null;
        attempt = latest.library ? mergeLibraries(attempt, latest.library) : attempt;
        await this.showLibrary(attempt);
        continue;
      }
      if (!response.ok) throw await readError(response, "Couldn't save the library.");
      const body: LibraryResponse = await response.json();
      this.revision = body.revision ?? null;
      localStorage.removeItem(UNSAVED_KEY);
      this.status = "saved";
      this.error = "";
      this.savedAt = Date.now();
      return;
    }
    throw new Error("Another device kept saving at the same time. Your changes are safe here.");
  }

  /** Put a library in IndexedDB and rerun the loads so every page shows it. */
  private async showLibrary(library: Library) {
    await replaceLibrary(library);
    if (this.startupDone) await invalidateAll();
  }

  private startPulling() {
    this.live = true;
    if (this.pulling) return;
    this.pulling = true;
    setInterval(() => this.pull(), PULL_EVERY_MS);
    document.addEventListener("visibilitychange", () => this.pull());
  }

  /** Adopt another device's save. Queued behind saves, so it never overwrites an edit here. */
  private pull() {
    if (document.visibilityState !== "visible" || !this.writable || this.pullPending) return;
    this.pullPending = true;
    this.enqueue(async () => {
      this.pullPending = false;
      // A save that didn't land must merge, not be overwritten by the other device's copy.
      const unsaved = localStorage.getItem(UNSAVED_KEY) != null;
      if (this.savePending || unsaved || this.revision == null) return;
      const response = await fetchLibrary(this.revision);
      if (!response || response.unchanged || !response.library) return;
      this.revision = response.revision ?? null;
      await this.showLibrary(response.library);
      this.savedAt = Date.now();
    });
  }

  private fail(error: Error) {
    if (error instanceof WrongPassphrase) {
      this.writable = false;
      this.live = false;
      const hadPassphrase = localStorage.getItem(PASSPHRASE_KEY) != null;
      localStorage.removeItem(PASSPHRASE_KEY);
      this.status = "locked";
      this.error = hadPassphrase ? "Wrong passphrase." : "";
      return;
    }
    this.status = "error";
    this.error = error.message;
  }
}

export const libraryFile = new LibraryFileState();
