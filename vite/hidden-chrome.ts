import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

// A Chrome with no window, driven over its debugging socket. It records a page the way
// a screen share would, without the prompt and without taking over the real screen.

const START_TIMEOUT_MS = 20_000;
const RESIZE_SETTLE_MS = 400;
const RESIZE_TRIES = 5;

const FLAGS = [
  "--headless=new",
  "--remote-debugging-port=0",
  "--no-first-run",
  "--no-default-browser-check",
  "--hide-scrollbars",
  "--auto-accept-this-tab-capture",
  "--autoplay-policy=no-user-gesture-required",
  "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding",
];

type Reply = { id?: number; result?: unknown; error?: { message: string } };
type Evaluated = {
  result: { value?: unknown };
  exceptionDetails?: { text: string; exception?: { description?: string } };
};
type ChromeWindow = { windowId: number; bounds: { width: number; height: number } };

export type HiddenChrome = {
  /** Runs before any of the page's own code, on every page opened after this. */
  runFirst: (script: string) => Promise<void>;
  open: (url: string) => Promise<void>;
  /** Runs as if someone had clicked, and waits for a promise to settle. */
  evaluate: (expression: string) => Promise<unknown>;
  /** Makes the page itself this size, whatever the window has around it. */
  resizePage: (width: number, height: number) => Promise<void>;
  close: () => Promise<void>;
};

const pause = (milliseconds: number) => new Promise((resolve) => setTimeout(resolve, milliseconds));

export async function openHiddenChrome(program: string): Promise<HiddenChrome> {
  const profile = await mkdtemp(path.join(tmpdir(), "songbook-chrome-"));
  const chrome = spawn(program, [...FLAGS, `--user-data-dir=${profile}`, "about:blank"], {
    stdio: ["ignore", "ignore", "pipe"],
  });
  const exited = new Promise<void>((resolve) => {
    chrome.once("exit", () => resolve());
    chrome.once("error", () => resolve());
  });

  async function close() {
    chrome.kill();
    await exited;
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }

  try {
    const port = await new Promise<string>((resolve, reject) => {
      let output = "";
      const timer = setTimeout(() => reject(new Error("Chrome didn't start.")), START_TIMEOUT_MS);
      chrome.once("error", () => reject(new Error("Making a video needs Google Chrome.")));
      chrome.stderr.on("data", (chunk: Buffer) => {
        output = (output + chunk).slice(-4000);
        const address = output.match(/DevTools listening on ws:\/\/[^:]+:(\d+)/);
        if (!address) return;
        clearTimeout(timer);
        resolve(address[1]);
      });
    });
    const targets = await fetch(`http://127.0.0.1:${port}/json/list`);
    const pages = (await targets.json()) as { type: string; webSocketDebuggerUrl: string }[];
    const page = pages.find(({ type }) => type === "page");
    if (!page) throw new Error("Chrome opened without a page.");
    const send = await connect(page.webSocketDebuggerUrl);
    await send("Page.enable");

    const evaluate = async (expression: string) => {
      const { result, exceptionDetails } = (await send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        userGesture: true,
        returnByValue: true,
      })) as Evaluated;
      if (exceptionDetails) {
        throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      }
      return result.value;
    };

    return {
      evaluate,
      close,
      runFirst: async (source) => {
        await send("Page.addScriptToEvaluateOnNewDocument", { source });
      },
      open: async (url) => {
        await send("Page.navigate", { url });
      },
      resizePage: async (width, height) => {
        for (let tries = 0; tries < RESIZE_TRIES; tries++) {
          const [pageWidth, pageHeight] = (await evaluate("[innerWidth, innerHeight]")) as number[];
          if (pageWidth === width && pageHeight === height) return;
          const { windowId, bounds } = (await send("Browser.getWindowForTarget")) as ChromeWindow;
          await send("Browser.setWindowBounds", {
            windowId,
            bounds: {
              width: bounds.width + width - pageWidth,
              height: bounds.height + height - pageHeight,
            },
          });
          await pause(RESIZE_SETTLE_MS);
        }
      },
    };
  } catch (error) {
    await close();
    throw error;
  }
}

/** Sends commands and hands back their replies. Losing the socket fails the ones waiting. */
async function connect(address: string) {
  const socket = new WebSocket(address);
  const waiting = new Map<
    number,
    { resolve: (result: unknown) => void; reject: (error: Error) => void }
  >();
  let sent = 0;

  await new Promise<void>((resolve, reject) => {
    socket.addEventListener("open", () => resolve());
    socket.addEventListener("error", () => reject(new Error("Couldn't talk to Chrome.")));
  });
  socket.addEventListener("message", ({ data }) => {
    const { id, result, error } = JSON.parse(String(data)) as Reply;
    if (id == null) return;
    const command = waiting.get(id);
    waiting.delete(id);
    if (error) command?.reject(new Error(error.message));
    else command?.resolve(result);
  });
  socket.addEventListener("close", () => {
    for (const { reject } of waiting.values()) reject(new Error("Chrome closed too early."));
    waiting.clear();
  });

  return (method: string, params: object = {}) =>
    new Promise<unknown>((resolve, reject) => {
      const id = ++sent;
      waiting.set(id, { resolve, reject });
      socket.send(JSON.stringify({ id, method, params }));
    });
}
