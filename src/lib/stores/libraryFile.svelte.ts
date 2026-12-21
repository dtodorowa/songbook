import { readLibrary, replaceLibrary } from "$lib/db/library";
import { buildBackup } from "$lib/utils/backup";
import { mergeLibraries, startupPlan, type Library } from "$lib/utils/library-sync";

const ENDPOINT = "/api/library";
/** The file path this browser last synced with. */
const LINKED_KEY = "songbook:library-file";
/** Set while a save is in flight, so a tab closed mid-save merges next time. */
const UNSAVED_KEY = "songbook:library-unsaved";
/** The deployed app's endpoint asks for this; the dev server ignores it. */
const PASSPHRASE_KEY = "songbook:passphrase";

type Status = "checking" | "saving" | "saved" | "error" | "unavailable" | "locked";

type FileResponse = { path: string; library: Library | null };

class WrongPassphrase extends Error {}

function authorization(): Record<string, string> {
  const passphrase = localStorage.getItem(PASSPHRASE_KEY);
  return passphrase ? { Authorization: `Bearer ${passphrase}` } : {};
}

/** Null when there is no endpoint, e.g. `vite preview` or a host without the server route. */
async function fetchFile(): Promise<FileResponse | null> {
  let response: Response;
  try {
    response = await fetch(ENDPOINT, { cache: "no-store", headers: authorization() });
  } catch {
    return null;
  }
  if (!response.headers.get("content-type")?.includes("application/json")) return null;
  const body = await response.json();
  if (response.status === 401) throw new WrongPassphrase(body.error);
  if (!response.ok) throw new Error(body.error ?? "Couldn't read the library file.");
  return body;
}

/**
 * Keeps the library file on disk and this browser's IndexedDB in step. The file
 * is the real copy: it's read once when the app opens, and written after every
 * change. In dev it's a file on disk; deployed, it's a Vercel Blob behind a
 * passphrase. Without either it stays out of the way and IndexedDB is all there is.
 */
class LibraryFileState {
  status = $state<Status>("checking");
  path = $state<string | null>(null);
  error = $state("");
  savedAt = $state<number | null>(null);

  private started: Promise<void> | null = null;
  private queue: Promise<void> = Promise.resolve();
  private savePending = false;
  private writable = false;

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
    // Edits made while locked never reached the file, so the next sync must merge them in.
    if (this.status === "locked") localStorage.setItem(UNSAVED_KEY, "1");
    if (!this.writable || this.savePending) return;
    this.savePending = true;
    this.queue = this.queue.then(async () => {
      this.savePending = false;
      await this.write(await readLibrary()).catch((error: Error) => this.fail(error));
    });
  }

  private async syncOnStartup() {
    const response = await fetchFile();
    if (!response) {
      this.status = "unavailable";
      return;
    }
    this.path = response.path;
    this.writable = true;

    const plan = startupPlan({
      fileExists: response.library != null,
      linked: localStorage.getItem(LINKED_KEY) === response.path,
      unsaved: localStorage.getItem(UNSAVED_KEY) != null,
    });
    const local = await readLibrary();

    if (plan === "adopt-file" && response.library) {
      await replaceLibrary(response.library);
      this.status = "saved";
    } else if (plan === "merge" && response.library) {
      const merged = mergeLibraries(local, response.library);
      await replaceLibrary(merged);
      await this.write(merged);
    } else {
      await this.write(local);
    }
    localStorage.setItem(LINKED_KEY, response.path);
  }

  private async write(library: Library) {
    this.status = "saving";
    localStorage.setItem(UNSAVED_KEY, "1");
    const response = await fetch(ENDPOINT, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authorization() },
      body: JSON.stringify(buildBackup(library.songs, library.setlists, Date.now())),
    });
    if (response.status === 401) throw new WrongPassphrase();
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new Error(body.error ?? "Couldn't save the library file.");
    }
    localStorage.removeItem(UNSAVED_KEY);
    this.status = "saved";
    this.error = "";
    this.savedAt = Date.now();
  }

  private fail(error: Error) {
    if (error instanceof WrongPassphrase) {
      this.writable = false;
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
